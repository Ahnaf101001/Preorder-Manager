import { ActivityIcon, BoxesIcon, CalendarIcon, LayersIcon, PauseIcon } from "@/components/icons";
import { formatNumber } from "@/lib/format";
import type { PreorderStats } from "@/types";

interface Kpi {
  label: string;
  value: (s: PreorderStats) => string;
  sub: (s: PreorderStats) => string;
  icon: React.ReactNode;
  accent: string;
}

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");

const KPIS: Kpi[] = [
  {
    label: "Total preorders",
    value: (s) => formatNumber(s.total),
    sub: (s) => `${formatNumber(s.active)} active · ${formatNumber(s.inactive)} inactive`,
    icon: <LayersIcon size={18} />,
    accent: "from-brand-500/20 to-brand-500/5 text-brand-600 dark:text-brand-300",
  },
  {
    label: "Live now",
    value: (s) => formatNumber(s.live),
    sub: (s) => `${pct(s.live, s.total)} of all campaigns`,
    icon: <ActivityIcon size={18} />,
    accent: "from-emerald-500/20 to-emerald-500/5 text-emerald-600 dark:text-emerald-300",
  },
  {
    label: "Scheduled",
    value: (s) => formatNumber(s.scheduled),
    sub: (s) => `${formatNumber(s.ended)} ended window${s.ended === 1 ? "" : "s"}`,
    icon: <CalendarIcon size={18} />,
    accent: "from-sky-500/20 to-sky-500/5 text-sky-600 dark:text-sky-300",
  },
  {
    label: "Inactive",
    value: (s) => formatNumber(s.inactive),
    sub: (s) => `${pct(s.inactive, s.total)} paused by merchant`,
    icon: <PauseIcon size={18} />,
    accent: "from-slate-500/20 to-slate-500/5 text-slate-600 dark:text-slate-300",
  },
  {
    label: "Products covered",
    value: (s) => formatNumber(s.products),
    sub: (s) => `${formatNumber(s.liveProducts)} in live campaigns`,
    icon: <BoxesIcon size={18} />,
    accent: "from-amber-500/20 to-amber-500/5 text-amber-600 dark:text-amber-300",
  },
];

export function KpiStrip({ stats, loading }: { stats?: PreorderStats; loading: boolean }) {
  return (
    <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      {KPIS.map((k, i) => (
        <div
          key={k.label}
          className={`glass group relative overflow-hidden p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:p-5 ${
            i === KPIS.length - 1 ? "col-span-2 lg:col-span-1" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{k.label}</p>
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${k.accent}`}>{k.icon}</span>
          </div>
          {stats ? (
            <div className={loading ? "opacity-70 transition-opacity" : "transition-opacity"}>
              <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {k.value(stats)}
              </p>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{k.sub(stats)}</p>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <div className="skeleton h-7 w-16" />
              <div className="skeleton h-3 w-28" />
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
