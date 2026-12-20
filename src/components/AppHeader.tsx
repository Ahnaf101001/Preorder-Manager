"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoIcon, PlusIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV = [{ href: "/preorders", label: "Dashboard", match: (p: string) => p === "/preorders" }];

export function AppHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl dark:border-white/6 dark:bg-slate-950/60">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/preorders" className="group flex items-center gap-2.5" aria-label="Preorder Manager home">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white shadow-[0_4px_12px_-4px_rgb(79_70_229/0.7)] transition-transform group-hover:scale-105">
            <LogoIcon size={17} strokeWidth={2} />
          </span>
          <span className="hidden text-[15px] font-semibold tracking-tight sm:inline">Preorder Manager</span>
        </Link>

        <nav className="ml-2 flex items-center gap-1" aria-label="Primary">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-900/6 text-slate-900 dark:bg-white/10 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          {pathname !== "/preorders/create" && (
            <Link href="/preorders/create" className="btn btn-brand h-9">
              <PlusIcon size={16} strokeWidth={2.2} />
              <span className="hidden sm:inline">New preorder</span>
              <span className="sm:hidden">New</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
