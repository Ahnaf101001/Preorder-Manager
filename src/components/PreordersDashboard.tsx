"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KpiStrip } from "@/components/KpiStrip";
import { RowsSkeleton } from "@/components/Skeletons";
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InboxIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  SortIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import { useToast } from "@/components/Toast";
import { ConfirmDialog, StatusBadge, Switch } from "@/components/ui";
import { formatDate, formatNumber, formatRelative, formatTime, getScheduleState } from "@/lib/format";
import { requestJson, useJson } from "@/lib/use-json";
import type { FilterTab, Preorder, PreorderStats, PreordersResponse, SortField, SortOrder } from "@/types";

const PAGE_SIZE = 10;

const TABS: { id: FilterTab; label: string; count: (s: PreorderStats) => number }[] = [
  { id: "all", label: "All", count: (s) => s.total },
  { id: "live", label: "Live", count: (s) => s.live },
  { id: "scheduled", label: "Scheduled", count: (s) => s.scheduled },
  { id: "ended", label: "Ended", count: (s) => s.ended },
  { id: "active", label: "Active", count: (s) => s.active },
  { id: "inactive", label: "Inactive", count: (s) => s.inactive },
];

const SORT_LABELS: Record<SortField, string> = {
  created_at: "Date created",
  name: "Name",
  products: "Products",
  starts_at: "Start date",
  ends_at: "End date",
};

const DEFAULTS = { filter: "all", sortField: "created_at", sortOrder: "desc", page: "1", q: "" } as const;

const WHEN_LABEL: Record<string, string> = {
  "regardless-of-stock": "Regardless of stock",
  "out-of-stock": "When out of stock",
};

export function PreordersDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();

  /* ------------------------------------------------------------ URL state */
  const filter = (TABS.some((t) => t.id === searchParams.get("filter")) ? searchParams.get("filter") : "all") as FilterTab;
  const sortField = ((searchParams.get("sortField") as SortField) in SORT_LABELS
    ? searchParams.get("sortField")
    : "created_at") as SortField;
  const sortOrder: SortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const q = searchParams.get("q") ?? "";

  const setParams = useCallback(
    (overrides: Partial<Record<keyof typeof DEFAULTS, string | number>>, mode: "push" | "replace" = "push") => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(overrides)) {
        const value = String(v ?? "");
        if (value === "" || value === DEFAULTS[k as keyof typeof DEFAULTS]) next.delete(k);
        else next.set(k, value);
      }
      const qs = next.toString();
      router[mode](qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  /* ---------------------------------------------------------------- Data */
  const [listToken, setListToken] = useState(0);
  const [statsToken, setStatsToken] = useState(0);

  const listUrl = useMemo(() => {
    const p = new URLSearchParams({
      filter,
      sortField,
      sortOrder,
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (q) p.set("q", q);
    return `/api/preorders?${p.toString()}`;
  }, [filter, sortField, sortOrder, page, q]);

  const list = useJson<PreordersResponse>(listUrl, listToken);
  const stats = useJson<PreorderStats>("/api/preorders/stats", statsToken);

  const refreshAll = useCallback(() => {
    setListToken((t) => t + 1);
    setStatsToken((t) => t + 1);
  }, []);

  /* -------------------------------------------------------------- Search */
  const [searchInput, setSearchInput] = useState(q);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchInput.trim() === q) return;
    const t = setTimeout(() => setParams({ q: searchInput.trim(), page: 1 }, "replace"), 300);
    return () => clearTimeout(t);
  }, [searchInput, q, setParams]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  /* ---------------------------------------------- Optimistic status edits */
  const [overrides, setOverrides] = useState<Record<number, number>>({});
  const [pending, setPending] = useState<Record<number, boolean>>({});

  const rows: Preorder[] = useMemo(
    () => (list.data?.data ?? []).map((p) => (p.id in overrides ? { ...p, status: overrides[p.id] } : p)),
    [list.data, overrides],
  );

  const toggleStatus = async (p: Preorder) => {
    const next = p.status ? 0 : 1;
    setOverrides((o) => ({ ...o, [p.id]: next }));
    setPending((s) => ({ ...s, [p.id]: true }));
    try {
      await requestJson(`/api/preorders/${p.id}`, { method: "PATCH", body: JSON.stringify({ status: next === 1 }) });
      toast.success(next ? "Preorder activated" : "Preorder deactivated", p.name);
      setStatsToken((t) => t + 1);
      if (filter !== "all") setListToken((t) => t + 1);
    } catch (err) {
      setOverrides((o) => ({ ...o, [p.id]: p.status }));
      toast.error("Couldn't update status", err instanceof Error ? err.message : undefined);
    } finally {
      setPending((s) => {
        const copy = { ...s };
        delete copy[p.id];
        return copy;
      });
    }
  };

  /* ----------------------------------------------------------- Selection */
  const [selection, setSelection] = useState<{ key: string; ids: number[] }>({ key: "", ids: [] });
  const selectedIds = useMemo(
    () => new Set(selection.key === listUrl ? selection.ids : []),
    [selection, listUrl],
  );
  const setSelected = (ids: number[]) => setSelection({ key: listUrl, ids });
  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id));
  const someSelected = !allSelected && rows.some((r) => selectedIds.has(r.id));

  /* ------------------------------------------------------------- Deletes */
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const runDelete = async () => {
    if (!confirm) return;
    setBusy(true);
    const results = await Promise.allSettled(
      confirm.ids.map((id) => requestJson(`/api/preorders/${id}`, { method: "DELETE" })),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    const ok = results.length - failed;
    if (ok) toast.success(ok === 1 ? "Preorder deleted" : `${ok} preorders deleted`);
    if (failed) toast.error(`${failed} deletion${failed === 1 ? "" : "s"} failed`, "Please try again.");
    setBusy(false);
    setConfirm(null);
    setSelected([]);
    refreshAll();
  };

  const bulkStatus = async (status: boolean) => {
    const ids = [...selectedIds];
    setBusy(true);
    const results = await Promise.allSettled(
      ids.map((id) => requestJson(`/api/preorders/${id}`, { method: "PATCH", body: JSON.stringify({ status }) })),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    const ok = ids.length - failed;
    if (ok) toast.success(`${ok} preorder${ok === 1 ? "" : "s"} ${status ? "activated" : "deactivated"}`);
    if (failed) toast.error(`${failed} update${failed === 1 ? "" : "s"} failed`);
    setOverrides((o) => {
      const copy = { ...o };
      ids.forEach((id) => delete copy[id]);
      return copy;
    });
    setBusy(false);
    setSelected([]);
    refreshAll();
  };

  /* -------------------------------------------------------------- Render */
  const total = list.data?.total ?? 0;
  const currentPage = list.data?.page ?? page;
  const totalPages = list.data?.totalPages ?? 1;
  const from = total ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, total);
  const initialLoading = !list.data && !list.error;
  const dbError = stats.error?.status === 503 ? stats.error : list.error?.status === 503 ? list.error : undefined;

  const onSort = (field: SortField) => {
    if (field === sortField) setParams({ sortOrder: sortOrder === "asc" ? "desc" : "asc", page: 1 });
    else setParams({ sortField: field, sortOrder: field === "name" ? "asc" : "desc", page: 1 });
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex animate-fade-in flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">Campaigns</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Preorder campaigns</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Schedule campaigns, monitor what&apos;s live and control availability in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshAll}
            className="btn btn-secondary"
            aria-label="Refresh data"
            disabled={list.loading && !!list.data}
          >
            <RefreshIcon size={15} className={list.loading && list.data ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link href="/preorders/create" className="btn btn-primary">
            <PlusIcon size={16} strokeWidth={2.2} />
            Create preorder
          </Link>
        </div>
      </div>

      {dbError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertIcon size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Database unavailable</p>
            <p className="mt-0.5 opacity-90">{dbError.message}</p>
          </div>
        </div>
      )}

      <KpiStrip stats={stats.data} loading={stats.loading} />

      {/* Table card */}
      <section className="glass animate-slide-up overflow-hidden" aria-label="Preorders list">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200/70 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between dark:border-white/6">
          <div role="tablist" aria-label="Filter preorders" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:pb-0 [scrollbar-width:none]">
            {TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setParams({ filter: tab.id, page: 1 })}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                    active
                      ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                  {stats.data && (
                    <span
                      className={`rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${
                        active ? "bg-white/20 dark:bg-slate-900/10" : "bg-slate-900/6 dark:bg-white/10"
                      }`}
                    >
                      {tab.count(stats.data)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1 lg:w-72 lg:flex-none">
              <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name or #ID"
                aria-label="Search preorders by name or ID"
                className="input h-9 pl-9 pr-14 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10"
                  aria-label="Clear search"
                >
                  <XIcon size={14} />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-[10px] text-slate-400 sm:block dark:border-white/10 dark:bg-white/5">
                  /
                </kbd>
              )}
            </div>

            {/* Mobile / compact sort */}
            <label className="relative lg:hidden">
              <span className="sr-only">Sort by</span>
              <SortIcon size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={`${sortField}:${sortOrder}`}
                onChange={(e) => {
                  const [f, o] = e.target.value.split(":");
                  setParams({ sortField: f, sortOrder: o, page: 1 });
                }}
                className="input h-9 w-auto appearance-none pl-8 pr-3"
              >
                {(Object.keys(SORT_LABELS) as SortField[]).flatMap((f) =>
                  (["desc", "asc"] as SortOrder[]).map((o) => (
                    <option key={`${f}:${o}`} value={`${f}:${o}`}>
                      {SORT_LABELS[f]} {o === "asc" ? "↑" : "↓"}
                    </option>
                  )),
                )}
              </select>
            </label>
          </div>
        </div>

        {/* Bulk actions */}
        {selectedIds.size > 0 && (
          <div className="flex animate-fade-in flex-wrap items-center gap-2 border-b border-brand-200/60 bg-brand-50/70 px-4 py-2.5 text-sm dark:border-brand-400/10 dark:bg-brand-500/10">
            <span className="font-medium text-brand-700 dark:text-brand-200">{selectedIds.size} selected</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="btn btn-secondary h-8" disabled={busy} onClick={() => bulkStatus(true)}>
                Activate
              </button>
              <button className="btn btn-secondary h-8" disabled={busy} onClick={() => bulkStatus(false)}>
                Deactivate
              </button>
              <button
                className="btn h-8 bg-rose-600/10 text-rose-700 hover:bg-rose-600/15 dark:text-rose-300"
                disabled={busy}
                onClick={() => setConfirm({ ids: [...selectedIds], label: `${selectedIds.size} preorders` })}
              >
                <TrashIcon size={14} /> Delete
              </button>
              <button className="btn btn-ghost h-8" onClick={() => setSelected([])}>
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        <div className={`relative transition-opacity duration-200 ${list.loading && list.data ? "opacity-60" : ""}`}>
          {initialLoading ? (
            <RowsSkeleton />
          ) : list.error && !list.data ? (
            <EmptyState
              icon={<AlertIcon size={22} />}
              title="Couldn't load preorders"
              description={list.error.message}
              action={
                <button className="btn btn-secondary" onClick={refreshAll}>
                  <RefreshIcon size={15} /> Try again
                </button>
              }
            />
          ) : rows.length === 0 ? (
            q || filter !== "all" ? (
              <EmptyState
                icon={<SearchIcon size={22} />}
                title="No matching preorders"
                description={q ? `Nothing matches “${q}” in this view.` : "There are no preorders in this view yet."}
                action={
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      setSearchInput("");
                      setParams({ q: "", filter: "all", page: 1 });
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <EmptyState
                icon={<InboxIcon size={22} />}
                title="No preorders yet"
                description="Create your first preorder campaign to start collecting demand before stock arrives."
                action={
                  <Link href="/preorders/create" className="btn btn-primary">
                    <PlusIcon size={16} /> Create preorder
                  </Link>
                }
              />
            )
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-left text-xs uppercase tracking-wider text-slate-500 dark:border-white/6 dark:text-slate-400">
                      <th className="w-10 py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          className="checkbox"
                          aria-label="Select all on this page"
                          checked={allSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someSelected;
                          }}
                          onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
                        />
                      </th>
                      <SortableTh field="name" label="Preorder" {...{ sortField, sortOrder, onSort }} />
                      <SortableTh field="products" label="Products" {...{ sortField, sortOrder, onSort }} />
                      <th className="px-3 py-3 font-medium">Condition</th>
                      <SortableTh field="starts_at" label="Starts" {...{ sortField, sortOrder, onSort }} />
                      <SortableTh field="ends_at" label="Ends" {...{ sortField, sortOrder, onSort }} />
                      <th className="px-3 py-3 font-medium">State</th>
                      <th className="px-3 py-3 font-medium">Active</th>
                      <th className="py-3 pl-3 pr-4 text-right font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/4">
                    {rows.map((p) => {
                      const selected = selectedIds.has(p.id);
                      return (
                        <tr
                          key={p.id}
                          className={`group transition-colors ${
                            selected ? "bg-brand-50/60 dark:bg-brand-500/7" : "hover:bg-slate-50/80 dark:hover:bg-white/2"
                          }`}
                        >
                          <td className="py-3 pl-4 pr-2">
                            <input
                              type="checkbox"
                              className="checkbox"
                              aria-label={`Select ${p.name}`}
                              checked={selected}
                              onChange={(e) =>
                                setSelected(
                                  e.target.checked ? [...selectedIds, p.id] : [...selectedIds].filter((id) => id !== p.id),
                                )
                              }
                            />
                          </td>
                          <td className="max-w-[280px] px-3 py-3">
                            <Link
                              href={`/preorders/${p.id}`}
                              className="block truncate font-medium text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-300"
                              title={p.name}
                            >
                              {p.name}
                            </Link>
                            <span className="font-mono text-[11px] text-slate-400">#{p.id} · created {formatRelative(p.created_at)}</span>
                          </td>
                          <td className="px-3 py-3 tabular-nums text-slate-700 dark:text-slate-300">{formatNumber(p.products)}</td>
                          <td className="px-3 py-3 text-slate-600 dark:text-slate-400">{WHEN_LABEL[p.preorder_when] ?? p.preorder_when}</td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <DateCell value={p.starts_at} />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            {p.ends_at ? <DateCell value={p.ends_at} /> : <span className="text-slate-400">No end date</span>}
                          </td>
                          <td className="px-3 py-3">
                            <StatusBadge state={getScheduleState(p)} />
                          </td>
                          <td className="px-3 py-3">
                            <Switch
                              size="sm"
                              checked={p.status === 1}
                              disabled={pending[p.id]}
                              onChange={() => toggleStatus(p)}
                              label={`${p.status ? "Deactivate" : "Activate"} ${p.name}`}
                            />
                          </td>
                          <td className="py-3 pl-3 pr-4">
                            <RowActions p={p} onDelete={() => setConfirm({ ids: [p.id], label: `“${p.name}”` })} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="divide-y divide-slate-100 md:hidden dark:divide-white/5">
                {rows.map((p) => (
                  <li key={p.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <Link href={`/preorders/${p.id}`} className="block truncate font-medium text-slate-900 dark:text-white">
                          {p.name}
                        </Link>
                        <div className="mt-1 flex items-center gap-2">
                          <StatusBadge state={getScheduleState(p)} />
                          <span className="font-mono text-[11px] text-slate-400">#{p.id}</span>
                        </div>
                      </div>
                      <Switch
                        checked={p.status === 1}
                        disabled={pending[p.id]}
                        onChange={() => toggleStatus(p)}
                        label={`${p.status ? "Deactivate" : "Activate"} ${p.name}`}
                      />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                      <div>
                        <dt className="text-slate-400">Starts</dt>
                        <dd className="text-slate-700 dark:text-slate-300">{formatDate(p.starts_at)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Ends</dt>
                        <dd className="text-slate-700 dark:text-slate-300">{p.ends_at ? formatDate(p.ends_at) : "No end date"}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Products</dt>
                        <dd className="text-slate-700 dark:text-slate-300">{formatNumber(p.products)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Condition</dt>
                        <dd className="text-slate-700 dark:text-slate-300">{WHEN_LABEL[p.preorder_when]}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex justify-end">
                      <RowActions p={p} onDelete={() => setConfirm({ ids: [p.id], label: `“${p.name}”` })} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200/70 px-4 py-3 text-sm sm:flex-row dark:border-white/6">
            <p className="text-slate-500 dark:text-slate-400">
              Showing <span className="font-medium text-slate-900 tabular-nums dark:text-white">{from}</span>–
              <span className="font-medium text-slate-900 tabular-nums dark:text-white">{to}</span> of{" "}
              <span className="font-medium text-slate-900 tabular-nums dark:text-white">{total}</span>
            </p>
            <nav className="flex items-center gap-1" aria-label="Pagination">
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => setParams({ page: currentPage - 1 })}
                disabled={currentPage <= 1}
                aria-label="Previous page"
              >
                <ChevronLeftIcon size={16} />
              </button>
              {pageNumbers(currentPage, totalPages).map((n, i) =>
                n === "…" ? (
                  <span key={`gap-${i}`} className="px-1 text-slate-400">
                    …
                  </span>
                ) : (
                  <button
                    key={n}
                    onClick={() => setParams({ page: n })}
                    aria-current={n === currentPage ? "page" : undefined}
                    className={`btn btn-icon tabular-nums ${n === currentPage ? "btn-primary" : "btn-ghost"}`}
                  >
                    {n}
                  </button>
                ),
              )}
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => setParams({ page: currentPage + 1 })}
                disabled={currentPage >= totalPages}
                aria-label="Next page"
              >
                <ChevronRightIcon size={16} />
              </button>
            </nav>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm && confirm.ids.length > 1 ? `Delete ${confirm.ids.length} preorders?` : "Delete preorder?"}
        description={`${confirm?.label ?? "This preorder"} will be permanently removed. This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        loading={busy}
        onConfirm={runDelete}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- Helpers */

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

function SortableTh({
  field,
  label,
  sortField,
  sortOrder,
  onSort,
}: {
  field: SortField;
  label: string;
  sortField: SortField;
  sortOrder: SortOrder;
  onSort: (f: SortField) => void;
}) {
  const active = sortField === field;
  return (
    <th className="px-3 py-3 font-medium" aria-sort={active ? (sortOrder === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-slate-900 dark:hover:text-white ${
          active ? "text-slate-900 dark:text-white" : ""
        }`}
      >
        {label}
        {active ? (
          sortOrder === "asc" ? <ArrowUpIcon size={12} strokeWidth={2.4} /> : <ArrowDownIcon size={12} strokeWidth={2.4} />
        ) : (
          <SortIcon size={12} className="opacity-40" />
        )}
      </button>
    </th>
  );
}

function DateCell({ value }: { value: string }) {
  return (
    <div className="leading-tight">
      <span className="text-slate-700 dark:text-slate-300">{formatDate(value)}</span>
      <span className="block text-[11px] text-slate-400">
        {formatTime(value)} · {formatRelative(value)}
      </span>
    </div>
  );
}

function RowActions({ p, onDelete }: { p: Preorder; onDelete: () => void }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Link href={`/preorders/${p.id}`} className="btn btn-ghost btn-icon" aria-label={`Edit ${p.name}`} title="Edit">
        <PencilIcon size={15} />
      </Link>
      <button
        type="button"
        onClick={onDelete}
        className="btn btn-ghost btn-icon hover:!bg-rose-50 hover:!text-rose-600 dark:hover:!bg-rose-500/10 dark:hover:!text-rose-400"
        aria-label={`Delete ${p.name}`}
        title="Delete"
      >
        <TrashIcon size={15} />
      </button>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex animate-fade-in flex-col items-center px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
        {icon}
      </span>
      <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
