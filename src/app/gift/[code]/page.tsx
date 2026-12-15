import { notFound } from "next/navigation";
import { getOrderByGiftCode } from "@/lib/orders-store";
import { GiftRevealClient } from "@/components/GiftRevealClient";

export const dynamic = "force-dynamic";

export default async function GiftPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const order = await getOrderByGiftCode(code);
  if (!order) notFound();

  return (
    <GiftRevealClient
      giftCode={order.giftCode || code}
      planName={order.planName}
      trafficLabel={order.trafficLabel}
      durationMonths={order.durationMonths}
      status={order.status}
      subscriptionUrl={order.status === "approved" ? order.subscriptionUrl ?? null : null}
    />
  );
}
