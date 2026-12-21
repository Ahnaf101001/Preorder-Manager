import "server-only";
import type { Row } from "@libsql/client";
import { getDb } from "@/lib/db";
import { getScheduleState } from "@/lib/format";
import type { ProductInput } from "@/lib/commerce-validation";
import type { Product, PublicProduct } from "@/types/commerce";

/** Units held by non-cancelled orders, per product. */
const RESERVED_SQL = `COALESCE((SELECT SUM(o.quantity) FROM orders o WHERE o.product_id = p.id AND o.status != 'cancelled'), 0)`;

const SELECT_PRODUCT = `
  SELECT p.*,
         ${RESERVED_SQL} AS reserved,
         (SELECT COUNT(*) FROM orders o WHERE o.product_id = p.id) AS order_count,
         c.name AS campaign_name, c.status AS campaign_status, c.starts_at AS campaign_starts, c.ends_at AS campaign_ends
  FROM products p
  LEFT JOIN preorders c ON c.id = p.campaign_id`;

export class CatalogError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function toProduct(r: Row, depositPercent: number, now = Date.now()): Product {
  const price = Number(r.price_cents);
  const deposit = r.deposit_cents == null ? null : Number(r.deposit_cents);
  const max = r.max_quantity == null ? null : Number(r.max_quantity);
  const reserved = Number(r.reserved ?? 0);
  const campaignState =
    r.campaign_name == null
      ? null
      : getScheduleState(
          { status: Number(r.campaign_status), starts_at: String(r.campaign_starts), ends_at: r.campaign_ends == null ? null : String(r.campaign_ends) },
          now,
        );
  const remaining = max === null ? null : Math.max(0, max - reserved);
  const status = Number(r.status) ? 1 : 0;
  return {
    id: Number(r.id),
    sku: String(r.sku),
    name: String(r.name),
    description: String(r.description ?? ""),
    price_cents: price,
    deposit_cents: deposit,
    effective_deposit_cents: deposit ?? Math.round((price * depositPercent) / 100),
    release_date: r.release_date == null ? null : String(r.release_date),
    max_quantity: max,
    reserved,
    remaining,
    order_count: Number(r.order_count ?? 0),
    status,
    campaign_id: r.campaign_id == null || r.campaign_name == null ? null : Number(r.campaign_id),
    campaign_name: r.campaign_name == null ? null : String(r.campaign_name),
    campaign_state: campaignState,
    orderable: status === 1 && (remaining === null || remaining > 0) && (campaignState === null || campaignState === "live"),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

export async function listProducts(depositPercent: number, opts: { activeOnly?: boolean } = {}): Promise<Product[]> {
  const db = await getDb();
  const rows = await db.execute(
    `${SELECT_PRODUCT} ${opts.activeOnly ? "WHERE p.status = 1" : ""} ORDER BY p.status DESC, p.name COLLATE NOCASE`,
  );
  return rows.rows.map((r) => toProduct(r, depositPercent));
}

export async function getProduct(id: number, depositPercent: number): Promise<Product | null> {
  const db = await getDb();
  const rows = await db.execute({ sql: `${SELECT_PRODUCT} WHERE p.id = ?`, args: [id] });
  return rows.rows[0] ? toProduct(rows.rows[0], depositPercent) : null;
}

/** Low stock: a capped product with at most 20% (min. 3 units) left. */
export function isLowStock(p: Pick<Product, "max_quantity" | "remaining">): boolean {
  if (p.max_quantity === null || p.remaining === null || p.remaining === 0) return false;
  return p.remaining <= Math.max(3, Math.ceil(p.max_quantity * 0.2));
}

export function toPublicProduct(p: Product): PublicProduct {
  const availability: PublicProduct["availability"] =
    p.status !== 1 || p.campaign_state === "ended" || p.campaign_state === "inactive"
      ? "closed"
      : p.campaign_state === "scheduled"
        ? "coming_soon"
        : p.remaining === 0
          ? "sold_out"
          : "available";
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    description: p.description,
    price_cents: p.price_cents,
    deposit_cents: p.effective_deposit_cents,
    release_date: p.release_date,
    remaining: p.remaining,
    low_stock: isLowStock(p),
    orderable: p.orderable,
    availability,
    campaign_name: p.campaign_name,
  };
}

async function assertCampaignExists(campaignId: number | null) {
  if (campaignId === null) return;
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT 1 FROM preorders WHERE id = ?", args: [campaignId] });
  if (!r.rows.length) throw new CatalogError("The selected campaign no longer exists.", 422);
}

function isUniqueViolation(err: unknown) {
  return err instanceof Error && /UNIQUE constraint failed: products\.sku/i.test(err.message);
}

export async function createProduct(input: ProductInput, depositPercent: number): Promise<Product> {
  await assertCampaignExists(input.campaign_id);
  const db = await getDb();
  try {
    const r = await db.execute({
      sql: `INSERT INTO products (sku, name, description, price_cents, deposit_cents, release_date, max_quantity, status, campaign_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      args: [input.sku, input.name, input.description, input.price_cents, input.deposit_cents, input.release_date, input.max_quantity, input.status ? 1 : 0, input.campaign_id],
    });
    return (await getProduct(Number(r.rows[0].id), depositPercent))!;
  } catch (err) {
    if (isUniqueViolation(err)) throw new CatalogError(`SKU “${input.sku}” is already in use.`, 409);
    throw err;
  }
}

export async function updateProduct(id: number, input: ProductInput, depositPercent: number): Promise<Product | null> {
  await assertCampaignExists(input.campaign_id);
  const existing = await getProduct(id, depositPercent);
  if (!existing) return null;
  if (input.max_quantity !== null && input.max_quantity < existing.reserved) {
    throw new CatalogError(`Capacity can't be lower than the ${existing.reserved} units already reserved.`, 409);
  }
  const db = await getDb();
  try {
    // The capacity check is repeated inside the UPDATE so an order placed
    // between the read above and this write can't leave the product oversold.
    const r = await db.execute({
      sql: `UPDATE products SET sku = ?, name = ?, description = ?, price_cents = ?, deposit_cents = ?, release_date = ?,
              max_quantity = ?, status = ?, campaign_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE id = ? AND (?11 IS NULL OR ?11 >= ${RESERVED_SQL.replaceAll("p.id", "products.id")})`,
      args: [input.sku, input.name, input.description, input.price_cents, input.deposit_cents, input.release_date, input.max_quantity, input.status ? 1 : 0, input.campaign_id, id, input.max_quantity],
    });
    if (r.rowsAffected !== 1) {
      throw new CatalogError("Capacity can't be lower than the units already reserved — new orders just came in. Refresh and try again.", 409);
    }
  } catch (err) {
    if (isUniqueViolation(err)) throw new CatalogError(`SKU “${input.sku}” is already in use.`, 409);
    throw err;
  }
  return getProduct(id, depositPercent);
}

/** Products with order history are archived instead of deleted. */
export async function deleteProduct(id: number): Promise<"deleted" | "archived" | null> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT (SELECT COUNT(*) FROM orders WHERE product_id = ?) AS n, (SELECT COUNT(*) FROM products WHERE id = ?) AS e", args: [id, id] });
  if (!Number(r.rows[0]?.e)) return null;
  if (Number(r.rows[0]?.n) > 0) {
    await db.execute({ sql: "UPDATE products SET status = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?", args: [id] });
    return "archived";
  }
  await db.execute({ sql: "DELETE FROM products WHERE id = ?", args: [id] });
  return "deleted";
}

export async function listCampaignOptions(): Promise<{ id: number; name: string; status: number }[]> {
  const db = await getDb();
  const r = await db.execute("SELECT id, name, status FROM preorders ORDER BY name COLLATE NOCASE");
  return r.rows.map((x) => ({ id: Number(x.id), name: String(x.name), status: Number(x.status) }));
}
