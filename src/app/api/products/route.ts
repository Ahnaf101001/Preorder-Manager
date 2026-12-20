import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson, withStaff } from "@/lib/api";
import { validateProductInput } from "@/lib/commerce-validation";
import { createProduct, listProducts } from "@/lib/products";
import { readSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const GET = withStaff(async () => {
  const settings = await readSettings();
  return NextResponse.json(await listProducts(settings.depositPercent));
});

export const POST = withStaff(async (request: NextRequest) => {
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  const settings = await readSettings();
  const v = validateProductInput(parsed.body, settings.currency);
  if (!v.ok) return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: v.errors });
  const product = await createProduct(v.data, settings.depositPercent);
  return NextResponse.json(product, { status: 201, headers: { Location: `/api/products/${product.id}` } });
});
