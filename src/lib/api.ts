import "server-only";
import { NextResponse } from "next/server";
import { DatabaseConfigError } from "@/lib/db";
import type { ApiError } from "@/types";

export function jsonError(status: number, error: string, extra?: Omit<ApiError, "error">) {
  return NextResponse.json<ApiError>({ error, ...extra }, { status });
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
      if (err instanceof DatabaseConfigError) {
        return jsonError(503, err.message);
      }
      console.error("[api] Unhandled error:", err);
      return jsonError(500, "Something went wrong on our side. Please try again.");
    }
  };
}
