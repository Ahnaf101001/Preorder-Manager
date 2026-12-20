import type { NextRequest } from "next/server";
import { withStaff } from "@/lib/api";
import { minorDigits } from "@/lib/money";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/order-status";
import { exportOrders, parseOrderFilters } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** RFC 4180 quoting + formula-injection guard (cells starting with = + - @). */
function cell(value: string | number | null): string {
  let s = value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const GET = withStaff(async (request: NextRequest) => {
  const orders = await exportOrders(parseOrderFilters(request.nextUrl.searchParams));
  const money = (minor: number, currency: string) => (minor / 10 ** minorDigits(currency)).toFixed(minorDigits(currency));
  const header = [
    "Reference", "Created (UTC)", "Status", "Payment", "Customer", "Email", "Phone", "Shipping address",
    "Item", "SKU", "Quantity", "Unit price", "Total", "Deposit", "Balance", "Currency", "Source", "Est. ship date", "Customer note",
  ];
  const lines = [header.map(cell).join(",")];
  for (const o of orders) {
    lines.push(
      [
        o.reference, o.created_at, STATUS_LABEL[o.status], PAYMENT_LABEL[o.payment_status], o.customer_name, o.email, o.phone,
        o.shipping_address, o.item_name, o.sku, o.quantity, money(o.unit_price_cents, o.currency), money(o.total_cents, o.currency),
        money(o.deposit_cents, o.currency), money(o.balance_cents, o.currency), o.currency, o.source,
        o.estimated_ship_date?.slice(0, 10) ?? "", o.customer_note,
      ]
        .map(cell)
        .join(","),
    );
  }
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="preorders-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
