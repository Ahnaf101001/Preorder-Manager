"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, OrderStatusBadge, PaymentBadge } from "@/components/commerce-ui";
import { Field, fieldProps } from "@/components/Field";
import { ChevronLeftIcon, MailIcon, PencilIcon, PhoneIcon, PinIcon, PrinterIcon, TrashIcon } from "@/components/icons";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/Toast";
import { ConfirmDialog, Modal, Spinner } from "@/components/ui";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { collectedFor, PAYMENT_LABEL, PROGRESS_STEPS, STATUS_DESCRIPTION, STATUS_LABEL, TRANSITIONS, TRANSITION_VERB } from "@/lib/order-status";
import { SITE_URL } from "@/lib/site";
import { FetchError, requestJson } from "@/lib/use-json";
import type { OrderDetail, OrderEvent, OrderStatus, PaymentStatus } from "@/types/commerce";
import { PAYMENT_STATUSES } from "@/types/commerce";

const EVENT_DOT: Record<OrderEvent["type"], string> = {
  created: "bg-brand-500",
  status: "bg-sky-500",
  payment: "bg-emerald-500",
  note: "bg-amber-500",
  updated: "bg-slate-400",
};

export function OrderDetailView({ initial }: { initial: OrderDetail }) {
  const { money, storeName, supportEmail } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [order, setOrder] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);

  const cur = order.currency;
  const collected = collectedFor(order.payment_status, order.total_cents, order.deposit_cents);
  const outstanding = order.payment_status === "refunded" ? 0 : Math.max(0, order.total_cents - collected);

  const patch = async (key: string, body: object, success: string) => {
    setBusy(key);
    try {
      const next = await requestJson<OrderDetail>(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify(body) });
      setOrder(next);
      toast.success(success);
      router.refresh();
      return true;
    } catch (err) {
      toast.error("Update failed", err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const transition = (to: OrderStatus) => patch(`status:${to}`, { status: to }, `Order ${STATUS_LABEL[to].toLowerCase()}`);

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy("note");
    try {
      setOrder(await requestJson<OrderDetail>(`/api/orders/${order.id}/notes`, { method: "POST", body: JSON.stringify({ message: note }) }));
      setNote("");
    } catch (err) {
      toast.error("Note not saved", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      await requestJson(`/api/orders/${order.id}`, { method: "DELETE" });
      toast.success(`${order.reference} deleted`);
      router.push("/orders");
      router.refresh();
    } catch (err) {
      toast.error("Couldn't delete", err instanceof Error ? err.message : undefined);
      setBusy(null);
      setConfirm(null);
    }
  };

  const stepIndex = PROGRESS_STEPS.indexOf(order.status);

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div>
          <Link href="/orders" className="inline-flex items-center gap-1 text-sm text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
            <ChevronLeftIcon size={15} /> Back to orders
          </Link>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-mono text-2xl font-semibold tracking-tight sm:text-3xl">{order.reference}</h1>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Placed {formatDateTime(order.created_at)} via {order.source === "portal" ? "customer portal" : "staff"} · updated {formatRelative(order.updated_at)}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => window.print()} className="btn btn-secondary">
                <PrinterIcon size={15} /> Receipt
              </button>
              <button type="button" onClick={() => setConfirm("delete")} className="btn btn-secondary text-rose-600 dark:text-rose-400" aria-label="Delete order">
                <TrashIcon size={15} />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            {/* Workflow */}
            <Card title="Fulfilment">
              <div className="p-5">
                {order.status === "cancelled" ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">{STATUS_DESCRIPTION.cancelled} Reopening returns it to pending if stock allows.</p>
                ) : (
                  <ol className="grid grid-cols-4 gap-1" aria-label="Progress">
                    {PROGRESS_STEPS.map((s, i) => (
                      <li key={s} aria-current={i === stepIndex ? "step" : undefined} className="min-w-0">
                        <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-brand-500" : "bg-slate-200 dark:bg-white/10"}`} />
                        <p className={`mt-1.5 truncate text-xs ${i <= stepIndex ? "font-medium" : "text-slate-500 dark:text-slate-400"}`}>{STATUS_LABEL[s]}</p>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  {TRANSITIONS[order.status].length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">This order is complete — no further steps.</p>}
                  {TRANSITIONS[order.status].map((to) => {
                    const forward = to !== "cancelled" && PROGRESS_STEPS.indexOf(to) > stepIndex;
                    return (
                      <button
                        key={to}
                        type="button"
                        disabled={!!busy}
                        onClick={() => (to === "cancelled" ? setConfirm("cancel") : transition(to))}
                        className={`btn ${to === "cancelled" ? "btn-ghost text-rose-600 dark:text-rose-400" : forward ? "btn-primary" : "btn-secondary"}`}
                      >
                        {busy === `status:${to}` && <Spinner className="h-3.5 w-3.5" />}
                        {order.status === "cancelled" && to === "pending" ? "Reopen order" : (TRANSITION_VERB[to] ?? STATUS_LABEL[to])}
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>

            {/* Item */}
            <Card title="Item">
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{order.item_name}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {order.sku ? <span className="font-mono">{order.sku}</span> : "Custom item"} · {order.quantity} × {money(order.unit_price_cents, cur)}
                    {order.product_id && (
                      <>
                        {" · "}
                        <Link href="/products" className="underline-offset-2 hover:underline">
                          catalog
                        </Link>
                      </>
                    )}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Estimated ship date: <span className="font-medium text-slate-700 dark:text-slate-200">{order.estimated_ship_date ? formatDate(order.estimated_ship_date) : "To be confirmed"}</span>
                  </p>
                </div>
                <dl className="w-full space-y-1.5 text-sm sm:w-56">
                  <Row label="Total" value={money(order.total_cents, cur)} strong />
                  <Row label="Deposit" value={money(order.deposit_cents, cur)} />
                  <Row label="Balance on release" value={money(order.balance_cents, cur)} />
                </dl>
              </div>
            </Card>

            {/* Timeline */}
            <Card title="Timeline & notes">
              <div className="p-5">
                <form onSubmit={addNote} className="flex flex-col gap-2 sm:flex-row">
                  <label htmlFor="note" className="sr-only">
                    Add an internal note
                  </label>
                  <input id="note" className="input" placeholder="Add an internal note…" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
                  <button type="submit" className="btn btn-secondary h-10 shrink-0" disabled={!note.trim() || busy === "note"}>
                    {busy === "note" && <Spinner className="h-3.5 w-3.5" />}
                    Add note
                  </button>
                </form>
                <ol className="mt-6 space-y-5 border-l border-slate-200 pl-5 dark:border-white/10">
                  {[...order.events].reverse().map((ev) => (
                    <li key={ev.id} className="relative">
                      <span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-slate-900 ${EVENT_DOT[ev.type]}`} />
                      <p className={`text-sm ${ev.type === "note" ? "rounded-lg bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-500/10 dark:text-amber-100" : ""}`}>{ev.message}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="capitalize">{ev.type}</span> · <span title={formatDateTime(ev.created_at)}>{formatRelative(ev.created_at)}</span>
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </Card>
          </div>

          <div className="min-w-0 space-y-6">
            {/* Payment */}
            <Card title="Payment" action={<PaymentBadge status={order.payment_status} />}>
              <div className="space-y-4 p-5">
                <dl className="space-y-1.5 text-sm">
                  <Row label="Collected" value={money(collected, cur)} strong />
                  <Row label="Outstanding" value={money(outstanding, cur)} />
                </dl>
                <div className="space-y-1.5">
                  <label htmlFor="payment" className="label">
                    Payment status
                  </label>
                  <select
                    id="payment"
                    className="input"
                    value={order.payment_status}
                    disabled={!!busy}
                    onChange={(e) => patch("payment", { payment_status: e.target.value }, `Payment: ${PAYMENT_LABEL[e.target.value as PaymentStatus]}`)}
                  >
                    {PAYMENT_STATUSES.map((p) => (
                      <option key={p} value={p}>
                        {PAYMENT_LABEL[p]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>

            {/* Customer */}
            <Card
              title="Customer"
              action={
                <button type="button" onClick={() => setEditing(true)} className="btn btn-ghost btn-icon" aria-label="Edit customer details">
                  <PencilIcon size={15} />
                </button>
              }
            >
              <div className="space-y-3 p-5 text-sm">
                <p className="font-medium">{order.customer_name}</p>
                <a href={`mailto:${order.email}`} className="flex items-center gap-2 break-all text-slate-600 hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-400">
                  <MailIcon size={15} className="shrink-0 text-slate-400" /> {order.email}
                </a>
                {order.phone && (
                  <a href={`tel:${order.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 text-slate-600 hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-400">
                    <PhoneIcon size={15} className="shrink-0 text-slate-400" /> {order.phone}
                  </a>
                )}
                {order.shipping_address && (
                  <p className="flex items-start gap-2 whitespace-pre-line text-slate-600 dark:text-slate-300">
                    <PinIcon size={15} className="mt-0.5 shrink-0 text-slate-400" /> {order.shipping_address}
                  </p>
                )}
                {order.customer_note && (
                  <div className="rounded-lg bg-slate-100/80 p-3 text-slate-600 dark:bg-white/5 dark:text-slate-300">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Customer note</p>
                    <p className="mt-1 whitespace-pre-line">{order.customer_note}</p>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Printable receipt */}
      <Receipt order={order} storeName={storeName} supportEmail={supportEmail} collected={collected} outstanding={outstanding} />

      <ContactModal
        key={editing ? `edit-${order.updated_at}` : "closed"}
        open={editing}
        order={order}
        onClose={() => setEditing(false)}
        onSaved={(next) => {
          setOrder(next);
          setEditing(false);
          toast.success("Customer details updated");
        }}
      />

      <ConfirmDialog
        open={confirm === "cancel"}
        title={`Cancel ${order.reference}?`}
        description="Reserved units are released back to stock. You can reopen the order later if capacity allows."
        confirmLabel="Cancel order"
        destructive
        loading={busy === "status:cancelled"}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await transition("cancelled");
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title={`Delete ${order.reference}?`}
        description="This permanently removes the order and its timeline. Prefer cancelling if you want to keep a record."
        confirmLabel="Delete permanently"
        destructive
        loading={busy === "delete"}
        onCancel={() => setConfirm(null)}
        onConfirm={remove}
      />
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={`tabular-nums ${strong ? "font-semibold" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

function ContactModal({
  open,
  order,
  onClose,
  onSaved,
}: {
  open: boolean;
  order: OrderDetail;
  onClose: () => void;
  onSaved: (o: OrderDetail) => void;
}) {
  const [form, setForm] = useState({
    customer_name: order.customer_name,
    email: order.email,
    phone: order.phone,
    shipping_address: order.shipping_address,
    customer_note: order.customer_note,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      onSaved(await requestJson<OrderDetail>(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ contact: form }) }));
    } catch (err) {
      const fe = err instanceof FetchError ? (err as FetchError & { body?: { fieldErrors?: Record<string, string> } }).body?.fieldErrors : undefined;
      setErrors(fe ?? { customer_name: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Edit customer details" onClose={onClose} busy={saving}>
      <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field id="c_name" label="Full name" required error={errors.customer_name} className="sm:col-span-2">
          <input {...fieldProps("c_name", errors.customer_name)} className="input" value={form.customer_name} onChange={set("customer_name")} maxLength={80} />
        </Field>
        <Field id="c_email" label="Email" required error={errors.email}>
          <input {...fieldProps("c_email", errors.email)} type="email" className="input" value={form.email} onChange={set("email")} maxLength={120} />
        </Field>
        <Field id="c_phone" label="Phone" optional error={errors.phone}>
          <input {...fieldProps("c_phone", errors.phone)} type="tel" className="input" value={form.phone} onChange={set("phone")} maxLength={30} />
        </Field>
        <Field id="c_address" label="Shipping address" optional error={errors.shipping_address} className="sm:col-span-2">
          <textarea {...fieldProps("c_address", errors.shipping_address)} rows={3} className="input h-auto py-2.5" value={form.shipping_address} onChange={set("shipping_address")} maxLength={300} />
        </Field>
        <Field id="c_note" label="Customer note" optional error={errors.customer_note} className="sm:col-span-2">
          <textarea {...fieldProps("c_note", errors.customer_note)} rows={2} className="input h-auto py-2.5" value={form.customer_note} onChange={set("customer_note")} maxLength={500} />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <Spinner className="h-3.5 w-3.5" />}
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Receipt({
  order,
  storeName,
  supportEmail,
  collected,
  outstanding,
}: {
  order: OrderDetail;
  storeName: string;
  supportEmail: string;
  collected: number;
  outstanding: number;
}) {
  const { money } = useStore();
  const cur = order.currency;
  return (
    <article className="hidden text-sm text-slate-900 print:block" aria-label="Receipt">
      <header className="flex items-start justify-between border-b border-slate-300 pb-4">
        <div>
          <p className="text-xl font-semibold">{storeName}</p>
          {supportEmail && <p className="text-slate-600">{supportEmail}</p>}
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Preorder receipt</p>
          <p className="font-mono">{order.reference}</p>
          <p className="text-slate-600">{formatDate(order.created_at)}</p>
        </div>
      </header>
      <section className="mt-6 grid grid-cols-2 gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Bill to</p>
          <p className="mt-1 font-medium">{order.customer_name}</p>
          <p>{order.email}</p>
          {order.phone && <p>{order.phone}</p>}
          {order.shipping_address && <p className="whitespace-pre-line">{order.shipping_address}</p>}
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Status</p>
          <p className="mt-1">{STATUS_LABEL[order.status]}</p>
          <p>{PAYMENT_LABEL[order.payment_status]}</p>
          <p>Ships: {order.estimated_ship_date ? formatDate(order.estimated_ship_date) : "TBC"}</p>
        </div>
      </section>
      <table className="mt-8 w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-300 text-left text-xs uppercase tracking-wider text-slate-500">
            <th className="py-2">Item</th>
            <th className="py-2 text-right">Qty</th>
            <th className="py-2 text-right">Unit</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-slate-200">
            <td className="py-2">
              {order.item_name}
              {order.sku && <span className="ml-2 font-mono text-xs text-slate-500">{order.sku}</span>}
            </td>
            <td className="py-2 text-right">{order.quantity}</td>
            <td className="py-2 text-right">{money(order.unit_price_cents, cur)}</td>
            <td className="py-2 text-right">{money(order.total_cents, cur)}</td>
          </tr>
        </tbody>
      </table>
      <dl className="ml-auto mt-4 w-64 space-y-1">
        <div className="flex justify-between">
          <dt>Total</dt>
          <dd className="font-semibold">{money(order.total_cents, cur)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Deposit</dt>
          <dd>{money(order.deposit_cents, cur)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Paid to date</dt>
          <dd>{money(collected, cur)}</dd>
        </div>
        <div className="flex justify-between border-t border-slate-300 pt-1 font-semibold">
          <dt>Amount due</dt>
          <dd>{money(outstanding, cur)}</dd>
        </div>
      </dl>
      <p className="mt-10 text-xs text-slate-500">Thank you for your preorder. Track it any time at {SITE_URL}/track with reference {order.reference}.</p>
    </article>
  );
}
