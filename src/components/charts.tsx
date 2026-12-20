"use client";

/* Hand-built charts (no chart library). Conventions:
 * - colour comes from the validated --series-N tokens, assigned in fixed order;
 * - text always uses text colours, never series colours;
 * - bars are at most 24px thick with a 4px rounded data end and a square baseline;
 * - every chart has a hover/focus tooltip and a table view. */

import { useId, useState } from "react";

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)"];
/** Label ink for text printed inside a filled block, per series slot. */
const INK = ["#ffffff", "#191919", "#191919", "#191919", "#191919"];

/* -------------------------------------------------------------- ChartCard */

export function ChartCard({
  title,
  description,
  chart,
  table,
  className = "",
}: {
  title: string;
  description?: string;
  chart: React.ReactNode;
  table: React.ReactNode;
  className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <section className={`glass min-w-0 p-5 ${className}`} aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
        </div>
        <div className="flex shrink-0 rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-white/5" role="group" aria-label={`${title} view`}>
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={`rounded-md px-2 py-1 font-medium capitalize transition-colors ${
                view === v ? "bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">{view === "chart" ? chart : table}</div>
    </section>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-slate-200/70 dark:border-white/8">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-900 dark:text-slate-400">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-3 py-2 font-medium ${i ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-white/6">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={`px-3 py-1.5 ${j ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Tooltip({ children, left }: { children: React.ReactNode; left: string }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-[220px] -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg dark:bg-white dark:text-slate-900"
      style={{ left }}
    >
      {children}
    </div>
  );
}

/* ----------------------------------------------------------- SegmentedBar */

export interface Segment {
  key: string;
  label: string;
  value: number;
  display: string; // formatted amount for tooltip / legend
}

/** Tall (28px) segmented bar: one whole split into parts, with legend. */
export function SegmentedBar({ label, parts }: { label: string; parts: Segment[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const share = (v: number) => (total ? v / total : 0);
  const pct = (v: number) => `${Math.round(share(v) * 100)}%`;

  let offset = 0;
  const geometry = parts.map((p) => {
    const start = offset;
    offset += share(p.value);
    return { start, mid: start + share(p.value) / 2 };
  });

  return (
    <div>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        {total === 0 ? (
          <div className="h-7 rounded bg-slate-100 dark:bg-white/5" aria-label={`${label}: no data`} />
        ) : (
          <div className="flex h-7 gap-0.5" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.display} (${pct(p.value)})`).join(", ")}`}>
            {parts.map((p, i) =>
              p.value > 0 ? (
                <div
                  key={p.key}
                  tabIndex={0}
                  aria-label={`${p.label}: ${p.display}, ${pct(p.value)}`}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="flex min-w-0 items-center overflow-hidden rounded px-2 text-xs font-semibold outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white"
                  style={{
                    flexGrow: p.value,
                    flexBasis: 0,
                    background: SERIES[i % SERIES.length],
                    color: INK[i % INK.length],
                    opacity: hover === null || hover === i ? 1 : 0.55,
                  }}
                >
                  {share(p.value) >= 0.08 && <span className="tabular-nums">{pct(p.value)}</span>}
                </div>
              ) : null,
            )}
          </div>
        )}
        {hover !== null && parts[hover] && (
          <Tooltip left={`${geometry[hover].mid * 100}%`}>
            <span className="font-semibold">{parts[hover].label}</span> · {parts[hover].display} · {pct(parts[hover].value)}
          </Tooltip>
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {parts.map((p, i) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} aria-hidden="true" />
            <span className="text-slate-600 dark:text-slate-300">{p.label}</span>
            <span className="font-medium tabular-nums text-slate-900 dark:text-white">{p.display}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------ ColumnChart */

export interface Column {
  key: string;
  label: string; // axis label (short)
  title: string; // tooltip heading (long)
  value: number;
  detail?: string; // extra tooltip line
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

/** Single-series vertical bars over time. Labels every `labelEvery` columns. */
export function ColumnChart({
  data,
  unit,
  labelEvery = 1,
  height = 180,
}: {
  data: Column[];
  unit: string;
  labelEvery?: number;
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f * 10) / 10);

  return (
    <div className="flex gap-2">
      {/* Y axis */}
      <div className="relative w-6 shrink-0 text-right text-[11px] tabular-nums text-slate-500 dark:text-slate-400" style={{ height }} aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: `${(1 - t / max) * 100}%` }}>
            {t}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden="true"
              className="absolute inset-x-0 border-t"
              style={{ top: `${(1 - t / max) * 100}%`, borderColor: t === 0 ? "var(--chart-axis)" : "var(--chart-grid)" }}
            />
          ))}
          <div className="absolute inset-0 flex" role="list" aria-labelledby={`${id}-desc`}>
            {data.map((d, i) => (
              <div
                key={d.key}
                role="listitem"
                tabIndex={0}
                aria-label={`${d.title}: ${d.value} ${unit}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-[1px] outline-none"
              >
                <div
                  className={`absolute inset-x-0 inset-y-0 rounded-sm transition-colors ${hover === i ? "bg-slate-900/[0.04] dark:bg-white/[0.05]" : ""} group-focus-visible:ring-2 group-focus-visible:ring-slate-400`}
                  aria-hidden="true"
                />
                <div
                  className="relative w-full max-w-6 rounded-t"
                  style={{ height: `${max ? (d.value / max) * 100 : 0}%`, background: "var(--series-1)", minHeight: d.value > 0 ? 2 : 0 }}
                />
              </div>
            ))}
          </div>
          {hover !== null && data[hover] && (
            <Tooltip left={`${((hover + 0.5) / data.length) * 100}%`}>
              <p className="font-semibold">{data[hover].title}</p>
              <p>
                {data[hover].value} {unit}
                {data[hover].detail ? ` · ${data[hover].detail}` : ""}
              </p>
            </Tooltip>
          )}
        </div>
        <div className="mt-1.5 flex text-[11px] text-slate-500 dark:text-slate-400" aria-hidden="true">
          {data.map((d, i) => (
            <span key={d.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
              {i % labelEvery === 0 ? d.label : ""}
            </span>
          ))}
        </div>
        <p id={`${id}-desc`} className="sr-only">
          {unit} per period
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- BarList */

export interface BarRow {
  key: string;
  label: string;
  value: number;
  display: string; // direct label at bar end
  detail?: string; // tooltip line
}

/** Single-series horizontal bars, ranked, with direct value labels. */
export function BarList({ rows, empty = "No data yet." }: { rows: BarRow[]; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{empty}</p>;

  return (
    <ul className="space-y-3" onMouseLeave={() => setHover(null)}>
      {rows.map((r, i) => (
        <li
          key={r.key}
          tabIndex={0}
          aria-label={`${r.label}: ${r.display}${r.detail ? `, ${r.detail}` : ""}`}
          onMouseEnter={() => setHover(i)}
          onFocus={() => setHover(i)}
          onBlur={() => setHover(null)}
          className="relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          <p className="truncate text-sm text-slate-700 dark:text-slate-200">{r.label}</p>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-4 min-w-0 flex-1">
              <div
                className="h-full rounded-r transition-opacity"
                style={{
                  width: `${max ? Math.max(1, (r.value / max) * 100) : 0}%`,
                  background: "var(--series-1)",
                  opacity: hover === null || hover === i ? 1 : 0.55,
                }}
              />
            </div>
            <span className="w-16 shrink-0 text-right text-xs font-medium tabular-nums text-slate-900 dark:text-white">{r.display}</span>
          </div>
          {hover === i && r.detail && (
            <Tooltip left={`${max ? Math.min(85, Math.max(15, (r.value / max) * 70)) : 50}%`}>
              <span className="font-semibold">{r.label}</span>
              <br />
              {r.detail}
            </Tooltip>
          )}
        </li>
      ))}
    </ul>
  );
}
