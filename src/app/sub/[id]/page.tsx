import { notFound } from "next/navigation";
import { getOrderById } from "@/lib/orders-store";
import { SubscriptionView } from "@/components/SubscriptionView";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getOrderById(id);
  if (!order) {
    notFound();
  }
  return <SubscriptionView order={order} />;
}
