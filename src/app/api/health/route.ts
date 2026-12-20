import { NextResponse } from "next/server";
import { isAuthEnabled } from "@/lib/auth";
import { getDatabaseMode, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Uptime + database connectivity probe. 200 when healthy, 503 otherwise. */
export async function GET() {
  const started = Date.now();
  const mode = getDatabaseMode();
  const base = {
    service: "preorder-manager",
    timestamp: new Date().toISOString(),
    environment: process.env.CONTEXT || process.env.NODE_ENV || "unknown",
    adminProtection: isAuthEnabled() ? "enabled" : "disabled",
  };

  try {
    const db = await getDb();
    const result = await db.execute(
      "SELECT (SELECT COUNT(*) FROM preorders) AS n, (SELECT COUNT(*) FROM products) AS p, (SELECT COUNT(*) FROM orders) AS o",
    );
    return NextResponse.json(
      {
        ...base,
        status: "ok",
        database: {
          status: "connected",
          mode,
          persistent: mode !== "ephemeral",
          preorders: Number(result.rows[0]?.n ?? 0),
          products: Number(result.rows[0]?.p ?? 0),
          orders: Number(result.rows[0]?.o ?? 0),
          latencyMs: Date.now() - started,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[health] Database check failed:", err);
    return NextResponse.json(
      {
        ...base,
        status: "error",
        database: {
          status: "unreachable",
          mode,
          message: err instanceof Error ? err.message : "Unknown error",
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
