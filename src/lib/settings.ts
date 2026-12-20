import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { CURRENCY_CODES } from "@/lib/money";
import type { StoreSettings } from "@/types/commerce";

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "Aurora Supply Co.",
  currency: "USD",
  depositPercent: 20,
  orderPrefix: "PO",
  supportEmail: "",
};

function parse(map: Record<string, string>): StoreSettings {
  const pct = Number(map.depositPercent);
  return {
    storeName: map.storeName || DEFAULT_SETTINGS.storeName,
    currency: CURRENCY_CODES.includes(map.currency) ? map.currency : DEFAULT_SETTINGS.currency,
    depositPercent: map.depositPercent !== undefined && Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : DEFAULT_SETTINGS.depositPercent,
    orderPrefix: /^[A-Z]{2,6}$/.test(map.orderPrefix ?? "") ? map.orderPrefix : DEFAULT_SETTINGS.orderPrefix,
    supportEmail: map.supportEmail ?? "",
  };
}

/** For route handlers (already dynamic). */
export async function readSettings(): Promise<StoreSettings> {
  const db = await getDb();
  const rows = await db.execute("SELECT key, value FROM settings");
  return parse(Object.fromEntries(rows.rows.map((r) => [String(r.key), String(r.value)])));
}

/** For Server Components: settings are live data, so never prerender them. */
export const getSettings = cache(async (): Promise<StoreSettings> => {
  await connection();
  return readSettings();
});

export async function saveSettings(s: StoreSettings): Promise<StoreSettings> {
  const db = await getDb();
  await db.batch(
    (Object.entries(s) as [keyof StoreSettings, string | number][]).map(([key, value]) => ({
      sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      args: [key, String(value)],
    })),
    "write",
  );
  return readSettings();
}
