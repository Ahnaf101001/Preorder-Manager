import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersManager } from "@/components/OrdersManager";
import { DashboardSkeleton } from "@/components/Skeletons";

export const metadata: Metadata = {
  title: "Orders",
  robots: { index: false },
};

export default function OrdersPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OrdersManager />
    </Suspense>
  );
}
