"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/commerce-ui";
import { Field, fieldProps } from "@/components/Field";
import { RefreshIcon, ShieldIcon } from "@/components/icons";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/ui";
import { CURRENCIES } from "@/lib/money";
import { FetchError, requestJson, useJson } from "@/lib/use-json";
import type { StoreSettings } from "@/types/commerce";

interface Health {
  status: "ok" | "error";
  environment: string;
  adminProtection: "enabled" | "disabled";
  timestamp: string;
  database: {
    status: string;
    mode: "remote" | "local-file" | "ephemeral";
    persistent?: boolean;
    preorders?: number;
    products?: number;
    orders?: number;
    latencyMs?: number;
    message?: string;
  };
}

const MODE_LABEL: Record<Health["database"]["mode"], string> = {
  remote: "Turso / libSQL (remote)",
  "local-file": "Local SQLite file",
  ephemeral: "Temporary SQLite (resets on cold start)",
};

export function SettingsForm() {
  const store = useStore();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState<StoreSettings>({
    storeName: store.storeName,
    currency: store.currency,
    depositPercent: store.depositPercent,
    orderPrefix: store.orderPrefix,
    supportEmail: store.supportEmail,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const dirty = (Object.keys(form) as (keyof StoreSettings)[]).some((k) => String(form[k]) !== String(store[k]));

  const set = (k: keyof StoreSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors(({ [k]: _omit, ...rest }) => rest);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const saved = await requestJson<StoreSettings>("/api/settings", { method: "PUT", body: JSON.stringify(form) });
      setForm(saved);
      toast.success("Settings saved");
      router.refresh();
    } catch (err) {
      const fe = err instanceof FetchError ? (err as FetchError & { body?: { fieldErrors?: Record<string, string> } }).body?.fieldErrors : undefined;
      if (fe) setErrors(fe);
      toast.error("Settings not saved", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const [healthToken, setHealthToken] = useState(0);
  const health = useJson<Health>("/api/health", healthToken);
  // A 503 still carries a JSON health report.
  const report = health.data ?? ((health.error as (FetchError & { body?: Health }) | undefined)?.body ?? undefined);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form onSubmit={save} noValidate className="lg:col-span-2">
        <Card title="Store">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field id="storeName" label="Store name" required error={errors.storeName} hint="Shown on the storefront, receipts and the sidebar." className="sm:col-span-2">
              <input {...fieldProps("storeName", errors.storeName)} className="input" value={form.storeName} onChange={set("storeName")} maxLength={60} />
            </Field>
            <Field id="currency" label="Currency" required error={errors.currency} hint="New orders use it. Existing prices aren't converted.">
              <select {...fieldProps("currency", errors.currency)} className="input" value={form.currency} onChange={set("currency")}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="depositPercent" label="Default deposit (%)" required error={errors.depositPercent} hint="Used when a product has no fixed deposit.">
              <input {...fieldProps("depositPercent", errors.depositPercent)} type="number" min={0} max={100} inputMode="numeric" className="input" value={form.depositPercent} onChange={set("depositPercent")} />
            </Field>
            <Field id="orderPrefix" label="Order ID prefix" required error={errors.orderPrefix} hint={`New references look like ${(form.orderPrefix || "PO").toUpperCase()}-7KX4M9.`}>
              <input {...fieldProps("orderPrefix", errors.orderPrefix)} className="input font-mono uppercase" value={form.orderPrefix} onChange={set("orderPrefix")} maxLength={6} />
            </Field>
            <Field id="supportEmail" label="Support email" optional error={errors.supportEmail} hint="Shown to customers in the portal footer.">
              <input {...fieldProps("supportEmail", errors.supportEmail)} type="email" className="input" value={form.supportEmail} onChange={set("supportEmail")} maxLength={120} />
            </Field>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-slate-200/70 px-5 py-3 dark:border-white/6">
            {dirty && <span className="mr-auto text-xs text-slate-500 dark:text-slate-400">Unsaved changes</span>}
            <button type="button" className="btn btn-ghost" disabled={!dirty || saving} onClick={() => { setForm({ storeName: store.storeName, currency: store.currency, depositPercent: store.depositPercent, orderPrefix: store.orderPrefix, supportEmail: store.supportEmail }); setErrors({}); }}>
              Reset
            </button>
            <button type="submit" className="btn btn-primary" disabled={!dirty || saving}>
              {saving && <Spinner className="h-3.5 w-3.5" />}
              Save settings
            </button>
          </div>
        </Card>
      </form>

      <Card
        title="System health"
        action={
          <button type="button" onClick={() => setHealthToken((t) => t + 1)} className="btn btn-ghost btn-icon" aria-label="Re-check health" disabled={health.loading}>
            <RefreshIcon size={15} className={health.loading ? "animate-spin" : ""} />
          </button>
        }
      >
        <div className="space-y-4 p-5 text-sm">
          {!report ? (
            <div className="space-y-2">
              <div className="skeleton h-5 w-32" />
              <div className="skeleton h-4 w-48" />
              <div className="skeleton h-4 w-40" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <span className={`relative flex h-2.5 w-2.5`}>
                  {report.status === "ok" && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
                  <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${report.status === "ok" ? "bg-emerald-500" : "bg-rose-500"}`} />
                </span>
                <span className="font-semibold">{report.status === "ok" ? "All systems operational" : "Database unreachable"}</span>
              </div>
              <dl className="space-y-2">
                <HealthRow label="Database" value={MODE_LABEL[report.database.mode] ?? report.database.mode} />
                <HealthRow label="Persistence" value={report.database.persistent === false ? "Not persistent" : report.database.persistent ? "Persistent" : "—"} warn={report.database.persistent === false} />
                {report.database.latencyMs !== undefined && <HealthRow label="Query latency" value={`${report.database.latencyMs} ms`} />}
                {report.database.orders !== undefined && (
                  <HealthRow label="Records" value={`${report.database.orders} orders · ${report.database.products} products · ${report.database.preorders} campaigns`} />
                )}
                <HealthRow label="Environment" value={report.environment} />
              </dl>
              {report.database.message && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{report.database.message}</p>}
              <div className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ${report.adminProtection === "enabled" ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200" : "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-100"}`}>
                <ShieldIcon size={16} className="mt-0.5 shrink-0" />
                <p>
                  {report.adminProtection === "enabled" ? (
                    <>Admin pages and staff APIs require a password.</>
                  ) : (
                    <>
                      Demo mode: the dashboard is open to anyone. Set <code className="font-mono">ADMIN_PASSWORD</code> in your environment to require sign-in.
                    </>
                  )}
                </p>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

function HealthRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={`text-right font-medium ${warn ? "text-amber-700 dark:text-amber-300" : ""}`}>{value}</dd>
    </div>
  );
}
