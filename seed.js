/* Resets the preorders table to sample data. DESTRUCTIVE: deletes all rows.
 * Run with: npm run db:seed   (loads .env automatically if present) */
const { SCHEMA, db } = require("./setup-db.js");

function iso(offsetDays, hour = 9) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

const rows = [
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

async function seed() {
  await db.batch(SCHEMA, "write");
  await db.batch(
    [
      "DELETE FROM preorders",
      ...rows.map((args) => ({
        sql: "INSERT INTO preorders (name, products, preorder_when, starts_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?)",
        args,
      })),
    ],
    "write",
  );
  console.log(`✅ Database seeded with ${rows.length} preorders!`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  });
