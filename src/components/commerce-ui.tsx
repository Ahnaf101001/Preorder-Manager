/* Server-safe presentational pieces shared by admin and storefront pages. */
import Link from "next/link";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/order-status";
import type { OrderStatus, PaymentStatus, PublicProduct } from "@/types/commerce";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex animate-fade-in flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">{eyebrow}</p>}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
    </div>
  );
}

const STATUS_STYLE: Record<OrderStatus, { cls: string; dot: string }> = {
  pending: {
    cls: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
    dot: "bg-amber-500",
  },
  confirmed: {
    cls: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20",
    dot: "bg-sky-500",
  },
  processing: {
    cls: "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/20",
    dot: "bg-violet-500",
  },
  fulfilled: {
    cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
    dot: "bg-emerald-500",
  },
  cancelled: {
    cls: "bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-white/5 dark:text-slate-400 dark:ring-white/10",
    dot: "bg-slate-400",
  },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}

const PAYMENT_STYLE: Record<PaymentStatus, string> = {
  unpaid: "text-rose-700 dark:text-rose-300",
  deposit_paid: "text-amber-700 dark:text-amber-300",
  paid: "text-emerald-700 dark:text-emerald-300",
  refunded: "text-slate-500 dark:text-slate-400",
};

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <span className={`whitespace-nowrap text-xs font-medium ${PAYMENT_STYLE[status]}`}>{PAYMENT_LABEL[status]}</span>;
}

/** Reserved-vs-cap meter. `tone` escalates at 80% and 100%. */
export function CapacityBar({ reserved, max, compact }: { reserved: number; max: number | null; compact?: boolean }) {
  if (max === null) {
    return (
      <div className="text-xs text-slate-500 dark:text-slate-400">
        <span className="font-medium tabular-nums text-slate-700 dark:text-slate-200">{reserved}</span> reserved · no cap
      </div>
    );
  }
  const pct = max > 0 ? Math.min(100, (reserved / max) * 100) : 100;
  const tone = pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-brand-500";
  return (
    <div className="min-w-0">
      <div
        className={`overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/8 ${compact ? "h-1.5" : "h-2"}`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={reserved}
        aria-label="Reserved units"
      >
        <div className={`h-full rounded-full ${tone} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          <span className="font-medium tabular-nums text-slate-700 dark:text-slate-200">{reserved}</span> / {max} reserved
        </span>
        <span className="tabular-nums">{Math.max(0, max - reserved)} left</span>
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">{icon}</span>
      <p className="mt-4 font-semibold">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">{children}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`glass min-w-0 ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-5 py-3.5 dark:border-white/6">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent,
  href,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: React.ReactNode;
  accent: string;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${accent}`}>{icon}</span>
      </div>
      <p className="mt-2 truncate text-2xl font-semibold tabular-nums tracking-tight text-slate-900 sm:text-3xl dark:text-white">{value}</p>
      {sub && <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
    </>
  );
  const cls = "glass block min-w-0 p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:p-5";
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Fill colours for the order pipeline; they match OrderStatusBadge hues. */
export const STATUS_FILL: Record<OrderStatus, string> = {
  pending: "bg-amber-500",
  confirmed: "bg-sky-500",
  processing: "bg-violet-500",
  fulfilled: "bg-emerald-500",
  cancelled: "bg-slate-400 dark:bg-slate-500",
};

/** Storefront availability pill: Live / Only N left / Coming soon / Sold out / Closed.
 *  Every state pairs its colour with a text label (never colour alone). */
export function AvailabilityBadge({ product, className = "" }: { product: Pick<PublicProduct, "availability" | "remaining" | "low_stock">; className?: string }) {
  const { availability, remaining, low_stock } = product;
  const [label, tone, pulse] =
    availability === "available"
      ? low_stock
        ? [`Only ${remaining} left`, "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20", true]
        : [remaining === null ? "Live" : `Live · ${remaining} left`, "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20", true]
      : availability === "coming_soon"
        ? ["Coming soon", "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20", false]
        : availability === "sold_out"
          ? ["Sold out", "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20", false]
          : ["Closed", "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-white/5 dark:text-slate-400 dark:ring-white/10", false];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tone} ${className}`}>
      <span aria-hidden="true" className="relative flex h-1.5 w-1.5">
        {pulse && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-50 motion-reduce:hidden" />}
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
      </span>
      {label}
    </span>
  );
}
