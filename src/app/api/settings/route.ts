import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson, withStaff } from "@/lib/api";
import { validateSettingsInput } from "@/lib/commerce-validation";
import { readSettings, saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const GET = withStaff(async () => NextResponse.json(await readSettings()));

export const PUT = withStaff(async (request: NextRequest) => {
  const parsed = await readJson(request);
  if (!parsed.ok) return jsonError(400, "Request body must be valid JSON.");
  const v = validateSettingsInput(parsed.body);
  if (!v.ok) return jsonError(422, "Please fix the highlighted fields.", { fieldErrors: v.errors });
  return NextResponse.json(await saveSettings(v.data));
});
