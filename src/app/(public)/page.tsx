import type { Metadata } from "next";
import Link from "next/link";
import {
  BagIcon,
  CalendarIcon,
  ChartIcon,
  ChevronRightIcon,
  GridIcon,
  ShieldIcon,
  TagIcon,
  TruckIcon,
} from "@/components/icons";
import { formatDate, formatNumber } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrderStats } from "@/lib/orders";
import { listProducts, toPublicProduct } from "@/lib/products";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const FEATURES = [
  {
    icon: CalendarIcon,
    title: "Campaign scheduling",
    body: "Open and close preorder windows automatically. Every campaign is live, scheduled or ended at a glance.",
  },
  {
    icon: TagIcon,
    title: "Catalog with hard caps",
    body: "SKUs, unit prices, deposits and release dates. Capacity checks are atomic, so a capped run never oversells.",
  },
  {
    icon: BagIcon,
    title: "Customer portal",
    body: "A public checkout that quotes the deposit and balance up front and returns a confirmation code.",
  },
  {
    icon: TruckIcon,
    title: "Fulfilment workflow",
    body: "Pending → confirmed → processing → fulfilled, with an audit timeline, payment tracking and printable receipts.",
  },
  {
    icon: ChartIcon,
    title: "Analytics",
    body: "Daily demand, status mix, top products and deposits collected against the balance still due.",
  },
  {
    icon: ShieldIcon,
    title: "Production hardened",
    body: "Validated APIs, parameterised SQL, optional password protection and a health endpoint for uptime checks.",
  },
];

export default async function LandingPage() {
  const settings = await getSettings();
  const [stats, products] = await Promise.all([
    getOrderStats(settings.currency),
    listProducts(settings.depositPercent, { activeOnly: true }),
  ]);
  const publicProducts = products.map(toPublicProduct);
  const open = publicProducts.filter((p) => p.availability === "available");
  const featured = [...open, ...publicProducts.filter((p) => p.availability === "coming_soon")].slice(0, 3);

  const metrics = [
    { label: "Open for preorder", value: formatNumber(open.length) },
    { label: "Orders booked", value: formatNumber(stats.total) },
    { label: "Units reserved", value: formatNumber(stats.units) },
    { label: "Booked value", value: formatMoney(stats.bookedValue, settings.currency, { compact: true }) },
  ];

  return (
    <div className="space-y-20 sm:space-y-24">
      {/* Hero */}
      <section className="relative animate-fade-in pt-4 text-center sm:pt-10">
        <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
          {settings.storeName} is taking preorders
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
          Launch, sell and ship{" "}
          <span className="bg-gradient-to-br from-brand-500 to-sky-500 bg-clip-text text-transparent">preorders</span> from one place.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-pretty text-base text-slate-600 sm:text-lg dark:text-slate-400">
          Preorder Manager runs the whole loop: schedule campaigns, cap inventory, take deposits through a customer portal, and move every order
          from reservation to delivery.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/dashboard" className="btn btn-primary h-11 w-full px-5 text-[15px] sm:w-auto">
            <GridIcon size={17} /> Open Dashboard
          </Link>
          <Link href="/order" className="btn btn-brand h-11 w-full px-5 text-[15px] sm:w-auto">
            <BagIcon size={17} /> Place a Preorder
          </Link>
        </div>
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          Already ordered?{" "}
          <Link href="/track" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Track your preorder
          </Link>
        </p>

        <dl className="glass mx-auto mt-12 grid max-w-3xl grid-cols-2 divide-slate-200/70 sm:grid-cols-4 sm:divide-x dark:divide-white/6">
          {metrics.map((m) => (
            <div key={m.label} className="px-4 py-5">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{m.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{m.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Featured products */}
      {featured.length > 0 && (
        <section aria-labelledby="featured">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">Now reserving</p>
              <h2 id="featured" className="mt-1 text-2xl font-semibold tracking-tight">
                Upcoming releases
              </h2>
            </div>
            <Link href="/order" className="hidden items-center gap-1 text-sm font-medium text-brand-600 hover:underline sm:inline-flex dark:text-brand-400">
              View all <ChevronRightIcon size={15} />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <Link
                key={p.id}
                href={p.availability === "available" ? `/order?product=${p.id}` : "/order"}
                className="glass group flex flex-col p-5 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{p.sku}</span>
                  {p.availability === "available" ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                      {p.remaining === null ? "Open" : `${p.remaining} left`}
                    </span>
                  ) : (
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">Coming soon</span>
                  )}
                </div>
                <h3 className="mt-3 font-semibold">{p.name}</h3>
                <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-500 dark:text-slate-400">{p.description}</p>
                <div className="mt-4 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-lg font-semibold tabular-nums">{formatMoney(p.price_cents, settings.currency)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatMoney(p.deposit_cents, settings.currency)} deposit
                      {p.release_date ? ` · ships ${formatDate(p.release_date)}` : ""}
                    </p>
                  </div>
                  <ChevronRightIcon size={18} className="text-slate-400 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Features */}
      <section aria-labelledby="features">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">Platform</p>
          <h2 id="features" className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Everything a preorder launch needs
          </h2>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="glass p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-300">
                <Icon size={18} />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="glass relative overflow-hidden p-8 text-center sm:p-12">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-500/10 via-transparent to-sky-500/10" />
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">See it with real data</h2>
        <p className="mx-auto mt-2 max-w-xl text-slate-600 dark:text-slate-400">
          The demo store is seeded with campaigns, a product catalog and a few dozen orders. Place a preorder on the storefront, then watch it
          arrive in the dashboard.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/dashboard" className="btn btn-primary h-11 px-5">
            Open Dashboard
          </Link>
          <Link href="/order" className="btn btn-secondary h-11 px-5">
            Place a Preorder
          </Link>
        </div>
      </section>
    </div>
  );
}
