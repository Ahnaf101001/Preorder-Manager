import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PreorderForm } from "@/components/PreorderForm";
import { getPreorder } from "@/lib/preorders";

type Props = { params: Promise<{ id: string }> };

async function load(rawId: string) {
  if (!/^\d{1,15}$/.test(rawId)) return null;
  return getPreorder(Number(rawId));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const preorder = await load(id).catch(() => null);
  return {
    title: preorder ? `Edit · ${preorder.name}` : "Preorder not found",
    robots: { index: false },
  };
}

export default async function EditPreorderPage({ params }: Props) {
  const { id } = await params;
  const preorder = await load(id);
  if (!preorder) notFound();

  // `key` resets form state if the user navigates between two edit pages.
  return <PreorderForm key={`${preorder.id}-${preorder.updated_at}`} initial={preorder} />;
}
