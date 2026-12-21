import "server-only";
import type { Client } from "@libsql/client";
import { COMMERCE_SCHEMA, seedCommerce } from "@/lib/seed";

/**
 * Database access layer.
 *
 * - Production (Netlify): a remote libSQL database such as Turso, configured
 *   with TURSO_DATABASE_URL + TURSO_AUTH_TOKEN (or DATABASE_URL +
 *   DATABASE_AUTH_TOKEN). It is reached through `@libsql/client/web`, a pure
 *   HTTP client with no native binaries, so serverless bundles stay portable.
 * - Local development: falls back to a SQLite file (`file:dev.db`), loaded
 *   through the native `@libsql/client` only when a `file:` URL is in use.
 *
 * The schema is created on first use (CREATE TABLE IF NOT EXISTS), so a cold
 * start against an empty database never crashes.
 */

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

export type DatabaseMode = "remote" | "local-file" | "ephemeral";

interface ResolvedConfig {
  url: string;
  authToken?: string;
  mode: DatabaseMode;
}

const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL,
);

function resolveConfig(): ResolvedConfig {
  const url = (process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || "").trim();
  const authToken =
    (process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN || "").trim() || undefined;

  if (url && !url.startsWith("file:")) {
    return { url, authToken, mode: "remote" };
  }

  if (isServerless) {
    // The deployed filesystem is read-only; /tmp is writable but wiped on
    // every cold start. Usable for a demo, never for real data.
    return { url: "file:/tmp/preorder-manager.db", mode: "ephemeral" };
  }

  return { url: url || "file:dev.db", mode: "local-file" };
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS preorders (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    products      INTEGER NOT NULL DEFAULT 1,
    preorder_when TEXT NOT NULL DEFAULT 'regardless-of-stock',
    starts_at     TEXT NOT NULL,
    ends_at       TEXT,
    status        INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_preorders_status ON preorders (status)`,
  `CREATE INDEX IF NOT EXISTS idx_preorders_created_at ON preorders (created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_preorders_starts_at ON preorders (starts_at)`,
  `CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT)`,
  ...COMMERCE_SCHEMA,
];

/** Normalises legacy "YYYY-MM-DD HH:MM:SS" (UTC) values to ISO-8601 so that
 *  string comparison and sorting are chronologically correct. Idempotent. */
const LEGACY_DATE_MIGRATIONS = ["starts_at", "ends_at", "created_at", "updated_at"].map(
  (col) =>
    `UPDATE preorders SET ${col} = replace(${col}, ' ', 'T') || '.000Z'
     WHERE ${col} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]'`,
);

function iso(offsetDays: number, hour = 9): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

/** Demo data inserted only when the table is created for the first time. */
function sampleRows(): [string, number, string, string, string | null, number][] {
  return [
    ["Aurora Wireless Headphones — Launch Batch", 3, "regardless-of-stock", iso(-12), iso(18), 1],
    ["Nimbus Smartwatch Gen 2", 5, "out-of-stock", iso(-30), null, 1],
    ["Holiday Bundle — Limited Edition", 8, "regardless-of-stock", iso(-5), iso(4, 23), 1],
    ["Terra Hiking Backpack Restock", 2, "out-of-stock", iso(6), iso(36), 1],
    ["Lumen Desk Lamp — Founders Edition", 1, "regardless-of-stock", iso(14), null, 1],
    ["Echo Mechanical Keyboard", 4, "regardless-of-stock", iso(-60), iso(-20), 1],
    ["Summit Coffee Grinder", 2, "out-of-stock", iso(-45), iso(-10), 0],
    ["Vela Running Shoes — Spring Drop", 6, "regardless-of-stock", iso(-2), iso(28), 1],
    ["Orbit Phone Case Collection", 12, "out-of-stock", iso(-8), null, 0],
    ["Pixel Art Print Series", 9, "regardless-of-stock", iso(21), iso(51), 1],
  ];
}

let clientPromise: Promise<{ client: Client; mode: DatabaseMode }> | null = null;
let schemaPromise: Promise<void> | null = null;

async function createDbClient(): Promise<{ client: Client; mode: DatabaseMode }> {
  const config = resolveConfig();
  if (config.mode === "remote") {
    const { createClient } = await import("@libsql/client/web");
    return { client: createClient({ url: config.url, authToken: config.authToken }), mode: "remote" };
  }
  try {
    const { createClient } = await import("@libsql/client");
    return { client: createClient({ url: config.url }), mode: config.mode };
  } catch (err) {
    console.error("[db] Failed to open local SQLite database:", err);
    throw new DatabaseConfigError(
      "No database configured. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your environment.",
    );
  }
}

async function initSchema(client: Client): Promise<void> {
  await client.batch([...SCHEMA, ...LEGACY_DATE_MIGRATIONS], "write");

  // Seed demo campaigns at most once per database. The claim and the inserts
  // share ONE transaction: the marker row (PRIMARY KEY) stores a per-attempt
  // token, and each insert only runs if this attempt's token won. Racing cold
  // starts can't double-seed, a failure mid-seed rolls back and is retried,
  // and a table that already has rows (or was emptied by a user) is untouched.
  const marker = await client.execute("SELECT 1 FROM app_meta WHERE key = 'demo_seeded'");
  if (!marker.rows.length) {
    const token = crypto.randomUUID();
    await client.batch(
      [
        {
          sql: `INSERT OR IGNORE INTO app_meta (key, value)
                SELECT 'demo_seeded', CASE WHEN (SELECT COUNT(*) FROM preorders) = 0 THEN ? ELSE 'skipped' END`,
          args: [token],
        },
        ...sampleRows().map((row) => ({
          sql: `INSERT INTO preorders (name, products, preorder_when, starts_at, ends_at, status)
                SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM app_meta WHERE key = 'demo_seeded' AND value = ?)`,
          args: [...row, token],
        })),
      ],
      "write",
    );
  }

  // Catalog, customer orders and store settings (same once-only claim).
  await seedCommerce(client);
}

/** Returns a ready-to-use client with the schema guaranteed to exist. */
export async function getDb(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = createDbClient().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  const { client } = await clientPromise;

  if (!schemaPromise) {
    schemaPromise = initSchema(client).catch((err) => {
      schemaPromise = null; // allow the next request to retry
      throw err;
    });
  }
  await schemaPromise;
  return client;
}

export function getDatabaseMode(): DatabaseMode {
  return resolveConfig().mode;
}
