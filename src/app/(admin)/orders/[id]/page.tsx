import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderDetailView } from "@/components/OrderDetailView";
import { getOrder } from "@/lib/orders";

type Props = { params: Promise<{ id: string }> };

async function load(rawId: string) {
  if (!/^\d{1,15}$/.test(rawId)) return null;
  return getOrder(Number(rawId));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const order = await load((await params).id).catch(() => null);
  return { title: order ? `Order ${order.reference}` : "Order not found", robots: { index: false } };
}

export default async function OrderDetailPage({ params }: Props) {
  const order = await load((await params).id);
  if (!order) notFound();
  return <OrderDetailView key={order.id} initial={order} />;
}
