import type { Metadata } from "next";
import Link from "next/link";
import { SearchIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="glass w-full max-w-md animate-scale-in p-8 text-center">
        <p className="bg-gradient-to-br from-brand-500 to-sky-500 bg-clip-text font-mono text-5xl font-bold text-transparent">404</p>
        <span className="mx-auto mt-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
          <SearchIcon size={20} />
        </span>
        <h1 className="mt-4 text-lg font-semibold">We couldn&apos;t find that page</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          The preorder may have been deleted, or the link is incorrect.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/preorders" className="btn btn-primary">
            Back to dashboard
          </Link>
          <Link href="/preorders/create" className="btn btn-secondary">
            New preorder
          </Link>
        </div>
      </div>
    </div>
  );
}
