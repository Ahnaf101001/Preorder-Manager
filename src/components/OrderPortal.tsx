"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AvailabilityBadge } from "@/components/commerce-ui";
import { Field, fieldProps } from "@/components/Field";
import { CheckIcon, CopyIcon, InboxIcon, TruckIcon } from "@/components/icons";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { FetchError, requestJson } from "@/lib/use-json";
import type { PublicProduct } from "@/types/commerce";

const MAX_QTY = 20;

interface Confirmation {
  reference: string;
  email: string;
  item_name: string;
  quantity: number;
  total_cents: number;
  deposit_cents: number;
  balance_cents: number;
  currency: string;
  estimated_ship_date: string | null;
}

const EMPTY = { customer_name: "", email: "", phone: "", shipping_address: "", customer_note: "", website: "" };
type FormKey = keyof typeof EMPTY;


export function OrderPortal({ products, initialProductId }: { products: PublicProduct[]; initialProductId: number | null }) {
  const { money, supportEmail } = useStore();
  const toast = useToast();
  const router = useRouter();

  const firstAvailable = products.find((p) => p.orderable)?.id ?? null;
  const [productId, setProductId] = useState<number | null>(
    initialProductId && products.some((p) => p.id === initialProductId && p.orderable) ? initialProductId : firstAvailable,
  );
  const [quantity, setQuantity] = useState(1);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Confirmation | null>(null);

  const product = products.find((p) => p.id === productId) ?? null;
  const maxQty = Math.max(1, Math.min(MAX_QTY, product?.remaining ?? MAX_QTY));
  const qty = Math.min(quantity, maxQty);

  const totals = useMemo(() => {
    if (!product) return null;
    const total = product.price_cents * qty;
    const deposit = product.deposit_cents * qty;
    return { total, deposit, balance: total - deposit };
  }, [product, qty]);

  const set = (key: FormKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors(({ [key]: _omit, ...rest }) => rest);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) {
      setErrors({ product_id: "Choose a product to preorder." });
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      const result = await requestJson<Confirmation>("/api/public/orders", {
        method: "POST",
        body: JSON.stringify({ ...form, product_id: product.id, quantity: qty }),
      });
      setDone(result);
      setForm(EMPTY);
      setQuantity(1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      router.refresh(); // remaining stock changed
    } catch (err) {
      const fe = err instanceof FetchError ? (err as FetchError & { body?: { fieldErrors?: Record<string, string> } }).body?.fieldErrors : undefined;
      if (fe) setErrors(fe);
      toast.error("Couldn't place your preorder", err instanceof Error ? err.message : "Please try again.");
      if (err instanceof FetchError && err.status === 409) router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  if (done) return <ConfirmationCard order={done} onAnother={() => setDone(null)} />;

  if (!products.length) {
    return (
      <div className="glass flex flex-col items-center px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
          <InboxIcon size={22} />
        </span>
        <p className="mt-4 font-semibold">No products are open for preorder right now</p>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">Check back soon — new drops are announced here first.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <div className="min-w-0 space-y-6">
        {/* Step 1 — product */}
        <section className="glass p-5 sm:p-6" aria-labelledby="step-product">
          <StepTitle n={1} id="step-product">
            Choose a product
          </StepTitle>
          <div role="radiogroup" aria-labelledby="step-product" className="mt-4 grid gap-3 sm:grid-cols-2">
            {products.map((p) => {
              const selected = p.id === productId;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!p.orderable}
                  onClick={() => {
                    setProductId(p.id);
                    setErrors(({ product_id: _omit, ...rest }) => rest);
                  }}
                  className={`relative flex min-w-0 flex-col rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400"
                      : "border-slate-200 bg-white/60 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <AvailabilityBadge product={p} />
                    {selected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
                        <CheckIcon size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <span className="mt-2.5 font-semibold">{p.name}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{p.description}</span>
                  <span className="mt-3 flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-semibold tabular-nums">{money(p.price_cents)}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {money(p.deposit_cents)} deposit
                      {p.release_date ? ` · ${p.availability === "coming_soon" ? "opens soon" : `ships ${formatDate(p.release_date)}`}` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {errors.product_id && (
            <p className="field-error mt-3" role="alert">
              {errors.product_id}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-5 dark:border-white/6">
            <div>
              <p className="label">Quantity</p>
              <p className="hint">Up to {maxQty} per order{product?.remaining != null ? ` · ${product.remaining} remaining` : ""}</p>
            </div>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-slate-950/60">
              <button type="button" className="btn btn-ghost btn-icon h-10 w-10 rounded-r-none" onClick={() => setQuantity(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Decrease quantity">
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={maxQty}
                value={qty}
                onChange={(e) => setQuantity(Math.max(1, Math.min(maxQty, Math.floor(Number(e.target.value) || 1))))}
                aria-label="Quantity"
                className="h-10 w-14 border-x border-slate-200 bg-transparent text-center text-sm font-medium tabular-nums outline-none dark:border-white/10 [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button type="button" className="btn btn-ghost btn-icon h-10 w-10 rounded-l-none" onClick={() => setQuantity(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">
                +
              </button>
            </div>
          </div>
          {errors.quantity && <p className="field-error mt-2">{errors.quantity}</p>}
        </section>

        {/* Step 2 — details */}
        <section className="glass p-5 sm:p-6" aria-labelledby="step-details">
          <StepTitle n={2} id="step-details">
            Your details
          </StepTitle>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="customer_name" label="Full name" required error={errors.customer_name} className="sm:col-span-2">
              <input {...fieldProps("customer_name", errors.customer_name)} className="input" autoComplete="name" value={form.customer_name} onChange={set("customer_name")} maxLength={80} />
            </Field>
            <Field id="email" label="Email" required error={errors.email} hint="Your confirmation and tracking code go here.">
              <input {...fieldProps("email", errors.email)} type="email" className="input" autoComplete="email" value={form.email} onChange={set("email")} maxLength={120} />
            </Field>
            <Field id="phone" label="Phone" optional error={errors.phone} hint="For delivery updates.">
              <input {...fieldProps("phone", errors.phone)} type="tel" className="input" autoComplete="tel" value={form.phone} onChange={set("phone")} maxLength={30} />
            </Field>
            <Field id="shipping_address" label="Shipping address" required error={errors.shipping_address} className="sm:col-span-2">
              <textarea
                {...fieldProps("shipping_address", errors.shipping_address)}
                className="input h-auto min-h-20 py-2.5"
                rows={3}
                autoComplete="street-address"
                value={form.shipping_address}
                onChange={set("shipping_address")}
                maxLength={300}
              />
            </Field>
            <Field id="customer_note" label="Order note" optional error={errors.customer_note} className="sm:col-span-2" hint={`${form.customer_note.length}/500`}>
              <textarea
                {...fieldProps("customer_note", errors.customer_note)}
                className="input h-auto min-h-16 py-2.5"
                rows={2}
                value={form.customer_note}
                onChange={set("customer_note")}
                maxLength={500}
                placeholder="Gift message, delivery instructions…"
              />
            </Field>
            {/* Honeypot — hidden from people, tempting to bots. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
            </div>
          </div>
        </section>
      </div>

      {/* Summary */}
      <aside className="glass p-5 sm:p-6 lg:sticky lg:top-20" aria-labelledby="summary">
        <h2 id="summary" className="text-sm font-semibold">
          Order summary
        </h2>
        {product && totals ? (
          <>
            <div className="mt-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{product.name}</p>
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{product.sku}</p>
              </div>
              <p className="shrink-0 text-sm tabular-nums text-slate-500 dark:text-slate-400">
                {qty} × {money(product.price_cents)}
              </p>
            </div>
            <dl className="mt-5 space-y-2.5 border-t border-slate-200/70 pt-4 text-sm dark:border-white/6">
              <Row label="Order total" value={money(totals.total)} />
              <Row label="Due now (deposit)" value={money(totals.deposit)} strong />
              <Row label="Balance on release" value={money(totals.balance)} />
            </dl>
            {totals.total > 0 && <PaymentSplit deposit={totals.deposit} total={totals.total} />}
            <div className="mt-5 flex items-start gap-3 rounded-xl bg-slate-100/80 p-3 text-sm dark:bg-white/5">
              <TruckIcon size={17} className="mt-0.5 shrink-0 text-slate-500" />
              <p className="text-slate-600 dark:text-slate-300">
                Estimated to ship{" "}
                <span className="font-medium text-slate-900 dark:text-white">
                  {product.release_date ? `on ${formatDate(product.release_date)}` : "shortly after confirmation"}
                </span>
              </p>
            </div>
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Pick a product to see pricing.</p>
        )}
        <button type="submit" disabled={submitting || !product} className="btn btn-brand mt-5 h-11 w-full text-[15px]">
          {submitting && <Spinner className="h-4 w-4" />}
          {submitting ? "Reserving…" : totals ? `Reserve now · ${money(totals.deposit)} deposit` : "Reserve now"}
        </button>
        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          No payment is taken online in this demo. We&apos;ll email payment instructions for the deposit.
          {supportEmail ? ` Questions? ${supportEmail}` : ""}
        </p>
      </aside>
    </form>
  );
}

function StepTitle({ n, id, children }: { n: number; id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2.5 font-semibold">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs text-white dark:bg-white dark:text-slate-900">{n}</span>
      {children}
    </h2>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-base font-semibold" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

/** Two-part bar: what the customer pays today vs. on release. Labelled in
 *  text, so the split never relies on colour alone. */
function PaymentSplit({ deposit, total }: { deposit: number; total: number }) {
  const depositPct = Math.round((deposit / total) * 100);
  const balancePct = 100 - depositPct;
  return (
    <figure className="mt-4" aria-label={`Payment split: ${depositPct}% deposit now, ${balancePct}% on release`}>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {depositPct > 0 && <div className="rounded-l-full bg-brand-500 transition-[width] duration-500 ease-out last:rounded-r-full" style={{ width: `${depositPct}%` }} />}
        {balancePct > 0 && <div className="rounded-r-full bg-slate-300 transition-[width] duration-500 ease-out first:rounded-l-full dark:bg-white/20" style={{ width: `${balancePct}%` }} />}
      </div>
      <figcaption className="mt-2 flex justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-500" />
          {depositPct}% today
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
          {balancePct}% on release
        </span>
      </figcaption>
    </figure>
  );
}

function ConfirmationCard({ order, onAnother }: { order: Confirmation; onAnother: () => void }) {
  const { money } = useStore();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(order.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the code is visible to copy manually */
    }
  };

  return (
    <div className="glass mx-auto max-w-xl animate-scale-in p-6 text-center sm:p-8" role="status">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
        <CheckIcon size={26} strokeWidth={2.5} />
      </span>
      <h2 className="mt-4 text-2xl font-semibold tracking-tight">Your preorder is reserved</h2>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
        We sent the details to <span className="font-medium text-slate-700 dark:text-slate-200">{order.email}</span>. Keep this code to track your order.
      </p>
      <div className="mx-auto mt-6 flex max-w-xs items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-white/70 py-2 pl-4 pr-2 dark:border-white/15 dark:bg-white/5">
        <span className="font-mono text-xl font-semibold tracking-wider">{order.reference}</span>
        <button type="button" onClick={copy} className="btn btn-ghost btn-icon h-9 w-9" aria-label="Copy confirmation code">
          {copied ? <CheckIcon size={16} className="text-emerald-600" /> : <CopyIcon size={16} />}
        </button>
      </div>
      <dl className="mt-6 space-y-2.5 rounded-xl bg-slate-100/70 p-4 text-left text-sm dark:bg-white/5">
        <Row label="Item" value={`${order.quantity} × ${order.item_name}`} />
        <Row label="Order total" value={money(order.total_cents, order.currency)} />
        <Row label="Deposit due" value={money(order.deposit_cents, order.currency)} strong />
        <Row label="Balance on release" value={money(order.balance_cents, order.currency)} />
        <Row label="Estimated ship date" value={order.estimated_ship_date ? formatDate(order.estimated_ship_date) : "To be confirmed"} />
      </dl>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        <Link href={`/track?ref=${encodeURIComponent(order.reference)}`} className="btn btn-primary h-10">
          Track this order
        </Link>
        <button type="button" onClick={onAnother} className="btn btn-secondary h-10">
          Place another preorder
        </button>
      </div>
    </div>
  );
}
