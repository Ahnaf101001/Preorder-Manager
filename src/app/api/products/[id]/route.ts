import { NextResponse, type NextRequest } from "next/server";
import { jsonError, parseId, readJson, withStaff } from "@/lib/api";
import { validateProductInput } from "@/lib/commerce-validation";
import { deleteProduct, getProduct, updateProduct } from "@/lib/products";
import { readSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const NOT_FOUND = "Product not found.";

export const GET = withStaff(async (_req: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);
  const product = await getProduct(id, (await readSettings()).depositPercent);
  return product ? NextResponse.json(product) : jsonError(404, NOT_FOUND);
});

export const PUT = withStaff(async (request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  const settings = await readSettings();
  const v = validateProductInput(parsed.body, settings.currency);
  if (!v.ok) return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: v.errors });
  const product = await updateProduct(id, v.data, settings.depositPercent);
  return product ? NextResponse.json(product) : jsonError(404, NOT_FOUND);
});

/** Deletes a product with no orders; archives one that has order history. */
export const DELETE = withStaff(async (_req: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);
  const result = await deleteProduct(id);
  return result ? NextResponse.json({ success: true, id, result }) : jsonError(404, NOT_FOUND);
});
