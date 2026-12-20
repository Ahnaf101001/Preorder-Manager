"use client";

import { useState } from "react";
import { OrderStatusBadge, PaymentBadge } from "@/components/commerce-ui";
import { Field, fieldProps } from "@/components/Field";
import { CheckIcon, SearchIcon, XIcon } from "@/components/icons";
import { useStore } from "@/components/StoreProvider";
import { Spinner } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { PROGRESS_STEPS, STATUS_DESCRIPTION, STATUS_LABEL } from "@/lib/order-status";
import { FetchError, requestJson } from "@/lib/use-json";
import type { PublicOrder } from "@/types/commerce";

export function TrackLookup({ initialReference }: { initialReference: string }) {
  const [reference, setReference] = useState(initialReference);
  const [contact, setContact] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<PublicOrder | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!reference.trim()) next.reference = "Enter your order reference.";
    if (!contact.trim()) next.contact = "Enter the email or phone you ordered with.";
    setErrors(next);
    setMessage(null);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      setOrder(await requestJson<PublicOrder>("/api/public/track", { method: "POST", body: JSON.stringify({ reference, contact }) }));
    } catch (err) {
      setOrder(null);
      const fe = err instanceof FetchError ? (err as FetchError & { body?: { fieldErrors?: Record<string, string> } }).body?.fieldErrors : undefined;
      if (fe) setErrors(fe);
      setMessage(err instanceof Error ? err.message : "Lookup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
      <form onSubmit={submit} noValidate className="glass space-y-4 p-5 sm:p-6" aria-label="Find your order">
        <Field id="reference" label="Order reference" error={errors.reference} hint="Looks like PO-7KX4M9">
          <input
            {...fieldProps("reference", errors.reference)}
            className="input font-mono uppercase"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            maxLength={20}
          />
        </Field>
        <Field id="contact" label="Email or phone" error={errors.contact} hint="The one you used when ordering.">
          <input {...fieldProps("contact", errors.contact)} className="input" value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="email" maxLength={120} />
        </Field>
        <button type="submit" disabled={loading} className="btn btn-primary h-10 w-full">
          {loading ? <Spinner className="h-4 w-4" /> : <SearchIcon size={16} />}
          Track order
        </button>
        {message && !Object.keys(errors).length && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {message}
          </p>
        )}
      </form>

      {order ? (
        <OrderTimeline order={order} />
      ) : (
        <div className="glass hidden flex-col items-center justify-center p-10 text-center text-sm text-slate-500 lg:flex dark:text-slate-400">
          <SearchIcon size={22} className="text-slate-400" />
          <p className="mt-3 max-w-xs">Enter your reference and contact details to see live status, payment and shipping updates.</p>
        </div>
      )}
    </div>
  );
}

function OrderTimeline({ order }: { order: PublicOrder }) {
  const { money } = useStore();
  const cancelled = order.status === "cancelled";
  const stepIndex = PROGRESS_STEPS.indexOf(order.status);

  return (
    <section className="glass animate-slide-up p-5 sm:p-6" aria-label={`Order ${order.reference}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-slate-500 dark:text-slate-400">{order.reference}</p>
          <h2 className="mt-0.5 text-xl font-semibold tracking-tight">
            Hi {order.customer_name}, your order is {STATUS_LABEL[order.status].toLowerCase()}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{STATUS_DESCRIPTION[order.status]}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {/* Progress */}
      {cancelled ? (
        <div className="mt-6 flex items-center gap-3 rounded-xl bg-slate-100 p-4 text-sm dark:bg-white/5">
          <XIcon size={18} className="text-slate-500" /> This preorder was cancelled. Contact us if you think this is a mistake.
        </div>
      ) : (
        <ol className="mt-7 grid grid-cols-4 gap-1" aria-label="Progress">
          {PROGRESS_STEPS.map((step, i) => {
            const done = i <= stepIndex;
            return (
              <li key={step} className="min-w-0" aria-current={i === stepIndex ? "step" : undefined}>
                <div className={`h-1.5 rounded-full ${done ? "bg-brand-500" : "bg-slate-200 dark:bg-white/10"}`} />
                <div className="mt-2 flex items-center gap-1.5">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      done ? "bg-brand-600 text-white" : "border border-slate-300 dark:border-white/20"
                    }`}
                  >
                    {done && <CheckIcon size={10} strokeWidth={3} />}
                  </span>
                  <span className={`truncate text-xs ${done ? "font-medium" : "text-slate-500 dark:text-slate-400"}`}>{STATUS_LABEL[step]}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <dl className="mt-7 grid gap-x-6 gap-y-3 rounded-xl bg-slate-100/70 p-4 text-sm sm:grid-cols-2 dark:bg-white/5">
        <Item label="Item" value={`${order.quantity} × ${order.item_name}`} />
        <Item label="Ordered" value={formatDate(order.created_at)} />
        <Item label="Order total" value={money(order.total_cents, order.currency)} />
        <Item label="Payment" value={<PaymentBadge status={order.payment_status} />} />
        <Item label="Deposit" value={money(order.deposit_cents, order.currency)} />
        <Item label="Balance on release" value={money(order.balance_cents, order.currency)} />
        <Item label="Estimated ship date" value={order.estimated_ship_date ? formatDate(order.estimated_ship_date) : "To be confirmed"} />
      </dl>

      <h3 className="mt-7 text-sm font-semibold">Updates</h3>
      <ol className="mt-3 space-y-4 border-l border-slate-200 pl-5 dark:border-white/10">
        {[...order.events].reverse().map((ev, i) => (
          <li key={`${ev.created_at}-${i}`} className="relative">
            <span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-slate-900 ${i === 0 ? "bg-brand-500" : "bg-slate-300 dark:bg-slate-600"}`} />
            <p className="text-sm">{ev.message}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(ev.created_at)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 sm:block">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="font-medium tabular-nums sm:mt-0.5">{value}</dd>
    </div>
  );
}
