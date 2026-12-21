import "server-only";
import type { Client, InStatement } from "@libsql/client";
import type { OrderStatus, PaymentStatus } from "@/types/commerce";

const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export const COMMERCE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS products (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    sku           TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name          TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    price_cents   INTEGER NOT NULL CHECK (price_cents >= 0),
    deposit_cents INTEGER CHECK (deposit_cents IS NULL OR deposit_cents >= 0),
    release_date  TEXT,
    max_quantity  INTEGER CHECK (max_quantity IS NULL OR max_quantity > 0),
    status        INTEGER NOT NULL DEFAULT 1,
    campaign_id   INTEGER,
    created_at    TEXT NOT NULL DEFAULT (${NOW_SQL}),
    updated_at    TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    reference        TEXT NOT NULL UNIQUE,
    customer_name    TEXT NOT NULL,
    email            TEXT NOT NULL,
    phone            TEXT NOT NULL DEFAULT '',
    phone_digits     TEXT NOT NULL DEFAULT '',
    shipping_address TEXT NOT NULL DEFAULT '',
    customer_note    TEXT NOT NULL DEFAULT '',
    product_id       INTEGER,
    item_name        TEXT NOT NULL,
    sku              TEXT NOT NULL DEFAULT '',
    unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    quantity         INTEGER NOT NULL CHECK (quantity > 0),
    total_cents      INTEGER NOT NULL,
    deposit_cents    INTEGER NOT NULL,
    currency         TEXT NOT NULL,
    status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','confirmed','processing','fulfilled','cancelled')),
    payment_status   TEXT NOT NULL DEFAULT 'unpaid'
                     CHECK (payment_status IN ('unpaid','deposit_paid','paid','refunded')),
    source           TEXT NOT NULL DEFAULT 'admin',
    estimated_ship_date TEXT,
    created_at       TEXT NOT NULL DEFAULT (${NOW_SQL}),
    updated_at       TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_product ON orders (product_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_email ON orders (email)`,
  `CREATE TABLE IF NOT EXISTS order_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   INTEGER NOT NULL,
    type       TEXT NOT NULL,
    message    TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events (order_id)`,
  // Default store settings — INSERT OR IGNORE never overwrites saved values.
  `INSERT OR IGNORE INTO settings (key, value) VALUES
     ('storeName', 'Aurora Supply Co.'),
     ('currency', 'USD'),
     ('depositPercent', '20'),
     ('orderPrefix', 'PO'),
     ('supportEmail', 'support@aurora-supply.example')`,
];

/* Deterministic PRNG so demo data is stable and realistic. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const daysFromNow = (d: number, hour = 12) => {
  const x = new Date();
  x.setUTCDate(x.getUTCDate() + d);
  x.setUTCHours(hour, 0, 0, 0);
  return x.toISOString();
};

interface SeedProduct {
  sku: string;
  name: string;
  description: string;
  price: number;
  deposit: number | null;
  releaseIn: number;
  cap: number | null;
  status: number;
  campaign: string | null;
}

const PRODUCTS: SeedProduct[] = [
  { sku: "AUR-HP-01", name: "Aurora Wireless Headphones", description: "Adaptive noise cancelling, 40h battery, launch-batch colourway.", price: 24900, deposit: 5000, releaseIn: 21, cap: 60, status: 1, campaign: "Aurora Wireless Headphones — Launch Batch" },
  { sku: "NIM-SW-02", name: "Nimbus Smartwatch Gen 2", description: "AMOLED display, titanium case, 7-day battery life.", price: 32900, deposit: null, releaseIn: 35, cap: 40, status: 1, campaign: "Nimbus Smartwatch Gen 2" },
  { sku: "HOL-BDL-24", name: "Holiday Gift Bundle", description: "Limited-edition bundle: earbuds, charger and travel pouch.", price: 15900, deposit: 3000, releaseIn: 6, cap: 25, status: 1, campaign: "Holiday Bundle — Limited Edition" },
  { sku: "TER-BP-30", name: "Terra Hiking Backpack 30L", description: "Weatherproof shell, recycled nylon, lifetime warranty.", price: 18900, deposit: 4000, releaseIn: 45, cap: 80, status: 1, campaign: "Terra Hiking Backpack Restock" },
  { sku: "LUM-LMP-FE", name: "Lumen Desk Lamp — Founders Edition", description: "Hand-finished brass, tunable white, numbered edition.", price: 21900, deposit: 6000, releaseIn: 60, cap: 30, status: 1, campaign: "Lumen Desk Lamp — Founders Edition" },
  { sku: "VEL-RS-SP", name: "Vela Running Shoes", description: "Spring drop with carbon-infused midsole.", price: 13900, deposit: null, releaseIn: 28, cap: 120, status: 1, campaign: "Vela Running Shoes — Spring Drop" },
  { sku: "ECO-KB-75", name: "Echo 75% Mechanical Keyboard", description: "Hot-swap switches, gasket mount, aluminium case.", price: 16900, deposit: 2500, releaseIn: 14, cap: null, status: 1, campaign: null },
  { sku: "SUM-GR-01", name: "Summit Coffee Grinder", description: "Conical burr grinder — previous production run.", price: 9900, deposit: null, releaseIn: -10, cap: 20, status: 0, campaign: "Summit Coffee Grinder" },
];

const FIRST = ["Ava", "Liam", "Noah", "Mia", "Ethan", "Zara", "Omar", "Sofia", "Lucas", "Aisha", "Hiro", "Elena", "Mateo", "Nadia", "Ravi", "Chloe", "Daniel", "Fatima", "Jonas", "Priya", "Samir", "Grace", "Leo", "Ines"];
const LAST = ["Johnson", "Khan", "Garcia", "Chen", "Müller", "Rahman", "Silva", "Okafor", "Novak", "Haddad", "Tanaka", "Rossi", "Patel", "Andersen", "Kowalski", "Nguyen"];
const CITIES = ["12 Harbor St, Boston, MA 02110", "88 King St W, Toronto, ON M5H 1J9", "5 Rue Oberkampf, 75011 Paris", "221 Baker St, London NW1 6XE", "17 Orchard Rd, Singapore 238841", "40 Gulshan Ave, Dhaka 1212", "9 Collins St, Melbourne VIC 3000", "310 Market St, San Francisco, CA 94105"];
const NOTES = ["", "", "", "Please ship together with my other order.", "Gift wrap if possible.", "", "Leave with the concierge.", "", "Need it before the end of the month if possible."];
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function pickStatus(r: number, ageDays: number): OrderStatus {
  if (ageDays < 3) return r < 0.75 ? "pending" : "confirmed";
  if (r < 0.12) return "cancelled";
  if (r < 0.3) return "pending";
  if (r < 0.58) return "confirmed";
  if (r < 0.74) return "processing";
  return "fulfilled";
}

function pickPayment(status: OrderStatus, r: number): PaymentStatus {
  if (status === "fulfilled") return "paid";
  if (status === "cancelled") return r < 0.5 ? "refunded" : "unpaid";
  if (status === "processing") return r < 0.4 ? "paid" : "deposit_paid";
  if (status === "confirmed") return r < 0.85 ? "deposit_paid" : "paid";
  return r < 0.35 ? "deposit_paid" : "unpaid";
}

const FLOW: OrderStatus[] = ["pending", "confirmed", "processing", "fulfilled"];

/** Only statements guarded by this clause run, and only when this instance's
 *  token won the seed claim — see seedCommerce. */
const SEED_GUARD = "EXISTS (SELECT 1 FROM app_meta WHERE key = 'demo_commerce_seeded' AND value = ?)";

/**
 * Seeds the demo catalog and orders at most once per database.
 *
 * Everything — the claim marker, products, orders and timelines — goes into
 * ONE write transaction. The marker stores a per-attempt token and every
 * insert is conditional on that token, so:
 *  - two cold-starting instances racing each other can't both seed (SQLite
 *    serialises the transactions; the loser's inserts all match zero rows);
 *  - a crash mid-seed rolls everything back, and the next start retries;
 *  - a database that already has products or orders is never touched.
 */
export async function seedCommerce(client: Client): Promise<void> {
  const marker = await client.execute("SELECT 1 FROM app_meta WHERE key = 'demo_commerce_seeded'");
  if (marker.rows.length) return;

  const settingsRows = await client.execute("SELECT key, value FROM settings");
  const settings = Object.fromEntries(settingsRows.rows.map((r) => [String(r.key), String(r.value)]));
  const currency = settings.currency || "USD";
  const prefix = /^[A-Z]{2,6}$/.test(settings.orderPrefix ?? "") ? settings.orderPrefix : "PO";
  const pct = Number(settings.depositPercent || 20);
  const token = crypto.randomUUID();

  const statements: InStatement[] = [
    {
      sql: `INSERT OR IGNORE INTO app_meta (key, value)
            SELECT 'demo_commerce_seeded',
                   CASE WHEN (SELECT COUNT(*) FROM products) + (SELECT COUNT(*) FROM orders) = 0 THEN ? ELSE 'skipped' END`,
      args: [token],
    },
    ...PRODUCTS.map((p) => ({
      sql: `INSERT INTO products (sku, name, description, price_cents, deposit_cents, release_date, max_quantity, status, campaign_id)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, (SELECT id FROM preorders WHERE name = ? ORDER BY id LIMIT 1) WHERE ${SEED_GUARD}`,
      args: [p.sku, p.name, p.description, p.price, p.deposit, daysFromNow(p.releaseIn, 9), p.cap, p.status, p.campaign, token],
    })),
  ];

  const rand = mulberry32(20261221);
  const reserved = new Map<string, number>();
  const usedRefs = new Set<string>();
  const ORDER_COUNT = 46;

  for (let i = 0; i < ORDER_COUNT; i++) {
    const weights = [0.2, 0.14, 0.1, 0.11, 0.09, 0.16, 0.12, 0.08];
    let r = rand();
    let idx = 0;
    while (idx < weights.length - 1 && r > weights[idx]) r -= weights[idx++];
    const p = PRODUCTS[idx];
    const qty = rand() < 0.75 ? 1 : rand() < 0.7 ? 2 : 3;
    const used = reserved.get(p.sku) ?? 0;
    if (p.cap !== null && used + qty > p.cap) continue;

    const ageDays = Math.floor(rand() ** 1.4 * 55);
    const created = new Date(Date.now() - ageDays * 86_400_000 - Math.floor(rand() * 20) * 3_600_000);
    const status = pickStatus(rand(), ageDays);
    if (status !== "cancelled") reserved.set(p.sku, used + qty);
    const payment = pickPayment(status, rand());

    let ref = "";
    do {
      ref = `${prefix}-${Array.from({ length: 6 }, () => ALPHABET[Math.floor(rand() * ALPHABET.length)]).join("")}`;
    } while (usedRefs.has(ref));
    usedRefs.add(ref);

    const first = FIRST[Math.floor(rand() * FIRST.length)];
    const last = LAST[Math.floor(rand() * LAST.length)];
    const email = `${first}.${last}`.toLowerCase().normalize("NFD").replace(/[^\w.]/g, "") + "@example.com";
    const phone = `+1 555 ${String(100 + Math.floor(rand() * 899))} ${String(1000 + Math.floor(rand() * 8999))}`;
    const depositUnit = p.deposit ?? Math.round((p.price * pct) / 100);
    const createdIso = created.toISOString();
    const ship = daysFromNow(p.releaseIn, 9); // same rule as live orders: ships on release
    const source = rand() < 0.65 ? "portal" : "admin";

    statements.push({
      sql: `INSERT INTO orders (reference, customer_name, email, phone, phone_digits, shipping_address, customer_note,
              product_id, item_name, sku, unit_price_cents, quantity, total_cents, deposit_cents, currency,
              status, payment_status, source, estimated_ship_date, created_at, updated_at)
            SELECT ?, ?, ?, ?, ?, ?, ?, (SELECT id FROM products WHERE sku = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            WHERE ${SEED_GUARD}`,
      args: [
        ref, `${first} ${last}`, email, phone, phone.replace(/\D/g, ""),
        CITIES[Math.floor(rand() * CITIES.length)], NOTES[Math.floor(rand() * NOTES.length)],
        p.sku, p.name, p.sku, p.price, qty, p.price * qty, depositUnit * qty, currency,
        status, payment, source, ship, createdIso, createdIso, token,
      ],
    });

    // Timeline: created → each workflow step up to the current status.
    const events: [string, string, string][] = [
      ["created", source === "portal" ? "Preorder placed via the customer portal." : "Preorder created by staff.", createdIso],
    ];
    const steps = status === "cancelled" ? ["cancelled" as OrderStatus] : FLOW.slice(1, FLOW.indexOf(status) + 1);
    let t = created.getTime();
    for (const s of steps) {
      t = Math.min(Date.now() - 60_000, t + (6 + Math.floor(rand() * 60)) * 3_600_000);
      events.push(["status", `Status changed to ${s}.`, new Date(t).toISOString()]);
    }
    if (payment !== "unpaid") {
      const label = payment === "deposit_paid" ? "Deposit received." : payment === "paid" ? "Paid in full." : "Payment refunded.";
      events.push(["payment", label, new Date(Math.min(Date.now() - 30_000, created.getTime() + 2 * 3_600_000)).toISOString()]);
    }
    for (const [type, message, at] of events) {
      statements.push({
        sql: `INSERT INTO order_events (order_id, type, message, created_at)
              SELECT id, ?, ?, ? FROM orders WHERE reference = ? AND ${SEED_GUARD}`,
        args: [type, message, at, ref, token],
      });
    }
  }

  await client.batch(statements, "write");
}
