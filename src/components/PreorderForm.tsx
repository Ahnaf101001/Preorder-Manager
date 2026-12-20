"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertIcon, BoxesIcon, CalendarIcon, ChevronLeftIcon, ClockIcon, TrashIcon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { ConfirmDialog, Spinner, StatusBadge, Switch } from "@/components/ui";
import { formatDateTime, formatRelative, formatWindow, getScheduleState, parseDbDate } from "@/lib/format";
import { FetchError, requestJson } from "@/lib/use-json";
import { NAME_MAX, PREORDER_WHEN_OPTIONS, PRODUCTS_MAX, validatePreorderInput, type FieldErrors } from "@/lib/validation";
import type { Preorder, PreorderInput, PreorderWhen } from "@/types";

/** yyyy-MM-ddTHH:mm in the browser's local zone, for <input type="datetime-local"> */
function toLocalInput(value: string | null | undefined): string {
  const d = parseDbDate(value);
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultStart(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return toLocalInput(d.toISOString());
}

interface FormState {
  name: string;
  products: string;
  preorder_when: PreorderWhen;
  starts_at: string;
  ends_at: string;
  status: boolean;
}

type Field = keyof FormState;

export function PreorderForm({ initial }: { initial?: Preorder }) {
  const router = useRouter();
  const toast = useToast();
  const isEdit = Boolean(initial);

  const [form, setForm] = useState<FormState>(() => ({
    name: initial?.name ?? "",
    products: String(initial?.products ?? 1),
    preorder_when: initial?.preorder_when ?? "regardless-of-stock",
    starts_at: initial ? toLocalInput(initial.starts_at) : defaultStart(),
    ends_at: toLocalInput(initial?.ends_at),
    status: initial ? initial.status === 1 : true,
  }));
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const payload = useMemo(
    () => ({
      name: form.name,
      products: form.products,
      preorder_when: form.preorder_when,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : "",
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      status: form.status,
    }),
    [form],
  );

  // Real-time validation using the exact same rules as the API.
  const validation = useMemo(() => validatePreorderInput(payload), [payload]);
  const clientErrors: FieldErrors = validation.ok ? {} : validation.errors;
  const errorFor = (f: keyof PreorderInput) => (touched[f] ? clientErrors[f] ?? serverErrors[f] : serverErrors[f]);

  const set = <K extends Field>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setTouched((t) => ({ ...t, [key]: true }));
    setServerErrors((e) => ({ ...e, [key]: undefined }));
  };
  const blur = (key: Field) => setTouched((t) => ({ ...t, [key]: true }));

  const dirty =
    !initial ||
    form.name !== initial.name ||
    form.products !== String(initial.products) ||
    form.preorder_when !== initial.preorder_when ||
    form.starts_at !== toLocalInput(initial.starts_at) ||
    form.ends_at !== toLocalInput(initial.ends_at) ||
    form.status !== (initial.status === 1);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, products: true, preorder_when: true, starts_at: true, ends_at: true, status: true });
    if (!validation.ok) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    setSubmitting(true);
    try {
      const saved = await requestJson<Preorder>(isEdit ? `/api/preorders/${initial!.id}` : "/api/preorders", {
        method: isEdit ? "PUT" : "POST",
        body: JSON.stringify(validation.data),
      });
      toast.success(isEdit ? "Changes saved" : "Preorder created", saved.name);
      router.push("/preorders");
      router.refresh();
    } catch (err) {
      const body = (err as FetchError & { body?: { fieldErrors?: FieldErrors } }).body;
      if (body?.fieldErrors) setServerErrors(body.fieldErrors);
      toast.error(isEdit ? "Couldn't save changes" : "Couldn't create preorder", err instanceof Error ? err.message : undefined);
      setSubmitting(false);
    }
  };

  const remove = async () => {
    if (!initial) return;
    setDeleting(true);
    try {
      await requestJson(`/api/preorders/${initial.id}`, { method: "DELETE" });
      toast.success("Preorder deleted", initial.name);
      router.push("/preorders");
      router.refresh();
    } catch (err) {
      toast.error("Couldn't delete preorder", err instanceof Error ? err.message : undefined);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  /* ------------------------------------------------------- Live summary */
  const start = form.starts_at ? new Date(form.starts_at) : null;
  const end = form.ends_at ? new Date(form.ends_at) : null;
  const previewState = getScheduleState({
    status: form.status ? 1 : 0,
    starts_at: start && !Number.isNaN(start.getTime()) ? start.toISOString() : "",
    ends_at: end && !Number.isNaN(end.getTime()) ? end.toISOString() : null,
  });
  const productsNum = Number(form.products);

  return (
    <form onSubmit={submit} noValidate className="animate-fade-in">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/preorders"
            className="inline-flex items-center gap-1 text-sm text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ChevronLeftIcon size={15} /> Back to campaigns
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {isEdit ? "Edit preorder" : "Create preorder"}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isEdit ? (
              <>
                <span className="font-mono">#{initial!.id}</span> · last updated {formatRelative(initial!.updated_at)}
              </>
            ) : (
              "Set up a campaign window and choose when customers can place preorders."
            )}
          </p>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <Link href="/preorders" className="btn btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary" disabled={submitting || !dirty}>
            {submitting && <Spinner className="h-3.5 w-3.5" />}
            {isEdit ? "Save changes" : "Create preorder"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main fields */}
        <div className="space-y-6">
          <section className="glass p-5 sm:p-6">
            <h2 className="text-base font-semibold">Details</h2>
            <p className="hint mt-0.5">How this campaign appears in your dashboard.</p>

            <div className="mt-5 space-y-5">
              <FieldRow id="name" label="Campaign name" required error={errorFor("name")} hint="A label to recognise this preorder by." counter={`${form.name.length}/${NAME_MAX}`}>
                <input
                  id="name"
                  className="input"
                  value={form.name}
                  maxLength={NAME_MAX + 20}
                  onChange={(e) => set("name", e.target.value)}
                  onBlur={() => blur("name")}
                  placeholder="e.g. Aurora Headphones — Launch Batch"
                  aria-invalid={Boolean(errorFor("name"))}
                  aria-describedby="name-msg"
                  autoFocus={!isEdit}
                />
              </FieldRow>

              <FieldRow id="products" label="Products" error={errorFor("products")} hint="Number of products covered by this preorder.">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon h-10 w-10"
                    onClick={() => set("products", String(Math.max(1, (Number.parseInt(form.products, 10) || 1) - 1)))}
                    aria-label="Decrease products"
                  >
                    −
                  </button>
                  <input
                    id="products"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={PRODUCTS_MAX}
                    step={1}
                    className="input w-28 text-center tabular-nums"
                    value={form.products}
                    onChange={(e) => set("products", e.target.value)}
                    onBlur={() => blur("products")}
                    aria-invalid={Boolean(errorFor("products"))}
                    aria-describedby="products-msg"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon h-10 w-10"
                    onClick={() => set("products", String(Math.min(PRODUCTS_MAX, (Number.parseInt(form.products, 10) || 0) + 1)))}
                    aria-label="Increase products"
                  >
                    +
                  </button>
                </div>
              </FieldRow>
            </div>
          </section>

          <section className="glass p-5 sm:p-6">
            <h2 className="text-base font-semibold">Availability</h2>
            <p className="hint mt-0.5">When customers are allowed to preorder.</p>

            <fieldset className="mt-5">
              <legend className="sr-only">Preorder condition</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {PREORDER_WHEN_OPTIONS.map((opt) => {
                  const checked = form.preorder_when === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`relative flex cursor-pointer flex-col rounded-xl border p-4 transition-all ${
                        checked
                          ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10 dark:border-brand-400 dark:bg-brand-500/10"
                          : "border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20"
                      }`}
                    >
                      <input
                        type="radio"
                        name="preorder_when"
                        value={opt.value}
                        checked={checked}
                        onChange={() => set("preorder_when", opt.value)}
                        className="sr-only"
                      />
                      <span className="flex items-center justify-between text-sm font-medium">
                        {opt.label}
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                            checked ? "border-brand-600 bg-brand-600" : "border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                      </span>
                      <span className="hint mt-1">{opt.hint}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <FieldRow id="starts_at" label="Starts at" required error={errorFor("starts_at")} hint="When the preorder window opens.">
                <input
                  id="starts_at"
                  type="datetime-local"
                  className="input"
                  value={form.starts_at}
                  onChange={(e) => set("starts_at", e.target.value)}
                  onBlur={() => blur("starts_at")}
                  aria-invalid={Boolean(errorFor("starts_at"))}
                  aria-describedby="starts_at-msg"
                />
              </FieldRow>
              <FieldRow id="ends_at" label="Ends at" error={errorFor("ends_at")} hint="Optional — leave empty for an open-ended window.">
                <div className="flex gap-2">
                  <input
                    id="ends_at"
                    type="datetime-local"
                    className="input"
                    value={form.ends_at}
                    min={form.starts_at || undefined}
                    onChange={(e) => set("ends_at", e.target.value)}
                    onBlur={() => blur("ends_at")}
                    aria-invalid={Boolean(errorFor("ends_at"))}
                    aria-describedby="ends_at-msg"
                  />
                  {form.ends_at && (
                    <button type="button" className="btn btn-ghost h-10" onClick={() => set("ends_at", "")}>
                      Clear
                    </button>
                  )}
                </div>
              </FieldRow>
            </div>
          </section>

          <section className="glass flex items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <h2 className="text-base font-semibold">Status</h2>
              <p className="hint mt-0.5">Active preorders are visible to customers during their window.</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{form.status ? "Active" : "Inactive"}</span>
              <Switch checked={form.status} onChange={(v) => set("status", v)} label="Preorder active" />
            </div>
          </section>

          {isEdit && (
            <section className="rounded-2xl border border-rose-200/80 bg-rose-50/50 p-5 sm:p-6 dark:border-rose-500/20 dark:bg-rose-500/4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-rose-700 dark:text-rose-300">Danger zone</h2>
                  <p className="mt-0.5 text-xs text-rose-700/80 dark:text-rose-300/70">Deleting a preorder is permanent.</p>
                </div>
                <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
                  <TrashIcon size={15} /> Delete preorder
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Summary sidebar */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <section className="glass p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Summary</h2>
              <StatusBadge state={previewState} />
            </div>
            <p className="mt-3 line-clamp-2 min-h-[1.5rem] text-lg font-semibold tracking-tight">
              {form.name.trim() || <span className="text-slate-400">Untitled preorder</span>}
            </p>

            <dl className="mt-4 space-y-3 text-sm">
              <SummaryRow icon={<BoxesIcon size={15} />} label="Products">
                {Number.isInteger(productsNum) && productsNum > 0 ? productsNum.toLocaleString("en-US") : "—"}
              </SummaryRow>
              <SummaryRow icon={<CalendarIcon size={15} />} label="Opens">
                {start && !Number.isNaN(start.getTime()) ? formatDateTime(start.toISOString()) : "—"}
              </SummaryRow>
              <SummaryRow icon={<CalendarIcon size={15} />} label="Closes">
                {end && !Number.isNaN(end.getTime()) ? formatDateTime(end.toISOString()) : "No end date"}
              </SummaryRow>
              <SummaryRow icon={<ClockIcon size={15} />} label="Window">
                {formatWindow(start, end)}
              </SummaryRow>
            </dl>

            <div className="mt-5 rounded-xl bg-slate-900/3 p-3 text-xs text-slate-600 dark:bg-white/4 dark:text-slate-400">
              {previewState === "live" && "This campaign will be live immediately after saving."}
              {previewState === "scheduled" && `Goes live ${formatRelative(start?.toISOString())}.`}
              {previewState === "ended" && "The end date is in the past — customers won't see this preorder."}
              {previewState === "inactive" && "Inactive — hidden from customers until you turn it on."}
            </div>

            {!validation.ok && Object.keys(touched).length > 0 && (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <AlertIcon size={13} /> {Object.keys(clientErrors).length} field
                {Object.keys(clientErrors).length === 1 ? "" : "s"} need attention
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* Mobile sticky actions */}
      <div className="sticky bottom-0 -mx-4 mt-6 flex gap-2 border-t border-slate-200/70 bg-white/80 p-4 backdrop-blur-xl sm:hidden dark:border-white/10 dark:bg-slate-950/80">
        <Link href="/preorders" className="btn btn-secondary flex-1">
          Cancel
        </Link>
        <button type="submit" className="btn btn-primary flex-1" disabled={submitting || !dirty}>
          {submitting && <Spinner className="h-3.5 w-3.5" />}
          {isEdit ? "Save" : "Create"}
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete preorder?"
        description={`“${initial?.name ?? ""}” will be permanently removed. This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  );
}

function FieldRow({
  id,
  label,
  required,
  hint,
  error,
  counter,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  counter?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor={id} className="label">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
        {counter && <span className="font-mono text-[11px] text-slate-400">{counter}</span>}
      </div>
      {children}
      <div id={`${id}-msg`} className="mt-1.5 min-h-[1rem]">
        {error ? (
          <p className="field-error animate-fade-in">
            <AlertIcon size={12} /> {error}
          </p>
        ) : (
          hint && <p className="hint">{hint}</p>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
        {icon} {label}
      </dt>
      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">{children}</dd>
    </div>
  );
}
