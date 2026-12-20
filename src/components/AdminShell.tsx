"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BagIcon,
  ChartIcon,
  CogIcon,
  ExternalIcon,
  GridIcon,
  LayersIcon,
  LogOutIcon,
  LogoIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
  XIcon,
} from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: GridIcon },
  { href: "/orders", label: "Orders", icon: BagIcon },
  { href: "/products", label: "Products", icon: TagIcon },
  { href: "/preorders", label: "Campaigns", icon: LayersIcon },
  { href: "/analytics", label: "Analytics", icon: ChartIcon },
  { href: "/settings", label: "Settings", icon: CogIcon },
];

const STOREFRONT = [
  { href: "/order", label: "Customer portal" },
  { href: "/track", label: "Order tracking" },
];

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function Brand({ storeName }: { storeName: string }) {
  return (
    <Link href="/dashboard" className="group flex min-w-0 items-center gap-2.5" aria-label="Go to dashboard">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white shadow-[0_4px_12px_-4px_rgb(79_70_229/0.7)] transition-transform group-hover:scale-105">
        <LogoIcon size={17} strokeWidth={2} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold leading-tight tracking-tight">Preorder Manager</span>
        <span className="block truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400">{storeName}</span>
      </span>
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-slate-900/[0.06] text-slate-900 dark:bg-white/10 dark:text-white"
                : "text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
            }`}
          >
            <Icon
              size={17}
              className={active ? "text-brand-600 dark:text-brand-300" : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({
  pathname,
  storeName,
  authEnabled,
  onNavigate,
}: {
  pathname: string;
  storeName: string;
  authEnabled: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const logout = async () => {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="px-1 pt-1">
        <Brand storeName={storeName} />
      </div>
      <Link href="/orders/new" onClick={onNavigate} className="btn btn-brand w-full">
        <PlusIcon size={16} strokeWidth={2.2} /> New preorder
      </Link>
      <NavLinks pathname={pathname} onNavigate={onNavigate} />
      <div>
        <p className="px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">Storefront</p>
        <div className="mt-1.5 flex flex-col gap-0.5">
          {STOREFRONT.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              onClick={onNavigate}
              className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
            >
              {s.label}
              <ExternalIcon size={13} className="text-slate-400" />
            </Link>
          ))}
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-200/70 pt-4 dark:border-white/8">
        <Link href="/" onClick={onNavigate} className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
          ← Home
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {authEnabled && (
            <button type="button" onClick={logout} disabled={signingOut} className="btn btn-ghost btn-icon h-9 w-9" aria-label="Sign out" title="Sign out">
              <LogOutIcon size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminShell({
  storeName,
  authEnabled,
  children,
}: {
  storeName: string;
  authEnabled: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerFor, setDrawerFor] = useState<string | null>(null);
  // The drawer is tied to the path it was opened on, so navigating closes it without an effect.
  const drawerOpen = drawerFor === pathname;
  const close = () => setDrawerFor(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerFor(null);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  // Quick search in the top bar jumps to the orders list.
  const [quick, setQuick] = useState("");
  const submitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quick.trim();
    router.push(q ? `/orders?q=${encodeURIComponent(q)}` : "/orders");
    setQuick("");
  };

  const current = NAV.find((n) => isActive(pathname, n.href));

  return (
    <div className="min-h-dvh lg:pl-64 print:pl-0">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/70 bg-white/70 backdrop-blur-xl lg:block dark:border-white/6 dark:bg-slate-950/60 print:hidden">
        <SidebarBody pathname={pathname} storeName={storeName} authEnabled={authEnabled} />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 animate-fade-in bg-slate-950/40 backdrop-blur-sm" onClick={close} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-slide-up border-r border-slate-200/70 bg-white shadow-2xl dark:border-white/8 dark:bg-slate-950">
            <button type="button" onClick={close} className="btn btn-ghost btn-icon absolute right-3 top-4 h-9 w-9" aria-label="Close navigation">
              <XIcon size={18} />
            </button>
            <SidebarBody pathname={pathname} storeName={storeName} authEnabled={authEnabled} onNavigate={close} />
          </div>
        </div>
      )}

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl dark:border-white/6 dark:bg-slate-950/60 print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerFor(pathname)}
            className="btn btn-ghost btn-icon -ml-1.5 h-9 w-9 lg:hidden"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
          >
            <MenuIcon size={19} />
          </button>
          <p className="truncate text-sm font-semibold lg:hidden">{current?.label ?? "Preorder Manager"}</p>
          <form onSubmit={submitQuick} role="search" className="relative ml-auto hidden w-full max-w-xs sm:block lg:ml-0">
            <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              placeholder="Find order, customer, email…"
              aria-label="Search orders"
              className="input h-9 pl-9"
            />
          </form>
          <div className="ml-auto flex items-center gap-1.5">
            <Link href="/order" className="btn btn-ghost hidden h-9 md:inline-flex">
              View storefront <ExternalIcon size={13} />
            </Link>
            <span className="hidden lg:contents">
              <ThemeToggle />
            </span>
            <Link href="/orders/new" className="btn btn-primary h-9 lg:hidden">
              <PlusIcon size={16} strokeWidth={2.2} />
              <span>New</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
    </div>
  );
}
