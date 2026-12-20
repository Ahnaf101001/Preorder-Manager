import Link from "next/link";
import { SearchIcon } from "@/components/icons";

export default function AdminNotFound() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center">
      <div className="glass w-full max-w-md animate-scale-in p-8 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
          <SearchIcon size={20} />
        </span>
        <h1 className="mt-4 text-lg font-semibold">Not found</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">That record doesn&apos;t exist — it may have been deleted.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/orders" className="btn btn-primary">
            Orders
          </Link>
          <Link href="/preorders" className="btn btn-secondary">
            Campaigns
          </Link>
        </div>
      </div>
    </div>
  );
}
