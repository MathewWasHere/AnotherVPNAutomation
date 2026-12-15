import { notFound } from "next/navigation";
import { getOrderById } from "@/lib/orders-store";
import { SubscriptionView } from "@/components/SubscriptionView";

export const dynamic = "force-dynamic";

export default async function ResellerOrderStatusPage({
  params,
}: {
  params: Promise<{ slug: string; code: string }>;
}) {
  const { code } = await params;
  const order = await getOrderById(code);
  if (!order) notFound();
  return <SubscriptionView order={order} />;
}
