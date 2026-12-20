import type { Metadata } from "next";
import { Suspense } from "react";
import { PreordersDashboard } from "@/components/PreordersDashboard";
import { DashboardSkeleton } from "@/components/Skeletons";

export const metadata: Metadata = {
  title: "Preorder campaigns",
  description: "Monitor live, scheduled and ended preorder campaigns with real-time KPIs, search and inline status control.",
  alternates: { canonical: "/preorders" },
};

export default function PreordersPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <PreordersDashboard />
    </Suspense>
  );
}
