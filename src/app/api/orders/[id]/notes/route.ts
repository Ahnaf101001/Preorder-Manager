import { NextResponse, type NextRequest } from "next/server";
import { jsonError, parseId, readJson, withStaff } from "@/lib/api";
import { addOrderNote } from "@/lib/orders";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Internal staff note — appears on the order timeline, never on public tracking. */
export const POST = withStaff(async (request: NextRequest, { params }: Ctx) => {
  const id = parseId((await params).id);
  if (id === null) return jsonError(404, "Order not found.");
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  const message = typeof (parsed.body as { message?: unknown })?.message === "string" ? (parsed.body as { message: string }).message.trim() : "";
  if (!message) return jsonError(422, "Note can't be empty.", { fieldErrors: { message: "Write a note first." } });
  if (message.length > 1000) return jsonError(422, "Note must be 1000 characters or fewer.", { fieldErrors: { message: "Too long." } });
  return NextResponse.json(await addOrderNote(id, message), { status: 201 });
});
