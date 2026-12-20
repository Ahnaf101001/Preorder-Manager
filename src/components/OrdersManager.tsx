"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, OrderStatusBadge, PageHeader, PaymentBadge } from "@/components/commerce-ui";
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, InboxIcon, PlusIcon, RefreshIcon, SearchIcon, XIcon } from "@/components/icons";
import { RowsSkeleton } from "@/components/Skeletons";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/ui";
import { formatDate, formatRelative } from "@/lib/format";
import { STATUS_LABEL, TRANSITIONS, TRANSITION_VERB } from "@/lib/order-status";
import { requestJson, useJson } from "@/lib/use-json";
import type { Order, OrderStatus, OrdersResponse } from "@/types/commerce";
import { ORDER_STATUSES } from "@/types/commerce";

const TABS: (OrderStatus | "all")[] = ["all", ...ORDER_STATUSES];
const SORTS = [
  { id: "created_at:desc", label: "Newest first" },
  { id: "created_at:asc", label: "Oldest first" },
  { id: "total_cents:desc", label: "Amount: high to low" },
  { id: "total_cents:asc", label: "Amount: low to high" },
  { id: "customer_name:asc", label: "Customer A–Z" },
] as const;

export function OrdersManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { money } = useStore();

  const statusParam = searchParams.get("status") as OrderStatus | null;
  const status: OrderStatus | "all" = statusParam && ORDER_STATUSES.includes(statusParam) ? statusParam : "all";
  const q = searchParams.get("q") ?? "";
  const sortParam = `${searchParams.get("sort") ?? "created_at"}:${searchParams.get("order") ?? "desc"}`;
  const sort = SORTS.some((s) => s.id === sortParam) ? sortParam : "created_at:desc";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const setParams = useCallback(
    (patch: Record<string, string | number | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "" || (k === "status" && v === "all") || (k === "page" && v === 1)) next.delete(k);
        else next.set(k, String(v));
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Search box: local while typing, pushed to the URL after a short pause.
  const [searchInput, setSearchInput] = useState(q);
  const [syncedQ, setSyncedQ] = useState(q);
  if (q !== syncedQ) {
    // The URL changed from outside (top-bar search, back button) — follow it.
    setSyncedQ(q);
    setSearchInput(q);
  }
  useEffect(() => {
    if (searchInput.trim() === q) return;
    const t = setTimeout(() => setParams({ q: searchInput.trim(), page: 1 }), 300);
    return () => clearTimeout(t);
  }, [searchInput, q, setParams]);

  const [reload, setReload] = useState(0);
  const [field, dir] = sort.split(":");
  const apiQuery = new URLSearchParams({ sort: field, order: dir, page: String(page), pageSize: "12" });
  if (status !== "all") apiQuery.set("status", status);
  if (q) apiQuery.set("q", q);
  const list = useJson<OrdersResponse>(`/api/orders?${apiQuery}`, reload);

  const exportQuery = new URLSearchParams();
  if (status !== "all") exportQuery.set("status", status);
  if (q) exportQuery.set("q", q);

  // Optimistic status overrides while PATCH requests are in flight.
  const [pending, setPending] = useState<Record<number, OrderStatus>>({});
  const [confirmCancel, setConfirmCancel] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const transition = async (order: Order, to: OrderStatus) => {
    setPending((p) => ({ ...p, [order.id]: to }));
    try {
      await requestJson(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ status: to }) });
      toast.success(`${order.reference} → ${STATUS_LABEL[to]}`);
    } catch (err) {
      toast.error("Status not changed", err instanceof Error ? err.message : undefined);
    } finally {
      setReload((r) => r + 1);
      setPending(({ [order.id]: _omit, ...rest }) => rest);
    }
  };

  const onSelect = (order: Order, value: string) => {
    const to = value as OrderStatus;
    if (to === order.status) return;
    if (to === "cancelled") setConfirmCancel(order);
    else void transition(order, to);
  };

  const data = list.data;
  const rows = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fulfilment"
        title="Orders"
        description="Every customer preorder — confirm, process and fulfil from one queue."
        actions={
          <>
            <button type="button" onClick={() => setReload((r) => r + 1)} className="btn btn-secondary" aria-label="Refresh orders" disabled={list.loading}>
              <RefreshIcon size={15} className={list.loading && data ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <a href={`/api/orders/export${exportQuery.toString() ? `?${exportQuery}` : ""}`} className="btn btn-secondary" download>
              <DownloadIcon size={15} /> Export CSV
            </a>
            <Link href="/orders/new" className="btn btn-primary">
              <PlusIcon size={16} strokeWidth={2.2} /> New preorder
            </Link>
          </>
        }
      />

      <section className="glass overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200/70 p-3 sm:p-4 dark:border-white/6">
          <div className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 pb-0.5" role="tablist" aria-label="Filter by status">
            {TABS.map((t) => {
              const active = t === status;
              const count = data?.counts[t];
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setParams({ status: t, page: 1 })}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                  }`}
                >
                  {t === "all" ? "All" : STATUS_LABEL[t]}
                  {count !== undefined && (
                    <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${active ? "bg-white/20 dark:bg-slate-900/10" : "bg-slate-100 dark:bg-white/10"}`}>{count}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, email, phone or reference"
                aria-label="Search orders"
                className="input h-9 pl-9 pr-8"
              />
              {searchInput && (
                <button type="button" onClick={() => setSearchInput("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white" aria-label="Clear search">
                  <XIcon size={14} />
                </button>
              )}
            </div>
            <select
              value={sort}
              onChange={(e) => {
                const [s, o] = e.target.value.split(":");
                setParams({ sort: s === "created_at" ? null : s, order: o === "desc" && s === "created_at" ? null : o, page: 1 });
              }}
              aria-label="Sort orders"
              className="input h-9 sm:w-48"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {list.error && !data ? (
          <div role="alert" className="p-6 text-sm text-rose-600 dark:text-rose-400">
            {list.error.message}{" "}
            <button type="button" className="underline" onClick={() => setReload((r) => r + 1)}>
              Retry
            </button>
          </div>
        ) : !data ? (
          <RowsSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState icon={<InboxIcon size={20} />} title={q || status !== "all" ? "No orders match" : "No orders yet"}>
            {q || status !== "all" ? (
              <button type="button" className="text-brand-600 underline dark:text-brand-400" onClick={() => { setSearchInput(""); setParams({ q: null, status: "all", page: 1 }); }}>
                Clear filters
              </button>
            ) : (
              <>Orders from the customer portal and staff appear here.</>
            )}
          </EmptyState>
        ) : (
          <div className={list.loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr className="border-b border-slate-200/70 dark:border-white/6">
                    <th scope="col" className="px-4 py-3 font-medium">Order</th>
                    <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                    <th scope="col" className="px-4 py-3 font-medium">Item</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/6">
                  {rows.map((o) => {
                    const shown = pending[o.id] ?? o.status;
                    return (
                      <tr key={o.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                        <td className="px-4 py-3 align-top">
                          <Link href={`/orders/${o.id}`} className="font-mono text-[13px] font-medium hover:text-brand-600 dark:hover:text-brand-400">
                            {o.reference}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400" title={formatDate(o.created_at)}>
                            {formatRelative(o.created_at)}
                            {o.source === "portal" ? " · portal" : ""}
                          </p>
                        </td>
                        <td className="max-w-[220px] px-4 py-3 align-top">
                          <p className="truncate font-medium">{o.customer_name}</p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{o.email}</p>
                        </td>
                        <td className="max-w-[220px] px-4 py-3 align-top">
                          <p className="truncate">{o.item_name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Qty {o.quantity}</p>
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <p className="font-medium tabular-nums">{money(o.total_cents, o.currency)}</p>
                          <PaymentBadge status={o.payment_status} />
                        </td>
                        <td className="px-4 py-3 align-top">
                          <StatusSelect order={o} shown={shown} busy={o.id in pending} onSelect={onSelect} />
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <Link href={`/orders/${o.id}`} className="btn btn-ghost btn-icon" aria-label={`Open ${o.reference}`}>
                            <ChevronRightIcon size={16} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-slate-200/70 md:hidden dark:divide-white/6">
              {rows.map((o) => (
                <li key={o.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/orders/${o.id}`} className="min-w-0">
                      <p className="truncate font-medium">{o.customer_name}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{o.reference}</span> · {formatRelative(o.created_at)}
                      </p>
                    </Link>
                    <div className="text-right">
                      <p className="font-medium tabular-nums">{money(o.total_cents, o.currency)}</p>
                      <PaymentBadge status={o.payment_status} />
                    </div>
                  </div>
                  <p className="mt-2 truncate text-sm text-slate-600 dark:text-slate-300">
                    {o.quantity} × {o.item_name}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <StatusSelect order={o} shown={pending[o.id] ?? o.status} busy={o.id in pending} onSelect={onSelect} />
                    <Link href={`/orders/${o.id}`} className="btn btn-secondary h-8 text-xs">
                      Details
                    </Link>
                  </div>
                </li>
              ))}
            </ul>

            {/* Pagination */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 px-4 py-3 text-sm dark:border-white/6">
              <p className="text-slate-500 dark:text-slate-400">
                {(data.page - 1) * data.pageSize + 1}–{Math.min(data.total, data.page * data.pageSize)} of {data.total}
              </p>
              <div className="flex items-center gap-1">
                <button type="button" className="btn btn-secondary btn-icon" disabled={data.page <= 1} onClick={() => setParams({ page: data.page - 1 })} aria-label="Previous page">
                  <ChevronLeftIcon size={16} />
                </button>
                <span className="px-2 tabular-nums text-slate-600 dark:text-slate-300">
                  {data.page} / {data.totalPages}
                </span>
                <button type="button" className="btn btn-secondary btn-icon" disabled={data.page >= data.totalPages} onClick={() => setParams({ page: data.page + 1 })} aria-label="Next page">
                  <ChevronRightIcon size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!confirmCancel}
        title={`Cancel ${confirmCancel?.reference ?? "order"}?`}
        description="The reserved units go back to the product's available stock. You can reopen the order later if capacity allows."
        confirmLabel="Cancel order"
        destructive
        loading={cancelling}
        onCancel={() => setConfirmCancel(null)}
        onConfirm={async () => {
          if (!confirmCancel) return;
          setCancelling(true);
          await transition(confirmCancel, "cancelled");
          setCancelling(false);
          setConfirmCancel(null);
        }}
      />
    </div>
  );
}

function StatusSelect({
  order,
  shown,
  busy,
  onSelect,
}: {
  order: Order;
  shown: OrderStatus;
  busy: boolean;
  onSelect: (order: Order, value: string) => void;
}) {
  const next = TRANSITIONS[order.status];
  if (!next.length) return <OrderStatusBadge status={shown} />;
  return (
    <div className="flex items-center gap-2">
      <OrderStatusBadge status={shown} />
      <select
        value=""
        disabled={busy}
        onChange={(e) => onSelect(order, e.target.value)}
        aria-label={`Change status of ${order.reference}`}
        className="h-7 max-w-[8.5rem] cursor-pointer rounded-lg border border-slate-200 bg-white px-1.5 text-xs text-slate-600 outline-none hover:border-slate-300 focus:ring-2 focus:ring-brand-500/30 disabled:opacity-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-300"
      >
        <option value="" disabled>
          Move to…
        </option>
        {next.map((s) => (
          <option key={s} value={s}>
            {TRANSITION_VERB[s] ?? STATUS_LABEL[s]}
          </option>
        ))}
      </select>
    </div>
  );
}
