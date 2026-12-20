import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson, withErrorHandling } from "@/lib/api";
import { FILTERS, SORT_FIELDS, createPreorder, listPreorders } from "@/lib/preorders";
import { validatePreorderInput } from "@/lib/validation";
import type { FilterTab, SortField } from "@/types";

export const dynamic = "force-dynamic";

function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const GET = withErrorHandling(async (request: NextRequest) => {
  const sp = request.nextUrl.searchParams;
  const filter = sp.get("filter") as FilterTab;
  const sortField = sp.get("sortField") as SortField;

  const result = await listPreorders({
    filter: FILTERS.includes(filter) ? filter : "all",
    sortField: SORT_FIELDS.includes(sortField) ? sortField : "created_at",
    sortOrder: sp.get("sortOrder") === "asc" ? "asc" : "desc",
    page: clampInt(sp.get("page"), 1, 1, 100_000),
    pageSize: clampInt(sp.get("pageSize"), 10, 1, 100),
    q: (sp.get("q") ?? "").slice(0, 120),
  });

  return NextResponse.json(result);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");

  const validation = validatePreorderInput(parsed.body);
  if (!validation.ok) {
    return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: validation.errors });
  }

  const created = await createPreorder(validation.data);
  return NextResponse.json(created, {
    status: 201,
    headers: { Location: `/api/preorders/${created.id}` },
  });
});
