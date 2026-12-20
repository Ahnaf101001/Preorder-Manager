import type { Metadata } from "next";
import { BarList, ChartCard, ColumnChart, DataTable, SegmentedBar } from "@/components/charts";
import { PageHeader, StatCard } from "@/components/commerce-ui";
import { ActivityIcon, BagIcon, BoxesIcon, ChartIcon, LayersIcon, StoreIcon } from "@/components/icons";
import { formatNumber } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { STATUS_LABEL } from "@/lib/order-status";
import { getDailyOrders, getOrderStats, getTopProducts } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { ORDER_STATUSES } from "@/types/commerce";

export const metadata: Metadata = {
  title: "Analytics",
  robots: { index: false },
};

const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

export default async function AnalyticsPage() {
  const settings = await getSettings();
  const cur = settings.currency;
  const [stats, days, top] = await Promise.all([getOrderStats(cur), getDailyOrders(84), getTopProducts(cur, 6)]);
  const m = (v: number) => formatMoney(v, cur);
  // Compact only big figures: "$11.9K" reads well, "$269.7" does not.
  const big = (v: number) => formatMoney(v, cur, { compact: Math.abs(v) >= 1_000_000 });

  const daily = days.slice(-30).map((d) => ({
    key: d.date,
    label: dayLabel(d.date, { month: "short", day: "numeric" }),
    title: dayLabel(d.date, { weekday: "short", month: "short", day: "numeric" }),
    value: d.orders,
    detail: `${d.units} unit${d.units === 1 ? "" : "s"}`,
  }));

  const weekly = Array.from({ length: 12 }, (_, w) => {
    const slice = days.slice(w * 7, w * 7 + 7);
    const orders = slice.reduce((s, d) => s + d.orders, 0);
    const units = slice.reduce((s, d) => s + d.units, 0);
    return {
      key: slice[0].date,
      label: dayLabel(slice[0].date, { month: "short", day: "numeric" }),
      title: `Week of ${dayLabel(slice[0].date, { month: "short", day: "numeric" })}`,
      value: orders,
      detail: `${units} unit${units === 1 ? "" : "s"}`,
    };
  });

  const statusParts = ORDER_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], value: stats[s], display: formatNumber(stats[s]) }));

  const remainingBalance = Math.max(0, stats.outstanding - stats.depositsUnpaid);
  const moneyParts = [
    { key: "collected", label: "Collected", value: stats.collected, display: m(stats.collected) },
    { key: "deposits", label: "Deposits not yet paid", value: stats.depositsUnpaid, display: m(stats.depositsUnpaid) },
    { key: "balance", label: "Balance due on release", value: remainingBalance, display: m(remainingBalance) },
  ];

  const topRows = top.map((t) => ({
    key: t.key,
    label: t.name,
    value: t.units,
    display: `${formatNumber(t.units)} units`,
    detail: `${t.orders} orders · ${m(t.revenue)}`,
  }));

  const last30 = daily.reduce((s, d) => s + d.value, 0);
  const cancelRate = stats.total ? Math.round((stats.cancelled / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Insights" title="Analytics" description={`Demand, fulfilment and cash flow across every preorder. Amounts in ${cur}.`} />

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
        <StatCard label="Booked value" value={big(stats.bookedValue)} sub="Excludes cancelled" icon={<ChartIcon size={18} />} accent="from-brand-500/20 to-brand-500/5 text-brand-600 dark:text-brand-300" />
        <StatCard label="Collected" value={big(stats.collected)} sub={`${stats.bookedValue ? Math.round((stats.collected / stats.bookedValue) * 100) : 0}% of booked`} icon={<ActivityIcon size={18} />} accent="from-emerald-500/20 to-emerald-500/5 text-emerald-600 dark:text-emerald-300" />
        <StatCard label="Avg order" value={big(stats.avgOrderValue)} sub={`${formatNumber(stats.units)} units reserved`} icon={<BagIcon size={18} />} accent="from-sky-500/20 to-sky-500/5 text-sky-600 dark:text-sky-300" />
        <StatCard label="Last 30 days" value={formatNumber(last30)} sub={`${stats.last7} in the last 7 days`} icon={<LayersIcon size={18} />} accent="from-violet-500/20 to-violet-500/5 text-violet-600 dark:text-violet-300" />
        <StatCard label="Portal share" value={`${Math.round(stats.portalShare * 100)}%`} sub="Self-serve orders" icon={<StoreIcon size={18} />} accent="from-amber-500/20 to-amber-500/5 text-amber-600 dark:text-amber-300" />
        <StatCard label="Cancel rate" value={`${cancelRate}%`} sub={`${stats.cancelled} cancelled`} icon={<BoxesIcon size={18} />} accent="from-slate-500/20 to-slate-500/5 text-slate-600 dark:text-slate-300" />
      </section>

      <ChartCard
        title="Daily orders"
        description="Orders placed per day, last 30 days (UTC)"
        chart={<ColumnChart data={daily} unit="orders" labelEvery={7} height={200} />}
        table={<DataTable head={["Day", "Orders", "Units"]} rows={daily.map((d) => [d.title, d.value, d.detail.split(" ")[0]])} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Weekly trend"
          description="Orders per week, last 12 weeks"
          chart={<ColumnChart data={weekly} unit="orders" labelEvery={3} height={180} />}
          table={<DataTable head={["Week", "Orders", "Units"]} rows={weekly.map((w) => [w.title, w.value, w.detail.split(" ")[0]])} />}
        />
        <ChartCard
          title="Top products"
          description="Units reserved, excluding cancelled orders"
          chart={<BarList rows={topRows} empty="No orders yet." />}
          table={<DataTable head={["Product", "Units", "Orders", "Revenue"]} rows={top.map((t) => [t.name, t.units, t.orders, m(t.revenue)])} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Status breakdown"
          description={`${formatNumber(stats.total)} orders by current stage`}
          chart={<SegmentedBar label="Orders by status" parts={statusParts} />}
          table={<DataTable head={["Status", "Orders"]} rows={statusParts.map((p) => [p.label, p.display])} />}
        />
        <ChartCard
          title="Deposits vs balance"
          description={`Where ${m(stats.bookedValue)} of booked value stands`}
          chart={<SegmentedBar label="Booked value by payment stage" parts={moneyParts} />}
          table={<DataTable head={["Stage", "Amount"]} rows={moneyParts.map((p) => [p.label, p.display])} />}
        />
      </div>
    </div>
  );
}
