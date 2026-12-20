"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CapacityBar, EmptyState, PageHeader } from "@/components/commerce-ui";
import { Field, fieldProps } from "@/components/Field";
import { BoxesIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/icons";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/Toast";
import { ConfirmDialog, Modal, Spinner, StatusBadge, Switch } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { currencySymbol, toMoneyInput } from "@/lib/money";
import { FetchError, requestJson } from "@/lib/use-json";
import type { Product } from "@/types/commerce";

type Campaign = { id: number; name: string; status: number };
type View = "active" | "archived" | "all";

export function ProductsManager({ products, campaigns }: { products: Product[]; campaigns: Campaign[] }) {
  const { money, depositPercent } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [view, setView] = useState<View>("active");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [removing, setRemoving] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);

  const term = query.trim().toLowerCase();
  const shown = products.filter(
    (p) =>
      (view === "all" || (view === "active" ? p.status === 1 : p.status === 0)) &&
      (!term || p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)),
  );
  const counts = {
    active: products.filter((p) => p.status === 1).length,
    archived: products.filter((p) => p.status === 0).length,
    all: products.length,
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      const r = await requestJson<{ result: "deleted" | "archived" }>(`/api/products/${removing.id}`, { method: "DELETE" });
      toast.success(r.result === "archived" ? `${removing.name} archived` : `${removing.name} deleted`, r.result === "archived" ? "It has orders, so it was archived to keep their history." : undefined);
      router.refresh();
    } catch (err) {
      toast.error("Couldn't remove product", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description="Prices, deposits, release dates and capacity caps for everything you sell on preorder."
        actions={
          <button type="button" onClick={() => setEditing("new")} className="btn btn-primary">
            <PlusIcon size={16} strokeWidth={2.2} /> Add product
          </button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1" role="tablist" aria-label="Product status">
          {(["active", "archived", "all"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                view === v ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
              }`}
            >
              {v}
              <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${view === v ? "bg-white/20 dark:bg-slate-900/10" : "bg-slate-100 dark:bg-white/10"}`}>{counts[v]}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or SKU" aria-label="Search products" className="input h-9 pl-9" />
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="glass">
          <EmptyState icon={<BoxesIcon size={20} />} title={term ? "No products match" : view === "archived" ? "Nothing archived" : "No products yet"}>
            {!term && view !== "archived" && (
              <button type="button" onClick={() => setEditing("new")} className="text-brand-600 underline dark:text-brand-400">
                Add your first product
              </button>
            )}
          </EmptyState>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <article key={p.id} className={`glass flex min-w-0 flex-col p-5 ${p.status === 0 ? "opacity-70" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{p.sku}</p>
                  <h2 className="mt-0.5 truncate font-semibold" title={p.name}>
                    {p.name}
                  </h2>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <button type="button" onClick={() => setEditing(p)} className="btn btn-ghost btn-icon" aria-label={`Edit ${p.name}`}>
                    <PencilIcon size={15} />
                  </button>
                  <button type="button" onClick={() => setRemoving(p)} className="btn btn-ghost btn-icon hover:text-rose-600" aria-label={`Remove ${p.name}`}>
                    <TrashIcon size={15} />
                  </button>
                </div>
              </div>
              {p.description && <p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{p.description}</p>}

              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Price</dt>
                  <dd className="font-medium tabular-nums">{money(p.price_cents)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Deposit</dt>
                  <dd className="font-medium tabular-nums" title={p.deposit_cents === null ? `Store default (${depositPercent}%)` : undefined}>
                    {money(p.effective_deposit_cents)}
                    {p.deposit_cents === null && <span className="text-xs font-normal text-slate-400"> · {depositPercent}%</span>}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Release</dt>
                  <dd className="font-medium">{p.release_date ? formatDate(p.release_date) : "TBC"}</dd>
                </div>
              </dl>

              <div className="mt-4">
                <CapacityBar reserved={p.reserved} max={p.max_quantity} />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-xs text-slate-500 dark:border-white/6 dark:text-slate-400">
                <span>
                  {p.order_count} order{p.order_count === 1 ? "" : "s"}
                  {p.status === 0 ? " · archived" : p.orderable ? " · open in portal" : " · not orderable"}
                </span>
                {p.campaign_name && p.campaign_state ? (
                  <Link href={`/preorders/${p.campaign_id}`} className="flex min-w-0 items-center gap-1.5 hover:text-slate-900 dark:hover:text-white" title={p.campaign_name}>
                    <span className="max-w-[9rem] truncate">{p.campaign_name}</span>
                    <StatusBadge state={p.campaign_state} />
                  </Link>
                ) : (
                  <span>No campaign window</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ProductModal
        key={editing === null ? "closed" : editing === "new" ? "new" : `${editing.id}-${editing.updated_at}`}
        product={editing}
        campaigns={campaigns}
        onClose={() => setEditing(null)}
        onSaved={(p, isNew) => {
          setEditing(null);
          toast.success(isNew ? "Product added" : "Product updated", p.name);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={!!removing}
        title={`Remove ${removing?.name ?? "product"}?`}
        description={
          removing && removing.order_count > 0
            ? `It has ${removing.order_count} order(s), so it will be archived — hidden from the portal but kept for order history.`
            : "This product has no orders and will be deleted permanently."
        }
        confirmLabel={removing && removing.order_count > 0 ? "Archive" : "Delete"}
        destructive
        loading={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={remove}
      />
    </div>
  );
}

function ProductModal({
  product,
  campaigns,
  onClose,
  onSaved,
}: {
  product: Product | "new" | null;
  campaigns: Campaign[];
  onClose: () => void;
  onSaved: (p: Product, isNew: boolean) => void;
}) {
  const { currency, depositPercent } = useStore();
  const existing = product && product !== "new" ? product : null;
  const [form, setForm] = useState({
    sku: existing?.sku ?? "",
    name: existing?.name ?? "",
    description: existing?.description ?? "",
    price: existing ? toMoneyInput(existing.price_cents, currency) : "",
    deposit: existing?.deposit_cents != null ? toMoneyInput(existing.deposit_cents, currency) : "",
    release_date: existing?.release_date ? existing.release_date.slice(0, 10) : "",
    max_quantity: existing?.max_quantity != null ? String(existing.max_quantity) : "",
    campaign_id: existing?.campaign_id != null ? String(existing.campaign_id) : "",
    status: existing ? existing.status === 1 : true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors(({ [k]: _omit, ...rest }) => rest);
  };
  const sym = currencySymbol(currency);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const body = {
        ...form,
        // Noon UTC keeps the calendar day stable in every timezone.
        release_date: form.release_date ? `${form.release_date}T12:00:00.000Z` : "",
      };
      const saved = await requestJson<Product>(existing ? `/api/products/${existing.id}` : "/api/products", {
        method: existing ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      onSaved(saved, !existing);
    } catch (err) {
      const fe = err instanceof FetchError ? (err as FetchError & { body?: { fieldErrors?: Record<string, string> } }).body?.fieldErrors : undefined;
      setErrors(fe ?? { form: err instanceof Error ? err.message : "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={product !== null} title={existing ? `Edit ${existing.name}` : "Add product"} onClose={onClose} busy={saving} size="lg">
      <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-6">
        <Field id="p_name" label="Name" required error={errors.name} className="sm:col-span-4">
          <input {...fieldProps("p_name", errors.name)} className="input" value={form.name} onChange={set("name")} maxLength={120} />
        </Field>
        <Field id="p_sku" label="SKU" required error={errors.sku} className="sm:col-span-2">
          <input {...fieldProps("p_sku", errors.sku)} className="input font-mono uppercase" value={form.sku} onChange={set("sku")} maxLength={40} spellCheck={false} />
        </Field>
        <Field id="p_desc" label="Description" optional error={errors.description} className="sm:col-span-6">
          <textarea {...fieldProps("p_desc", errors.description)} rows={2} className="input h-auto py-2.5" value={form.description} onChange={set("description")} maxLength={600} />
        </Field>
        <Field id="p_price" label={`Unit price (${sym})`} required error={errors.price} className="sm:col-span-2">
          <input {...fieldProps("p_price", errors.price)} inputMode="decimal" className="input" value={form.price} onChange={set("price")} placeholder="0.00" />
        </Field>
        <Field id="p_deposit" label={`Deposit (${sym})`} optional error={errors.deposit} hint={`Empty = ${depositPercent}% default`} className="sm:col-span-2">
          <input {...fieldProps("p_deposit", errors.deposit)} inputMode="decimal" className="input" value={form.deposit} onChange={set("deposit")} />
        </Field>
        <Field id="p_cap" label="Max units" optional error={errors.max_quantity} hint="Empty = unlimited" className="sm:col-span-2">
          <input {...fieldProps("p_cap", errors.max_quantity)} type="number" min={1} inputMode="numeric" className="input" value={form.max_quantity} onChange={set("max_quantity")} />
        </Field>
        <Field id="p_release" label="Release date" optional error={errors.release_date} className="sm:col-span-3">
          <input {...fieldProps("p_release", errors.release_date)} type="date" className="input" value={form.release_date} onChange={set("release_date")} />
        </Field>
        <Field id="p_campaign" label="Campaign window" optional error={errors.campaign_id} hint="Orders open only while it's live." className="sm:col-span-3">
          <select {...fieldProps("p_campaign", errors.campaign_id)} className="input" value={form.campaign_id} onChange={set("campaign_id")}>
            <option value="">No campaign (always open)</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.status ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100/70 px-4 py-3 sm:col-span-6 dark:bg-white/5">
          <div>
            <p className="label">Active</p>
            <p className="hint">Archived products are hidden from the storefront.</p>
          </div>
          <Switch checked={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} label="Product active" />
        </div>
        {errors.form && (
          <p role="alert" className="text-sm text-rose-600 sm:col-span-6 dark:text-rose-400">
            {errors.form}
          </p>
        )}
        <div className="flex justify-end gap-2 sm:col-span-6">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <Spinner className="h-3.5 w-3.5" />}
            {existing ? "Save changes" : "Add product"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
