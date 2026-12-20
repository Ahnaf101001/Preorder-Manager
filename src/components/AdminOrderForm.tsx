"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/commerce-ui";
import { Field, fieldProps } from "@/components/Field";
import { ChevronLeftIcon } from "@/components/icons";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { currencySymbol, parseMoney } from "@/lib/money";
import { PAYMENT_LABEL } from "@/lib/order-status";
import { FetchError, requestJson } from "@/lib/use-json";
import type { Order, PaymentStatus, Product } from "@/types/commerce";
import { PAYMENT_STATUSES } from "@/types/commerce";

const EMPTY = {
  customer_name: "",
  email: "",
  phone: "",
  shipping_address: "",
  customer_note: "",
  item_name: "",
  unit_price: "",
  deposit: "",
};
type Key = keyof typeof EMPTY;

export function AdminOrderForm({ products }: { products: Product[] }) {
  const { money, currency, depositPercent } = useStore();
  const router = useRouter();
  const toast = useToast();

  const [productId, setProductId] = useState<string>(products.find((p) => p.orderable)?.id.toString() ?? products[0]?.id.toString() ?? "custom");
  const [quantity, setQuantity] = useState("1");
  const [payment, setPayment] = useState<PaymentStatus>("unpaid");
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const isCustom = productId === "custom";
  const product = isCustom ? null : (products.find((p) => String(p.id) === productId) ?? null);
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));

  // Live pricing preview (the server recomputes authoritatively).
  const unit = product ? product.price_cents : parseMoney(form.unit_price, currency);
  const depositUnit = product
    ? product.effective_deposit_cents
    : form.deposit.trim()
      ? parseMoney(form.deposit, currency)
      : unit !== null
        ? Math.round((unit * depositPercent) / 100)
        : null;
  const total = unit !== null ? unit * qty : null;
  const deposit = depositUnit !== null ? depositUnit * qty : null;
  const overCap = product && product.remaining !== null && qty > product.remaining;

  const set = (key: Key) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors(({ [key]: _omit, ...rest }) => rest);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const order = await requestJson<Order>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          product_id: isCustom ? "custom" : Number(productId),
          quantity: qty,
          payment_status: payment,
        }),
      });
      toast.success("Preorder created", `${order.reference} for ${order.customer_name}`);
      router.push(`/orders/${order.id}`);
      router.refresh();
    } catch (err) {
      const fe = err instanceof FetchError ? (err as FetchError & { body?: { fieldErrors?: Record<string, string> } }).body?.fieldErrors : undefined;
      if (fe) setErrors(fe);
      toast.error("Couldn't create the preorder", err instanceof Error ? err.message : undefined);
      setSaving(false);
    }
  };

  const sym = currencySymbol(currency);

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div>
        <Link href="/orders" className="inline-flex items-center gap-1 text-sm text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
          <ChevronLeftIcon size={15} /> Back to orders
        </Link>
        <div className="mt-2">
          <PageHeader title="New preorder" description="Record a phone, email or in-store reservation. Pricing comes from the catalog unless you add a custom item." />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <section className="glass space-y-4 p-5 sm:p-6" aria-labelledby="item-h">
            <h2 id="item-h" className="font-semibold">
              Item
            </h2>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
              <Field id="product_id" label="Product" required error={errors.product_id}>
                <select {...fieldProps("product_id", errors.product_id)} className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {money(p.price_cents)}
                      {p.remaining === 0 ? " (sold out)" : p.remaining !== null ? ` (${p.remaining} left)` : ""}
                    </option>
                  ))}
                  <option value="custom">Custom item (not in catalog)…</option>
                </select>
              </Field>
              <Field id="quantity" label="Quantity" required error={errors.quantity ?? (overCap ? `Only ${product!.remaining} left.` : undefined)}>
                <input {...fieldProps("quantity", errors.quantity)} type="number" min={1} max={999} inputMode="numeric" className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </Field>
            </div>

            {product && (
              <p className="rounded-xl bg-slate-100/70 px-3 py-2 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
                <span className="font-mono">{product.sku}</span> · {money(product.effective_deposit_cents)} deposit per unit
                {product.release_date ? ` · ships ${formatDate(product.release_date)}` : ""}
                {product.campaign_name ? ` · ${product.campaign_name} (${product.campaign_state})` : ""}
              </p>
            )}

            {isCustom && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field id="item_name" label="Item name" required error={errors.item_name} className="sm:col-span-3">
                  <input {...fieldProps("item_name", errors.item_name)} className="input" value={form.item_name} onChange={set("item_name")} maxLength={120} placeholder="e.g. Engraved limited edition" />
                </Field>
                <Field id="unit_price" label={`Unit price (${sym})`} required error={errors.unit_price}>
                  <input {...fieldProps("unit_price", errors.unit_price)} inputMode="decimal" className="input" value={form.unit_price} onChange={set("unit_price")} placeholder="0.00" />
                </Field>
                <Field id="deposit" label={`Deposit / unit (${sym})`} optional error={errors.deposit} hint={`Defaults to ${depositPercent}%`} className="sm:col-span-2">
                  <input {...fieldProps("deposit", errors.deposit)} inputMode="decimal" className="input" value={form.deposit} onChange={set("deposit")} placeholder="Store default" />
                </Field>
              </div>
            )}
          </section>

          <section className="glass p-5 sm:p-6" aria-labelledby="cust-h">
            <h2 id="cust-h" className="font-semibold">
              Customer
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="customer_name" label="Full name" required error={errors.customer_name} className="sm:col-span-2">
                <input {...fieldProps("customer_name", errors.customer_name)} className="input" value={form.customer_name} onChange={set("customer_name")} maxLength={80} autoComplete="off" />
              </Field>
              <Field id="email" label="Email" required error={errors.email}>
                <input {...fieldProps("email", errors.email)} type="email" className="input" value={form.email} onChange={set("email")} maxLength={120} autoComplete="off" />
              </Field>
              <Field id="phone" label="Phone" optional error={errors.phone}>
                <input {...fieldProps("phone", errors.phone)} type="tel" className="input" value={form.phone} onChange={set("phone")} maxLength={30} autoComplete="off" />
              </Field>
              <Field id="shipping_address" label="Shipping address" optional error={errors.shipping_address} className="sm:col-span-2">
                <textarea {...fieldProps("shipping_address", errors.shipping_address)} rows={2} className="input h-auto py-2.5" value={form.shipping_address} onChange={set("shipping_address")} maxLength={300} />
              </Field>
              <Field id="customer_note" label="Customer note" optional error={errors.customer_note} className="sm:col-span-2">
                <textarea {...fieldProps("customer_note", errors.customer_note)} rows={2} className="input h-auto py-2.5" value={form.customer_note} onChange={set("customer_note")} maxLength={500} />
              </Field>
            </div>
          </section>
        </div>

        <aside className="glass space-y-5 p-5 sm:p-6 lg:sticky lg:top-20">
          <h2 className="text-sm font-semibold">Summary</h2>
          <dl className="space-y-2.5 text-sm">
            <SummaryRow label="Unit price" value={unit !== null ? money(unit) : "—"} />
            <SummaryRow label="Quantity" value={String(qty || "—")} />
            <SummaryRow label="Total" value={total !== null ? money(total) : "—"} strong />
            <SummaryRow label="Deposit" value={deposit !== null ? money(deposit) : "—"} />
            <SummaryRow label="Balance due" value={total !== null && deposit !== null ? money(Math.max(0, total - deposit)) : "—"} />
          </dl>
          <Field id="payment_status" label="Payment received" error={errors.payment_status}>
            <select {...fieldProps("payment_status", errors.payment_status)} className="input" value={payment} onChange={(e) => setPayment(e.target.value as PaymentStatus)}>
              {PAYMENT_STATUSES.filter((p) => p !== "refunded").map((p) => (
                <option key={p} value={p}>
                  {PAYMENT_LABEL[p]}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex flex-col gap-2">
            <button type="submit" disabled={saving} className="btn btn-primary h-10 w-full">
              {saving && <Spinner className="h-4 w-4" />}
              Create preorder
            </button>
            <Link href="/orders" className="btn btn-ghost h-10 w-full">
              Cancel
            </Link>
          </div>
        </aside>
      </div>
    </form>
  );
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-base font-semibold" : "font-medium"}`}>{value}</dd>
    </div>
  );
}
