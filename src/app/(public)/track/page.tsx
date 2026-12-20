import type { Metadata } from "next";
import { TrackLookup } from "@/components/TrackLookup";

export const metadata: Metadata = {
  title: "Track your preorder",
  description: "Check the status, payment and estimated ship date of your preorder.",
  alternates: { canonical: "/track" },
};

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.ref) ? sp.ref[0] : sp.ref;
  const initialReference = (raw ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 20);

  return (
    <div className="space-y-8">
      <div className="animate-fade-in">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">Order status</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Track your preorder</h1>
        <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
          Use the confirmation code from your order email together with the email address or phone number you ordered with.
        </p>
      </div>
      <TrackLookup initialReference={initialReference} />
    </div>
  );
}
