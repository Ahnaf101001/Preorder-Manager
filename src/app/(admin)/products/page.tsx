import type { Metadata } from "next";
import { ProductsManager } from "@/components/ProductsManager";
import { listCampaignOptions, listProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Products",
  robots: { index: false },
};

export default async function ProductsPage() {
  const settings = await getSettings();
  const [products, campaigns] = await Promise.all([listProducts(settings.depositPercent), listCampaignOptions()]);
  return <ProductsManager products={products} campaigns={campaigns} />;
}
