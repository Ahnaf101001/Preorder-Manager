import "server-only";
import type { InValue, Row } from "@libsql/client";
import { getDb } from "@/lib/db";
import { normalizePhoneDigits, type ContactField, type OrderInput } from "@/lib/commerce-validation";
import { PAYMENT_LABEL, STATUS_LABEL, TRANSITIONS } from "@/lib/order-status";
import { getProduct } from "@/lib/products";
import type {
  Order,
  OrderDetail,
  OrderEvent,
  OrderSource,
  OrderStatus,
  OrdersResponse,
  PaymentStatus,
  PublicOrder,
  StoreSettings,
} from "@/types/commerce";
import { ORDER_STATUSES } from "@/types/commerce";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O/1/I/L ambiguity

export class OrderError extends Error {
  constructor(
    message: string,
    public status: number,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

function toOrder(r: Row): Order {
  const total = Number(r.total_cents);
  const deposit = Number(r.deposit_cents);
  return {
    id: Number(r.id),
    reference: String(r.reference),
    customer_name: String(r.customer_name),
    email: String(r.email),
    phone: String(r.phone ?? ""),
    shipping_address: String(r.shipping_address ?? ""),
    customer_note: String(r.customer_note ?? ""),
    product_id: r.product_id == null ? null : Number(r.product_id),
    item_name: String(r.item_name),
    sku: String(r.sku ?? ""),
    unit_price_cents: Number(r.unit_price_cents),
    quantity: Number(r.quantity),
    total_cents: total,
    deposit_cents: deposit,
    balance_cents: Math.max(0, total - deposit),
    currency: String(r.currency),
    status: String(r.status) as OrderStatus,
    payment_status: String(r.payment_status) as PaymentStatus,
    source: String(r.source) as OrderSource,
    estimated_ship_date: r.estimated_ship_date == null ? null : String(r.estimated_ship_date),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function newReference(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}

/* ------------------------------------------------------------------ List */

export type OrderSort = "created_at" | "total_cents" | "customer_name";
export interface OrderListParams {
  status: OrderStatus | "all";
  q: string;
  sort: OrderSort;
  order: "asc" | "desc";
  page: number;
  pageSize: number;
}

export function parseOrderFilters(sp: URLSearchParams): Pick<OrderListParams, "status" | "q"> {
  const status = sp.get("status") as OrderStatus;
  return { status: ORDER_STATUSES.includes(status) ? status : "all", q: (sp.get("q") ?? "").slice(0, 120) };
}

function searchClause(q: string): { sql: string; args: InValue[] } {
  const term = q.trim();
  if (!term) return { sql: "", args: [] };
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const parts = ["reference LIKE ? ESCAPE '\\'", "customer_name LIKE ? ESCAPE '\\'", "email LIKE ? ESCAPE '\\'", "item_name LIKE ? ESCAPE '\\'"];
  const args: InValue[] = [like, like, like, like];
  const digits = normalizePhoneDigits(term);
  if (digits.length >= 3) {
    parts.push("phone_digits LIKE ?");
    args.push(`%${digits}%`);
  }
  return { sql: `(${parts.join(" OR ")})`, args };
}

export async function listOrders(p: OrderListParams): Promise<OrdersResponse> {
  const db = await getDb();
  const search = searchClause(p.q);
  const baseWhere = search.sql ? `WHERE ${search.sql}` : "";

  const countsRes = await db.execute({
    sql: `SELECT status, COUNT(*) AS n FROM orders ${baseWhere} GROUP BY status`,
    args: search.args,
  });
  const counts = Object.fromEntries([["all", 0], ...ORDER_STATUSES.map((s) => [s, 0])]) as OrdersResponse["counts"];
  for (const r of countsRes.rows) {
    counts[String(r.status) as OrderStatus] = Number(r.n);
    counts.all += Number(r.n);
  }

  const where = [search.sql, p.status !== "all" ? "status = ?" : ""].filter(Boolean);
  const args: InValue[] = [...search.args, ...(p.status !== "all" ? [p.status] : [])];
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = p.status === "all" ? counts.all : counts[p.status];
  const totalPages = Math.max(1, Math.ceil(total / p.pageSize));
  const page = Math.min(p.page, totalPages);
  const col = p.sort === "customer_name" ? "customer_name COLLATE NOCASE" : p.sort;

  const rows = await db.execute({
    sql: `SELECT * FROM orders ${whereSql} ORDER BY ${col} ${p.order === "asc" ? "ASC" : "DESC"}, id DESC LIMIT ? OFFSET ?`,
    args: [...args, p.pageSize, (page - 1) * p.pageSize],
  });
  return { data: rows.rows.map(toOrder), total, page, pageSize: p.pageSize, totalPages, counts };
}

export async function exportOrders(p: Pick<OrderListParams, "status" | "q">): Promise<Order[]> {
  const db = await getDb();
  const search = searchClause(p.q);
  const where = [search.sql, p.status !== "all" ? "status = ?" : ""].filter(Boolean);
  const rows = await db.execute({
    sql: `SELECT * FROM orders ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC LIMIT 10000`,
    args: [...search.args, ...(p.status !== "all" ? [p.status] : [])],
  });
  return rows.rows.map(toOrder);
}

export async function getOrder(id: number): Promise<OrderDetail | null> {
  const db = await getDb();
  const [o, e] = await db.batch(
    [
      { sql: "SELECT * FROM orders WHERE id = ?", args: [id] },
      { sql: "SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at, id", args: [id] },
    ],
    "read",
  );
  if (!o.rows[0]) return null;
  return {
    ...toOrder(o.rows[0]),
    events: e.rows.map((r) => ({
      id: Number(r.id),
      order_id: Number(r.order_id),
      type: String(r.type) as OrderEvent["type"],
      message: String(r.message),
      created_at: String(r.created_at),
    })),
  };
}

export async function getRecentOrders(limit = 6): Promise<Order[]> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT ?", args: [limit] });
  return r.rows.map(toOrder);
}

/* ---------------------------------------------------------------- Create */

/**
 * Creates an order. Pricing always comes from the catalog (never the client),
 * and the capacity check + insert happen in ONE conditional statement so two
 * simultaneous checkouts can never oversell a capped product.
 */
export async function createOrder(input: OrderInput, settings: StoreSettings, source: OrderSource): Promise<Order> {
  let itemName: string;
  let sku = "";
  let unit: number;
  let depositUnit: number;
  let ship: string | null = null;

  if (input.product_id !== null) {
    const product = await getProduct(input.product_id, settings.depositPercent);
    if (!product || product.status !== 1) {
      throw new OrderError("That product isn't available for preorder.", 422, { product_id: "Choose an available product." });
    }
    if (source === "portal" && !product.orderable) {
      const why = product.remaining === 0 ? "is sold out" : "isn't open for preorders right now";
      throw new OrderError(`${product.name} ${why}.`, 409, { product_id: `This product ${why}.` });
    }
    if (product.remaining !== null && input.quantity > product.remaining) {
      throw new OrderError(`Only ${product.remaining} unit(s) of ${product.name} are left.`, 409, {
        quantity: `Only ${product.remaining} left.`,
      });
    }
    itemName = product.name;
    sku = product.sku;
    unit = product.price_cents;
    depositUnit = product.effective_deposit_cents;
    ship = product.release_date;
  } else if (input.custom) {
    itemName = input.custom.item_name;
    unit = input.custom.unit_price_cents;
    depositUnit = input.custom.deposit_cents ?? Math.round((unit * settings.depositPercent) / 100);
  } else {
    throw new OrderError("Choose a product or describe a custom item.", 422);
  }

  const total = unit * input.quantity;
  const deposit = Math.min(total, depositUnit * input.quantity);
  const db = await getDb();

  for (let attempt = 0; attempt < 4; attempt++) {
    const reference = newReference(settings.orderPrefix);
    const values: InValue[] = [
      reference, input.customer_name, input.email, input.phone, normalizePhoneDigits(input.phone),
      input.shipping_address, input.customer_note, input.product_id, itemName, sku, unit, input.quantity,
      total, deposit, settings.currency, input.payment_status, source, ship,
    ];
    const guard =
      input.product_id === null
        ? { sql: "1", args: [] as InValue[] }
        : {
            sql: `EXISTS (SELECT 1 FROM products WHERE id = ? AND status = 1)
                  AND ((SELECT max_quantity FROM products WHERE id = ?) IS NULL
                       OR (SELECT COALESCE(SUM(quantity), 0) FROM orders WHERE product_id = ? AND status != 'cancelled') + ?
                          <= (SELECT max_quantity FROM products WHERE id = ?))`,
            args: [input.product_id, input.product_id, input.product_id, input.quantity, input.product_id] as InValue[],
          };
    const events: { type: string; message: string }[] = [
      { type: "created", message: source === "portal" ? "Preorder placed via the customer portal." : "Preorder created by staff." },
    ];
    if (input.payment_status !== "unpaid") events.push({ type: "payment", message: `Payment status set to ${PAYMENT_LABEL[input.payment_status].toLowerCase()}.` });

    try {
      const [ins] = await db.batch(
        [
          {
            sql: `INSERT INTO orders (reference, customer_name, email, phone, phone_digits, shipping_address, customer_note,
                    product_id, item_name, sku, unit_price_cents, quantity, total_cents, deposit_cents, currency,
                    payment_status, source, estimated_ship_date)
                  SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${guard.sql}`,
            args: [...values, ...guard.args],
          },
          ...events.map((ev) => ({
            sql: "INSERT INTO order_events (order_id, type, message) SELECT id, ?, ? FROM orders WHERE reference = ?",
            args: [ev.type, ev.message, reference],
          })),
        ],
        "write",
      );
      if (ins.rowsAffected !== 1) {
        throw new OrderError("Not enough capacity left for that quantity — someone may have just reserved the last units.", 409, {
          quantity: "Not enough units left.",
        });
      }
      const created = await db.execute({ sql: "SELECT * FROM orders WHERE reference = ?", args: [reference] });
      return toOrder(created.rows[0]);
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed: orders\.reference/i.test(err.message)) continue;
      throw err;
    }
  }
  throw new OrderError("Couldn't generate a unique order reference. Please try again.", 500);
}

/* --------------------------------------------------------------- Updates */

export async function transitionOrder(id: number, to: OrderStatus): Promise<OrderDetail> {
  const current = await getOrder(id);
  if (!current) throw new OrderError("Order not found.", 404);
  if (current.status === to) return current;
  if (!TRANSITIONS[current.status].includes(to)) {
    throw new OrderError(`Can't move an order from ${STATUS_LABEL[current.status]} to ${STATUS_LABEL[to]}.`, 409);
  }

  // Re-opening a cancelled order re-reserves stock, so re-check capacity atomically.
  const reopenGuard =
    current.status === "cancelled" && current.product_id !== null
      ? `AND ((SELECT max_quantity FROM products WHERE id = ?) IS NULL
              OR (SELECT COALESCE(SUM(quantity), 0) FROM orders WHERE product_id = ? AND status != 'cancelled') + quantity
                 <= (SELECT max_quantity FROM products WHERE id = ?))`
      : "";
  const guardArgs = reopenGuard ? [current.product_id, current.product_id, current.product_id] : [];

  const db = await getDb();
  const [upd] = await db.batch(
    [
      {
        // `status = ?` makes the update conditional on what we read: a
        // concurrent change by someone else turns this into a no-op (409).
        sql: `UPDATE orders SET status = ?, updated_at = ${NOW} WHERE id = ? AND status = ? ${reopenGuard}`,
        args: [to, id, current.status, ...guardArgs] as InValue[],
      },
      {
        sql: "INSERT INTO order_events (order_id, type, message) SELECT ?, 'status', ? WHERE changes() = 1",
        args: [id, `Status changed from ${STATUS_LABEL[current.status].toLowerCase()} to ${STATUS_LABEL[to].toLowerCase()}.`],
      },
    ],
    "write",
  );
  if (upd.rowsAffected !== 1) {
    throw new OrderError(
      reopenGuard ? "Can't re-open: the product no longer has enough capacity." : "This order was changed by someone else. Refresh and try again.",
      409,
    );
  }
  return (await getOrder(id))!;
}

export async function setPaymentStatus(id: number, payment: PaymentStatus): Promise<OrderDetail> {
  const db = await getDb();
  await db.batch(
    [
      { sql: `UPDATE orders SET payment_status = ?, updated_at = ${NOW} WHERE id = ? AND payment_status != ?`, args: [payment, id, payment] },
      {
        sql: "INSERT INTO order_events (order_id, type, message) SELECT ?, 'payment', ? WHERE changes() = 1",
        args: [id, `Payment status set to ${PAYMENT_LABEL[payment].toLowerCase()}.`],
      },
    ],
    "write",
  );
  const order = await getOrder(id);
  if (!order) throw new OrderError("Order not found.", 404);
  return order;
}

export async function updateOrderContact(id: number, data: Record<ContactField, string>): Promise<OrderDetail> {
  const db = await getDb();
  const [upd] = await db.batch(
    [
      {
        sql: `UPDATE orders SET customer_name = ?, email = ?, phone = ?, phone_digits = ?, shipping_address = ?, customer_note = ?,
                updated_at = ${NOW} WHERE id = ?`,
        args: [data.customer_name, data.email, data.phone, normalizePhoneDigits(data.phone), data.shipping_address, data.customer_note, id],
      },
      { sql: "INSERT INTO order_events (order_id, type, message) SELECT ?, 'updated', 'Customer details updated.' WHERE changes() = 1", args: [id] },
    ],
    "write",
  );
  if (upd.rowsAffected !== 1) throw new OrderError("Order not found.", 404);
  return (await getOrder(id))!;
}

export async function addOrderNote(id: number, message: string): Promise<OrderDetail> {
  const db = await getDb();
  const r = await db.execute({
    sql: "INSERT INTO order_events (order_id, type, message) SELECT id, 'note', ? FROM orders WHERE id = ?",
    args: [message, id],
  });
  if (r.rowsAffected !== 1) throw new OrderError("Order not found.", 404);
  return (await getOrder(id))!;
}

export async function deleteOrder(id: number): Promise<boolean> {
  const db = await getDb();
  const [, del] = await db.batch(
    [
      { sql: "DELETE FROM order_events WHERE order_id = ?", args: [id] },
      { sql: "DELETE FROM orders WHERE id = ?", args: [id] },
    ],
    "write",
  );
  return del.rowsAffected > 0;
}

/* -------------------------------------------------------------- Tracking */

/** Public lookup. Requires the reference AND a matching email or phone, and
 *  answers "not found" for every mismatch so references can't be probed. */
export async function trackOrder(reference: string, contact: string): Promise<PublicOrder | null> {
  const ref = reference.trim().toUpperCase();
  const c = contact.trim().toLowerCase();
  if (!/^[A-Z]{2,6}-[A-Z0-9]{6}$/.test(ref) || !c) return null;
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT * FROM orders WHERE reference = ?", args: [ref] });
  const row = r.rows[0];
  if (!row) return null;
  const digits = normalizePhoneDigits(c);
  const emailMatch = c.includes("@") && String(row.email).toLowerCase() === c;
  // Tolerate a missing/extra country code or trunk zero: one number must end with the other.
  const stored = String(row.phone_digits ?? "");
  const phoneMatch =
    !c.includes("@") && digits.length >= 7 && stored.length >= 7 && (stored.endsWith(digits) || digits.endsWith(stored));
  if (!emailMatch && !phoneMatch) return null;

  const order = (await getOrder(Number(row.id)))!;
  return {
    reference: order.reference,
    customer_name: order.customer_name.split(" ")[0],
    item_name: order.item_name,
    quantity: order.quantity,
    total_cents: order.total_cents,
    deposit_cents: order.deposit_cents,
    balance_cents: order.balance_cents,
    currency: order.currency,
    status: order.status,
    payment_status: order.payment_status,
    estimated_ship_date: order.estimated_ship_date,
    created_at: order.created_at,
    events: order.events
      .filter((e) => e.type === "created" || e.type === "status" || e.type === "payment")
      .map(({ type, message, created_at }) => ({ type, message, created_at })),
  };
}

/* ------------------------------------------------------- Stats & reports */

export interface OrderStats {
  total: number;
  pending: number;
  ready: number;
  processing: number;
  confirmed: number;
  fulfilled: number;
  cancelled: number;
  fulfilledRevenue: number;
  bookedValue: number;
  depositsDue: number;
  /** Deposits on unpaid, non-cancelled orders. */
  depositsUnpaid: number;
  collected: number;
  outstanding: number;
  refunded: number;
  avgOrderValue: number;
  units: number;
  portalShare: number;
  last7: number;
  prev7: number;
}

export async function getOrderStats(currency: string): Promise<OrderStats> {
  const db = await getDb();
  const week = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const twoWeeks = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const r = await db.execute({
    sql: `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(status = 'pending'), 0) AS pending,
        COALESCE(SUM(status = 'confirmed'), 0) AS confirmed,
        COALESCE(SUM(status = 'processing'), 0) AS processing,
        COALESCE(SUM(status = 'fulfilled'), 0) AS fulfilled,
        COALESCE(SUM(status = 'cancelled'), 0) AS cancelled,
        COALESCE(SUM(CASE WHEN status = 'fulfilled' AND currency = ?1 THEN total_cents END), 0) AS fulfilledRevenue,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND currency = ?1 THEN total_cents END), 0) AS bookedValue,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND currency = ?1 THEN deposit_cents END), 0) AS depositsDue,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND currency = ?1 THEN
          CASE payment_status WHEN 'paid' THEN total_cents WHEN 'deposit_paid' THEN deposit_cents ELSE 0 END END), 0) AS collected,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND currency = ?1 AND payment_status = 'unpaid' THEN deposit_cents END), 0) AS depositsUnpaid,
        COALESCE(SUM(CASE WHEN payment_status = 'refunded' AND currency = ?1 THEN total_cents END), 0) AS refunded,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN quantity END), 0) AS units,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND currency = ?1 THEN 1 END), 0) AS valued,
        COALESCE(SUM(source = 'portal'), 0) AS portal,
        COALESCE(SUM(created_at >= ?2), 0) AS last7,
        COALESCE(SUM(created_at >= ?3 AND created_at < ?2), 0) AS prev7
      FROM orders`,
    args: [currency, week, twoWeeks],
  });
  const x = r.rows[0];
  const n = (k: string) => Number(x?.[k] ?? 0);
  return {
    total: n("total"),
    pending: n("pending"),
    confirmed: n("confirmed"),
    processing: n("processing"),
    ready: n("confirmed") + n("processing"),
    fulfilled: n("fulfilled"),
    cancelled: n("cancelled"),
    fulfilledRevenue: n("fulfilledRevenue"),
    bookedValue: n("bookedValue"),
    depositsDue: n("depositsDue"),
    depositsUnpaid: n("depositsUnpaid"),
    collected: n("collected"),
    outstanding: Math.max(0, n("bookedValue") - n("collected")),
    refunded: n("refunded"),
    avgOrderValue: n("valued") ? Math.round(n("bookedValue") / n("valued")) : 0,
    units: n("units"),
    portalShare: n("total") ? n("portal") / n("total") : 0,
    last7: n("last7"),
    prev7: n("prev7"),
  };
}

export interface TopProduct {
  key: string;
  name: string;
  units: number;
  orders: number;
  revenue: number;
}

export async function getTopProducts(currency: string, limit = 6): Promise<TopProduct[]> {
  const db = await getDb();
  const r = await db.execute({
    sql: `SELECT COALESCE(CAST(product_id AS TEXT), 'custom:' || item_name) AS k, MAX(item_name) AS name,
            SUM(quantity) AS units, COUNT(*) AS orders,
            COALESCE(SUM(CASE WHEN currency = ? THEN total_cents END), 0) AS revenue
          FROM orders WHERE status != 'cancelled'
          GROUP BY k ORDER BY units DESC, revenue DESC LIMIT ?`,
    args: [currency, limit],
  });
  return r.rows.map((x) => ({ key: String(x.k), name: String(x.name), units: Number(x.units), orders: Number(x.orders), revenue: Number(x.revenue) }));
}

export interface DayBucket {
  date: string; // YYYY-MM-DD (UTC)
  orders: number;
  units: number;
}

/** Orders per UTC day for the last `days` days, zero-filled. */
export async function getDailyOrders(days: number): Promise<DayBucket[]> {
  const db = await getDb();
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  const r = await db.execute({
    sql: `SELECT substr(created_at, 1, 10) AS d, COUNT(*) AS n, SUM(quantity) AS u
          FROM orders WHERE created_at >= ? GROUP BY d`,
    args: [start.toISOString()],
  });
  const map = new Map(r.rows.map((x) => [String(x.d), { orders: Number(x.n), units: Number(x.u) }]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    return { date: key, orders: map.get(key)?.orders ?? 0, units: map.get(key)?.units ?? 0 };
  });
}
