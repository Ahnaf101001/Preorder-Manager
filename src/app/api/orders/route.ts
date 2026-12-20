import { NextResponse, type NextRequest } from "next/server";
import { clampInt, jsonError, readJson, withStaff } from "@/lib/api";
import { validateOrderInput } from "@/lib/commerce-validation";
import { createOrder, listOrders, parseOrderFilters, type OrderSort } from "@/lib/orders";
import { readSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

const SORTS: OrderSort[] = ["created_at", "total_cents", "customer_name"];

export const GET = withStaff(async (request: NextRequest) => {
  const sp = request.nextUrl.searchParams;
  const sort = sp.get("sort") as OrderSort;
  return NextResponse.json(
    await listOrders({
      ...parseOrderFilters(sp),
      sort: SORTS.includes(sort) ? sort : "created_at",
      order: sp.get("order") === "asc" ? "asc" : "desc",
      page: clampInt(sp.get("page"), 1, 1, 100_000),
      pageSize: clampInt(sp.get("pageSize"), 12, 1, 100),
    }),
  );
});

/** Staff-created order: catalog product or custom item, any payment status. */
export const POST = withStaff(async (request: NextRequest) => {
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  const settings = await readSettings();
  const v = validateOrderInput(parsed.body, { currency: settings.currency, portal: false });
  if (!v.ok) return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: v.errors });
  const order = await createOrder(v.data, settings, "admin");
  return NextResponse.json(order, { status: 201, headers: { Location: `/api/orders/${order.id}` } });
});
