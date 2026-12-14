import { NextRequest, NextResponse } from "next/server";
import { createOrder, listOrders } from "@/lib/orders-store";
import { notifyAdminNewOrder } from "@/lib/telegram";

export async function GET() {
  const orders = await listOrders();
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.planId || !body?.receiptDataUrl || !body?.amountToman) {
      return NextResponse.json(
        { error: "اطلاعات سفارش ناقص است." },
        { status: 400 }
      );
    }

    const order = await createOrder({
      planId: String(body.planId),
      planName: String(body.planName || "پرو"),
      trafficLabel: String(body.trafficLabel || "۱۰۰ گیگابایت"),
      durationMonths: ([1, 2, 3].includes(Number(body.durationMonths))
        ? Number(body.durationMonths)
        : 1) as 1 | 2 | 3,
      amountToman: Number(body.amountToman),
      discountToman: Number(body.discountToman || 0),
      orderType: body.orderType === "renewal" ? "renewal" : "new",
      existingSubCode: body.existingSubCode,
      customerContact: body.customerContact,
      receiptDataUrl: String(body.receiptDataUrl),
    });

    // Fire-and-forget Telegram notification to admin
    void notifyAdminNewOrder(order);

    return NextResponse.json({ order }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "خطا در ثبت سفارش. لطفاً دوباره تلاش کنید." },
      { status: 500 }
    );
  }
}
