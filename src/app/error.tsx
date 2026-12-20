"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertIcon, RefreshIcon } from "@/components/icons";

export default function ErrorBoundary({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-4">
      <div className="glass w-full max-w-md animate-scale-in p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <AlertIcon size={22} />
        </span>
        <h1 className="mt-4 text-lg font-semibold">Something went wrong</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          We couldn&apos;t load this page. This is usually temporary — try again, or head back to the dashboard.
        </p>
        {digest && <p className="mt-3 font-mono text-[11px] text-slate-400">Reference: {digest}</p>}
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={() => retry()} className="btn btn-primary">
            <RefreshIcon size={15} /> Try again
          </button>
          <Link href="/dashboard" className="btn btn-secondary">
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
