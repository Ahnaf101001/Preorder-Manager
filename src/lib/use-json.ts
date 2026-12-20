"use client";

import { useEffect, useState } from "react";

export class FetchError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "FetchError";
  }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body && typeof body.error === "string" ? body.error : `Request failed (${res.status})`;
    throw Object.assign(new FetchError(msg, res.status), { body });
  }
  return body as T;
}

interface State<T> {
  key: string;
  data?: T;
  error?: FetchError;
}

/**
 * Minimal SWR-style hook. State is only set from async callbacks (never
 * synchronously inside the effect), and the previous data is kept while a new
 * request is in flight so the UI can dim instead of flashing empty.
 */
export function useJson<T>(url: string, reloadToken = 0) {
  const key = `${url}#${reloadToken}`;
  const [state, setState] = useState<State<T>>({ key: "" });

  useEffect(() => {
    const controller = new AbortController();
    requestJson<T>(url, { signal: controller.signal })
      .then((data) => setState({ key, data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const error = err instanceof FetchError ? err : new FetchError("Network error — check your connection.", 0);
        setState((prev) => ({ key, data: prev.data, error }));
      });
    return () => controller.abort();
  }, [url, key]);

  return {
    data: state.data,
    error: state.key === key ? state.error : undefined,
    loading: state.key !== key,
  };
}
