import type { Metadata } from "next";
import { OrderPortal } from "@/components/OrderPortal";
import { listProducts, toPublicProduct } from "@/lib/products";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Place a preorder",
  description: "Reserve an upcoming release with a small deposit and get a tracking code instantly.",
  alternates: { canonical: "/order" },
};

const ORDER = { available: 0, coming_soon: 1, sold_out: 2, closed: 3 } as const;

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ product?: string | string[] }> }) {
  const [settings, sp] = await Promise.all([getSettings(), searchParams]);
  const raw = Array.isArray(sp.product) ? sp.product[0] : sp.product;
  const initialProductId = raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null;

  const products = (await listProducts(settings.depositPercent, { activeOnly: true }))
    .map(toPublicProduct)
    .filter((p) => p.availability !== "closed")
    .sort((a, b) => ORDER[a.availability] - ORDER[b.availability]);

  return (
    <div className="space-y-8">
      <div className="animate-fade-in">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">{settings.storeName}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Place a preorder</h1>
        <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
          Secure your unit with a deposit today and pay the balance when it ships. You&apos;ll get a confirmation code to track your order.
        </p>
      </div>
      <OrderPortal products={products} initialProductId={initialProductId} />
    </div>
  );
}
