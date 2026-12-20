import type { Preorder, ScheduleState } from "@/types";

/** Parses DB timestamps. Legacy rows stored "YYYY-MM-DD HH:MM:SS" in UTC
 *  without a zone marker, which browsers would otherwise read as local time
 *  (and Safari rejects outright). */
export function parseDbDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const normalised = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(value)
    ? `${value.replace(" ", "T")}Z`
    : value;
  const d = new Date(normalised);
  return Number.isNaN(d.getTime()) ? null : d;
}

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export function formatDate(value: string | null | undefined): string {
  const d = parseDbDate(value);
  return d ? dateFmt.format(d) : "—";
}

export function formatTime(value: string | null | undefined): string {
  const d = parseDbDate(value);
  return d ? timeFmt.format(d) : "";
}

export function formatDateTime(value: string | null | undefined): string {
  const d = parseDbDate(value);
  return d ? `${dateFmt.format(d)}, ${timeFmt.format(d)}` : "—";
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

/** "in 3 days", "2 hours ago" … */
export function formatRelative(value: string | null | undefined, now = Date.now()): string {
  const d = parseDbDate(value);
  if (!d) return "";
  const diff = d.getTime() - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 86_400_000],
    ["month", 30 * 86_400_000],
    ["week", 7 * 86_400_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return "just now";
}

export function getScheduleState(
  p: Pick<Preorder, "status" | "starts_at" | "ends_at">,
  now = Date.now(),
): ScheduleState {
  if (!p.status) return "inactive";
  const start = parseDbDate(p.starts_at);
  const end = parseDbDate(p.ends_at);
  if (start && start.getTime() > now) return "scheduled";
  if (end && end.getTime() <= now) return "ended";
  return "live";
}

/** Human duration between two dates, e.g. "30 days" or "Open-ended". */
export function formatWindow(start: Date | null, end: Date | null): string {
  if (!start) return "—";
  if (!end) return "Open-ended";
  const ms = end.getTime() - start.getTime();
  if (ms <= 0) return "—";
  const days = ms / 86_400_000;
  if (days >= 1) {
    const d = Math.round(days);
    return `${d} day${d === 1 ? "" : "s"}`;
  }
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}
