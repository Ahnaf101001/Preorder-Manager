import { NextResponse, type NextRequest } from "next/server";
import { jsonError, parseId, readJson, withStaff } from "@/lib/api";
import { validateContactUpdate } from "@/lib/commerce-validation";
import { deleteOrder, getOrder, setPaymentStatus, transitionOrder, updateOrderContact } from "@/lib/orders";
import { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus, type PaymentStatus } from "@/types/commerce";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const NOT_FOUND = "Order not found.";

export const GET = withStaff(async (_req: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);
  const order = await getOrder(id);
  return order ? NextResponse.json(order) : jsonError(404, NOT_FOUND);
});

/**
 * Partial update. Send exactly one of:
 *   { status }          workflow transition (validated against the allowed graph)
 *   { payment_status }  unpaid | deposit_paid | paid | refunded
 *   { contact: {...} }  customer name / email / phone / address / note
 */
export const PATCH = withStaff(async (request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);
  const parsed = await readJson(request);
  if (!parsed.ok || !parsed.body || typeof parsed.body !== "object") return jsonError(400, "Request body must be a JSON object.");
  const body = parsed.body as Record<string, unknown>;

  if ("status" in body) {
    if (!(ORDER_STATUSES as readonly unknown[]).includes(body.status)) return jsonError(422, "Unknown order status.");
    return NextResponse.json(await transitionOrder(id, body.status as OrderStatus));
  }
  if ("payment_status" in body) {
    if (!(PAYMENT_STATUSES as readonly unknown[]).includes(body.payment_status)) return jsonError(422, "Unknown payment status.");
    return NextResponse.json(await setPaymentStatus(id, body.payment_status as PaymentStatus));
  }
  if ("contact" in body) {
    const v = validateContactUpdate(body.contact);
    if (!v.ok) return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: v.errors });
    return NextResponse.json(await updateOrderContact(id, v.data));
  }
  return jsonError(422, "Nothing to update. Send `status`, `payment_status` or `contact`.");
});

export const DELETE = withStaff(async (_req: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);
  return (await deleteOrder(id)) ? NextResponse.json({ success: true, id }) : jsonError(404, NOT_FOUND);
});
