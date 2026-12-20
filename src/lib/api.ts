import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isAuthorized } from "@/lib/auth";
import { DatabaseConfigError } from "@/lib/db";
import { OrderError } from "@/lib/orders";
import { CatalogError } from "@/lib/products";
import type { ApiError } from "@/types";

export function jsonError(status: number, error: string, extra?: Omit<ApiError, "error"> | { fieldErrors?: Record<string, string> }) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Parses a route `[id]` segment; returns null for anything that is not a
 *  positive safe integer. */
export function parseId(raw: string): number | null {
  if (!/^\d{1,15}$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 && Number.isSafeInteger(id) ? id : null;
}

export async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

/** Wraps a route handler so that unexpected failures become clean JSON
 *  responses instead of unhandled rejections / HTML 500 pages. */
export function withErrorHandling<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof OrderError || err instanceof CatalogError) {
        return jsonError(err.status, err.message, err instanceof OrderError && err.fieldErrors ? { fieldErrors: err.fieldErrors } : undefined);
      }
      if (err instanceof DatabaseConfigError) {
        return jsonError(503, err.message);
      }
      console.error("[api] Unhandled error:", err);
      return jsonError(500, "Something went wrong on our side. Please try again.");
    }
  };
}

/** Staff-only handler: error handling plus an auth check that does not rely on
 *  the Proxy alone (defence in depth). */
export function withStaff<C extends unknown[]>(
  handler: (request: NextRequest, ...rest: C) => Promise<Response>,
): (request: NextRequest, ...rest: C) => Promise<Response> {
  return withErrorHandling(async (request: NextRequest, ...rest: C) => {
    if (!(await isAuthorized(request.cookies.get(SESSION_COOKIE)?.value))) {
      return jsonError(401, "Sign in as staff to use this endpoint.");
    }
    return handler(request, ...rest);
  });
}

export function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
