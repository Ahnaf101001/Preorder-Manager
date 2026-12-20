import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson, withErrorHandling } from "@/lib/api";
import { validateOrderInput } from "@/lib/commerce-validation";
import { createOrder } from "@/lib/orders";
import { readSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Customer checkout. Catalog products only; prices, deposits and capacity are
 *  always computed on the server. Returns only what the customer needs. */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  // Honeypot: real users never fill the hidden "website" field.
  if ((parsed.body as { website?: unknown })?.website) return jsonError(400, "Invalid submission.");

  const settings = await readSettings();
  const v = validateOrderInput(parsed.body, { currency: settings.currency, portal: true });
  if (!v.ok) return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: v.errors });

  const order = await createOrder(v.data, settings, "portal");
  return NextResponse.json(
    {
      reference: order.reference,
      email: order.email,
      item_name: order.item_name,
      quantity: order.quantity,
      total_cents: order.total_cents,
      deposit_cents: order.deposit_cents,
      balance_cents: order.balance_cents,
      currency: order.currency,
      estimated_ship_date: order.estimated_ship_date,
      status: order.status,
    },
    { status: 201 },
  );
});
