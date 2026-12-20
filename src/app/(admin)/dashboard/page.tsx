import type { Metadata } from "next";
import Link from "next/link";
import { ChartCard, ColumnChart, DataTable, SegmentedBar } from "@/components/charts";
import { CapacityBar, Card, EmptyState, OrderStatusBadge, PageHeader, PaymentBadge, StatCard } from "@/components/commerce-ui";
import { ActivityIcon, AlertIcon, BagIcon, CheckIcon, ChevronRightIcon, ClockIcon, InboxIcon, LayersIcon, PlusIcon, TruckIcon } from "@/components/icons";
import { formatNumber, formatRelative } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { STATUS_LABEL } from "@/lib/order-status";
import { getDailyOrders, getOrderStats, getRecentOrders } from "@/lib/orders";
import { getPreorderStats } from "@/lib/preorders";
import { listProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { ORDER_STATUSES } from "@/types/commerce";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false },
};

export default async function DashboardPage() {
  const settings = await getSettings();
  const cur = settings.currency;
  const [stats, recent, products, campaigns, days] = await Promise.all([
    getOrderStats(cur),
    getRecentOrders(6),
    listProducts(settings.depositPercent, { activeOnly: true }),
    getPreorderStats(),
    getDailyOrders(14),
  ]);
  const dayFmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  const recentDays = days.map((d) => ({
    key: d.date,
    label: dayFmt(d.date, { month: "short", day: "numeric" }),
    title: dayFmt(d.date, { weekday: "short", month: "short", day: "numeric" }),
    value: d.orders,
    detail: `${d.units} unit${d.units === 1 ? "" : "s"}`,
  }));

  const alerts = products
    .filter((p) => p.max_quantity !== null && p.max_quantity > 0 && p.reserved / p.max_quantity >= 0.8)
    .sort((a, b) => b.reserved / b.max_quantity! - a.reserved / a.max_quantity!);
  const soldOut = alerts.filter((p) => p.remaining === 0).length;

  const trend = stats.last7 - stats.prev7;
  const trendText =
    stats.prev7 === 0 && stats.last7 === 0
      ? "No orders in the last 14 days"
      : `${stats.last7} this week · ${trend >= 0 ? "+" : ""}${trend} vs last week`;

  const pipeline = ORDER_STATUSES.map((s) => ({
    key: s,
    label: STATUS_LABEL[s],
    value: stats[s],
    display: formatNumber(stats[s]),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={settings.storeName}
        title="Dashboard"
        description="Today's snapshot of reservations, fulfilment and inventory pressure."
        actions={
          <>
            <Link href="/orders" className="btn btn-secondary">
              <BagIcon size={15} /> All orders
            </Link>
            <Link href="/orders/new" className="btn btn-primary">
              <PlusIcon size={16} strokeWidth={2.2} /> New preorder
            </Link>
          </>
        }
      />

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          href="/orders"
          label="Total preorders"
          value={formatNumber(stats.total)}
          sub={trendText}
          icon={<LayersIcon size={18} />}
          accent="from-brand-500/20 to-brand-500/5 text-brand-600 dark:text-brand-300"
        />
        <StatCard
          href="/orders?status=pending"
          label="Pending confirmation"
          value={formatNumber(stats.pending)}
          sub={stats.pending ? "Awaiting review" : "All caught up"}
          icon={<ClockIcon size={18} />}
          accent="from-amber-500/20 to-amber-500/5 text-amber-600 dark:text-amber-300"
        />
        <StatCard
          href="/orders?status=confirmed"
          label="Ready to ship"
          value={formatNumber(stats.ready)}
          sub={`${stats.confirmed} confirmed · ${stats.processing} processing`}
          icon={<TruckIcon size={18} />}
          accent="from-sky-500/20 to-sky-500/5 text-sky-600 dark:text-sky-300"
        />
        <StatCard
          href="/analytics"
          label="Fulfilled revenue"
          value={formatMoney(stats.fulfilledRevenue, cur, { compact: stats.fulfilledRevenue >= 10_000_000 })}
          sub={`${stats.fulfilled} orders delivered`}
          icon={<CheckIcon size={18} />}
          accent="from-emerald-500/20 to-emerald-500/5 text-emerald-600 dark:text-emerald-300"
        />
        <div className="col-span-2 lg:col-span-1">
          <StatCard
            href="/products"
            label="Stock alerts"
            value={formatNumber(alerts.length)}
            sub={alerts.length ? `${soldOut} sold out · ${alerts.length - soldOut} above 80%` : "Capacity looks healthy"}
            icon={<AlertIcon size={18} />}
            accent="from-rose-500/20 to-rose-500/5 text-rose-600 dark:text-rose-300"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Order pipeline"
          description={`${formatNumber(stats.total)} orders by fulfilment stage`}
          chart={
            <>
              <SegmentedBar label="Orders by status" parts={pipeline} />
              <p className="mb-3 mt-6 text-xs font-medium text-slate-500 dark:text-slate-400">New orders, last 14 days</p>
              <ColumnChart data={recentDays} unit="orders" labelEvery={7} height={120} />
            </>
          }
          table={
            <DataTable
              head={["Status / day", "Orders"]}
              rows={[...pipeline.map((p) => [p.label, p.display]), ...recentDays.map((d) => [d.title, d.value])]}
            />
          }
        />
        <Card
          title="Low stock & high demand"
          action={
            <Link href="/products" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              Catalog
            </Link>
          }
        >
          {alerts.length ? (
            <ul className="divide-y divide-slate-200/70 dark:divide-white/6">
              {alerts.slice(0, 4).map((p) => (
                <li key={p.id} className="px-5 py-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    {p.remaining === 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                        <AlertIcon size={12} /> Sold out
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                        <ActivityIcon size={12} /> High demand
                      </span>
                    )}
                  </div>
                  <CapacityBar reserved={p.reserved} max={p.max_quantity} compact />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CheckIcon size={20} />} title="No capacity pressure">
              Every capped product has at least 20% of its run available.
            </EmptyState>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Recent preorders"
          action={
            <Link href="/orders" className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              View all <ChevronRightIcon size={13} />
            </Link>
          }
        >
          {recent.length ? (
            <ul className="divide-y divide-slate-200/70 dark:divide-white/6">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.03]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {o.customer_name} <span className="font-normal text-slate-500 dark:text-slate-400">· {o.quantity} × {o.item_name}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{o.reference}</span> · {formatRelative(o.created_at)} · <PaymentBadge status={o.payment_status} />
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="text-sm font-medium tabular-nums">{formatMoney(o.total_cents, o.currency)}</p>
                    </div>
                    <OrderStatusBadge status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<InboxIcon size={20} />} title="No preorders yet">
              Orders placed in the <Link href="/order" className="text-brand-600 underline dark:text-brand-400">customer portal</Link> appear here.
            </EmptyState>
          )}
        </Card>

        <Card title="Money in motion">
          <dl className="divide-y divide-slate-200/70 text-sm dark:divide-white/6">
            {[
              ["Booked value", formatMoney(stats.bookedValue, cur)],
              ["Collected", formatMoney(stats.collected, cur)],
              ["Deposits not yet paid", formatMoney(stats.depositsUnpaid, cur)],
              ["Outstanding balance", formatMoney(stats.outstanding, cur)],
              ["Average order", formatMoney(stats.avgOrderValue, cur)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 px-5 py-3">
                <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                <dd className="font-medium tabular-nums">{v}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <dt className="text-slate-500 dark:text-slate-400">Campaigns live</dt>
              <dd>
                <Link href="/preorders?filter=live" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
                  {campaigns.live} of {campaigns.total}
                </Link>
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
