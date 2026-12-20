import type { Metadata } from "next";
import { AdminOrderForm } from "@/components/AdminOrderForm";
import { listProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "New preorder",
  robots: { index: false },
};

export default async function NewOrderPage() {
  const settings = await getSettings();
  const products = await listProducts(settings.depositPercent, { activeOnly: true });
  return <AdminOrderForm products={products} />;
}
