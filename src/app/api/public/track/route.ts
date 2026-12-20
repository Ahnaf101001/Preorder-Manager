import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson, withErrorHandling } from "@/lib/api";
import { trackOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** Public order lookup. POST keeps the email/phone out of URLs and logs. */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  const body = (parsed.body ?? {}) as { reference?: unknown; contact?: unknown };
  const reference = typeof body.reference === "string" ? body.reference.slice(0, 20) : "";
  const contact = typeof body.contact === "string" ? body.contact.slice(0, 120) : "";
  if (!reference.trim() || !contact.trim()) {
    return jsonError(422, "Enter your order reference and the email or phone used to order.", {
      fieldErrors: {
        ...(reference.trim() ? {} : { reference: "Order reference is required." }),
        ...(contact.trim() ? {} : { contact: "Email or phone is required." }),
      },
    });
  }
  const order = await trackOrder(reference, contact);
  if (!order) return jsonError(404, "We couldn't find an order matching those details. Check the reference and the email or phone you used.");
  return NextResponse.json(order, { headers: { "Cache-Control": "no-store" } });
});
