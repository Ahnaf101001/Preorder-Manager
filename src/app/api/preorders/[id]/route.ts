import { NextResponse, type NextRequest } from "next/server";
import { jsonError, parseId, readJson, withErrorHandling } from "@/lib/api";
import { deletePreorder, getPreorder, setPreorderStatus, updatePreorder } from "@/lib/preorders";
import { validatePreorderInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const NOT_FOUND = "Preorder not found.";

export const GET = withErrorHandling(async (_request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);

  const preorder = await getPreorder(id);
  return preorder ? NextResponse.json(preorder) : jsonError(404, NOT_FOUND);
});

export const PUT = withErrorHandling(async (request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);

  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");

  const validation = validatePreorderInput(parsed.body);
  if (!validation.ok) {
    return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: validation.errors });
  }

  const updated = await updatePreorder(id, validation.data);
  return updated ? NextResponse.json(updated) : jsonError(404, NOT_FOUND);
});

/** Partial update — currently only `status` is patchable. */
export const PATCH = withErrorHandling(async (request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);

  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");

  const body = parsed.body as { status?: unknown } | null;
  if (!body || typeof body.status !== "boolean") {
    return jsonError(422, "`status` must be a boolean.", { fieldErrors: { status: "Must be true or false." } });
  }

  const updated = await setPreorderStatus(id, body.status);
  return updated ? NextResponse.json(updated) : jsonError(404, NOT_FOUND);
});

export const DELETE = withErrorHandling(async (_request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, NOT_FOUND);

  const deleted = await deletePreorder(id);
  return deleted ? NextResponse.json({ success: true, id }) : jsonError(404, NOT_FOUND);
});
