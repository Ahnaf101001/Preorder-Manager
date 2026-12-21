import { NextResponse, type NextRequest } from "next/server";
import { jsonError, readJson, withErrorHandling } from "@/lib/api";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, checkPassword, createSessionToken, isAuthEnabled } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const POST = withErrorHandling(async (request: NextRequest) => {
  if (!isAuthEnabled()) return NextResponse.json({ ok: true, authEnabled: false });
  const parsed = await readJson(request);
  const password = parsed.ok && typeof (parsed.body as { password?: unknown })?.password === "string" ? (parsed.body as { password: string }).password : "";
  // Small fixed delay blunts online guessing.
  await new Promise((r) => setTimeout(r, 400));
  if (!(await checkPassword(password))) return jsonError(401, "Incorrect password.");

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
});
