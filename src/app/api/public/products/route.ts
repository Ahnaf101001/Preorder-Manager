import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { listProducts, toPublicProduct } from "@/lib/products";
import { readSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Public catalog for the customer portal — active products only, no internals. */
export const GET = withErrorHandling(async () => {
  const settings = await readSettings();
  const products = await listProducts(settings.depositPercent, { activeOnly: true });
  return NextResponse.json({
    store: { name: settings.storeName, currency: settings.currency },
    products: products.map(toPublicProduct),
  });
});
