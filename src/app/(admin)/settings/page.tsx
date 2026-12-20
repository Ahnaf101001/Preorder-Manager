import type { Metadata } from "next";
import { PageHeader } from "@/components/commerce-ui";
import { SettingsForm } from "@/components/SettingsForm";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false },
};

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Configuration" title="Settings" description="Store details, pricing defaults and a live system health check." />
      <SettingsForm />
    </div>
  );
}
