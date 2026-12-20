"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";

const LINKS = [
  { href: "/order", label: "Preorder" },
  { href: "/track", label: "Track order" },
];

export function PublicHeader({ storeName }: { storeName: string }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl dark:border-white/6 dark:bg-slate-950/60 print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" className="group flex min-w-0 items-center gap-2.5" aria-label={`${storeName} home`}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white shadow-[0_4px_12px_-4px_rgb(79_70_229/0.7)] transition-transform group-hover:scale-105">
            <LogoIcon size={17} strokeWidth={2} />
          </span>
          <span className="hidden truncate text-[15px] font-semibold tracking-tight sm:inline">{storeName}</span>
        </Link>
        <nav aria-label="Storefront" className="ml-auto flex items-center gap-0.5 sm:ml-4">
          {LINKS.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3 ${
                  active
                    ? "bg-slate-900/6 text-slate-900 dark:bg-white/10 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-1 sm:ml-auto">
          <ThemeToggle />
          <Link href="/dashboard" className="btn btn-primary hidden h-9 sm:inline-flex">
            Dashboard
          </Link>
        </div>
      </div>
    </header>
  );
}
