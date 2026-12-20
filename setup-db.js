/* Creates the preorders table (idempotent).
 * Uses TURSO_DATABASE_URL / DATABASE_URL (+ auth token) or falls back to file:dev.db.
 * Run with: npm run db:setup   (loads .env automatically if present)
 *
 * Note: the app also creates the schema automatically on first request,
 * so this script is optional. */
const { createClient } = require("@libsql/client");

const url = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || "file:dev.db";
const authToken = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN || undefined;
const db = createClient({ url, authToken });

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
  "CREATE INDEX IF NOT EXISTS idx_preorders_status ON preorders (status)",
  "CREATE INDEX IF NOT EXISTS idx_preorders_created_at ON preorders (created_at)",
  "CREATE INDEX IF NOT EXISTS idx_preorders_starts_at ON preorders (starts_at)",
];

async function setup() {
  console.log(`🔧 Setting up database at ${url}`);
  await db.batch(SCHEMA, "write");
  console.log("✅ Table created (or already exists)");
}

module.exports = { SCHEMA, db, url };

if (require.main === module) {
  setup()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Setup failed:", err);
      process.exit(1);
    });
}
