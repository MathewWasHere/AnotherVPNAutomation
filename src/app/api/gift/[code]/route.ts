import { NextRequest, NextResponse } from "next/server";
import { getOrderByGiftCode } from "@/lib/orders-store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const order = await getOrderByGiftCode(code);
  if (!order) {
    return NextResponse.json({ error: "هدیه یافت نشد" }, { status: 404 });
  }
  return NextResponse.json({
    gift: {
      giftCode: order.giftCode,
      orderCode: order.orderCode,
      planName: order.planName,
      trafficLabel: order.trafficLabel,
      durationMonths: order.durationMonths,
      status: order.status,
      subscriptionUrl: order.status === "approved" ? order.subscriptionUrl : null,
    },
  });
}
