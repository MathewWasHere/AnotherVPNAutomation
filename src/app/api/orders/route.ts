import { NextRequest, NextResponse } from "next/server";
import { createOrder, listOrders } from "@/lib/orders-store";
import { notifyAdminNewOrder } from "@/lib/telegram";
import {
  isValidIranPhone,
  normalizeIranPhone,
  signToken,
} from "@/lib/auth";
import {
  getResellerById,
  upsertCustomerOnOrder,
} from "@/lib/platform-store";

export async function GET(req: NextRequest) {
  const resellerIdParam = req.nextUrl.searchParams.get("resellerId");
  const orders = await listOrders(
    resellerIdParam === null ? null : resellerIdParam === "all" ? undefined : resellerIdParam
  );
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

    const rawPhone = String(body.customerPhone || body.customerContact || "");
    const phone = normalizeIranPhone(rawPhone);
    if (!isValidIranPhone(phone)) {
      return NextResponse.json(
        { error: "لطفاً شماره موبایل معتبر وارد کنید (مثلاً 09123456789)." },
        { status: 400 }
      );
    }

    const resellerId: string | null = body.resellerId
      ? String(body.resellerId)
      : null;

    const durationMonths = ([1, 2, 3].includes(Number(body.durationMonths))
      ? Number(body.durationMonths)
      : 1) as 1 | 2 | 3;

    let wholesaleToman = 0;
    let resellerSlug: string | undefined;
    let resellerTelegram: { token?: string; chatId?: string } | undefined;
    if (resellerId) {
      const reseller = await getResellerById(resellerId);
      if (reseller) {
        resellerSlug = reseller.slug;
        const unitWholesale =
          reseller.wholesalePrices[String(body.planId)] ?? 250000;
        wholesaleToman = unitWholesale * durationMonths;
        if (reseller.telegramBotToken && reseller.telegramChatId) {
          resellerTelegram = {
            token: reseller.telegramBotToken,
            chatId: reseller.telegramChatId,
          };
        }
      }
    }

    const customer = await upsertCustomerOnOrder({
      phone,
      pin: body.customerPin ? String(body.customerPin).trim() : undefined,
      resellerId,
      referredByCode: body.referralCodeUsed
        ? String(body.referralCodeUsed)
        : undefined,
    });

    const order = await createOrder({
      resellerId,
      customerId: customer.id,
      customerPhone: phone,
      planId: String(body.planId),
      planName: String(body.planName || "دوکاربره نامحدود"),
      trafficLabel: String(body.trafficLabel || "حجم نامحدود"),
      durationMonths,
      amountToman: Number(body.amountToman),
      discountToman: Number(body.discountToman || 0),
      wholesaleToman,
      orderType: body.orderType === "renewal" ? "renewal" : "new",
      isGift: Boolean(body.isGift),
      referralCodeUsed: body.referralCodeUsed
        ? String(body.referralCodeUsed)
        : undefined,
      existingSubCode: body.existingSubCode,
      customerContact: body.customerContact || phone,
      receiptDataUrl: String(body.receiptDataUrl),
    });

    const customerToken = await signToken({
      role: "customer",
      customerId: customer.id,
      phone: customer.phone,
      resellerId,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 60, // 60 days
    });

    const magicLink = resellerSlug
      ? `/s/${resellerSlug}/account?token=${encodeURIComponent(customerToken)}`
      : `/account?token=${encodeURIComponent(customerToken)}`;

    // Await Telegram notification (Super Admin or Reseller's own bot)
    let telegramNotified = false;
    if (!resellerId) {
      const tg = await notifyAdminNewOrder(order);
      telegramNotified = tg.ok;
    } else if (resellerTelegram) {
      const tg = await notifyAdminNewOrder(order, resellerTelegram);
      telegramNotified = tg.ok;
    }

    const res = NextResponse.json(
      { order, customerToken, magicLink, telegramNotified },
      { status: 201 }
    );
    res.cookies.set("pn_customer_token", customerToken, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "خطا در ثبت سفارش. لطفاً دوباره تلاش کنید." },
      { status: 500 }
    );
  }
}
