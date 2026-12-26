import { NextRequest, NextResponse } from "next/server";
import { clearOrderHistory, createOrder, listOrders } from "@/lib/orders-store";
import { notifyAdminNewOrder } from "@/lib/telegram";
import {
  checkRateLimit,
  isValidCustomerHandle,
  normalizeCustomerHandle,
  signToken,
  timingSafeEqualStr,
  verifyToken,
  type ResellerTokenPayload,
} from "@/lib/auth";
import {
  clearResellerWalletHistory,
  getResellerById,
  upsertCustomerOnOrder,
} from "@/lib/platform-store";
import { computePlanWholesale } from "@/lib/plans";
import { getSettings } from "@/lib/settings-store";

export async function GET(req: NextRequest) {
  const settings = await getSettings();
  const adminPassHeader = (req.headers.get("x-admin-password") || "").trim();
  const isSuperAdmin =
    Boolean(adminPassHeader) &&
    timingSafeEqualStr(adminPassHeader, settings.adminPassword);

  if (isSuperAdmin) {
    const resellerIdParam = req.nextUrl.searchParams.get("resellerId");
    const orders = await listOrders(
      resellerIdParam === null
        ? null
        : resellerIdParam === "all"
        ? undefined
        : resellerIdParam
    );
    return NextResponse.json({ orders });
  }

  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const cookieToken = req.cookies.get("pn_reseller_token")?.value;
  const resellerPayload = await verifyToken<ResellerTokenPayload>(
    bearer || cookieToken,
    "reseller"
  );
  if (resellerPayload) {
    const orders = await listOrders(resellerPayload.resellerId);
    return NextResponse.json({ orders });
  }

  return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
}

export async function DELETE(req: NextRequest) {
  const settings = await getSettings();
  const adminPassHeader = (req.headers.get("x-admin-password") || "").trim();
  const isSuperAdmin =
    Boolean(adminPassHeader) &&
    timingSafeEqualStr(adminPassHeader, settings.adminPassword);

  if (!isSuperAdmin) {
    return NextResponse.json(
      { error: "فقط سوپر ادمین مجاز به ریست تاریخچه است." },
      { status: 401 }
    );
  }

  const resellerIdParam = req.nextUrl.searchParams.get("resellerId");
  const targetResellerId = resellerIdParam ? resellerIdParam.trim() : null;
  const removedOrders = await clearOrderHistory(targetResellerId);
  let removedTx = 0;
  if (targetResellerId) {
    removedTx = await clearResellerWalletHistory(targetResellerId);
  }

  return NextResponse.json({ ok: true, removedOrders, removedTx });
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rl = await checkRateLimit(`order_create:${ip}`, 20, 900);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تعداد درخواست‌ها زیاد است؛ لطفاً چند دقیقه دیگر تلاش کنید." },
        { status: 429 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "درخواست ارسال عکس ناقص بود؛ لطفاً دوباره تلاش کنید." },
        { status: 400 }
      );
    }

    if (!body?.planId || !body?.receiptDataUrl || !body?.amountToman) {
      return NextResponse.json(
        { error: "اطلاعات سفارش ناقص است." },
        { status: 400 }
      );
    }

    const receiptStr = String(body.receiptDataUrl);
    if (!receiptStr.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "فرمت تصویر فیش معتبر نیست؛ لطفاً اسکرین‌شات JPG یا PNG بفرستید." },
        { status: 400 }
      );
    }
    if (receiptStr.length > 2.8 * 1024 * 1024) {
      return NextResponse.json(
        { error: "حجم عکس بیش از حد مجاز است؛ لطفاً اسکرین‌شات فیش را ارسال کنید." },
        { status: 413 }
      );
    }

    const rawHandle = String(
      body.customerHandle || body.customerPhone || body.customerContact || ""
    );
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const handle = rawHandle.trim()
      ? normalizeCustomerHandle(rawHandle)
      : `at_${randomSuffix}`;
    if (!isValidCustomerHandle(handle)) {
      return NextResponse.json(
        { error: "شناسه ورود باید حداقل ۳ کاراکتر باشد." },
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
      if (!reseller || !reseller.isActive) {
        return NextResponse.json(
          { error: "این فروشگاه در حال حاضر غیرفعال است." },
          { status: 403 }
        );
      }
      resellerSlug = reseller.slug;
      const matchedPlan = reseller.retailPlans.find(
        (p) => p.id === String(body.planId)
      );
      const unitWholesale = computePlanWholesale(
        { id: String(body.planId), dataLimitGB: matchedPlan?.dataLimitGB ?? 0 },
        reseller.wholesalePrices
      );
      wholesaleToman = unitWholesale * durationMonths;
      if (reseller.telegramBotToken && reseller.telegramChatId) {
        resellerTelegram = {
          token: reseller.telegramBotToken,
          chatId: reseller.telegramChatId,
        };
      }
    }

    const customer = await upsertCustomerOnOrder({
      phone: handle,
      pin: body.customerPin ? String(body.customerPin).trim() : undefined,
      resellerId,
      referredByCode: body.referralCodeUsed
        ? String(body.referralCodeUsed)
        : undefined,
    });

    const order = await createOrder({
      resellerId,
      customerId: customer.id,
      customerPhone: handle,
      planId: String(body.planId),
      planName: String(body.planName || "پرو"),
      trafficLabel: String(body.trafficLabel || "بینهایت"),
      durationMonths,
      amountToman: Number(body.amountToman),
      discountToman: Number(body.discountToman || 0),
      wholesaleToman,
      orderType: body.orderType === "renewal" ? "renewal" : "new",
      isGift: Boolean(body.isGift),
      referralCodeUsed: body.referralCodeUsed
        ? String(body.referralCodeUsed)
        : undefined,
      existingSubCode: body.existingSubCode ? String(body.existingSubCode) : undefined,
      customerContact: String(body.customerContact || handle),
      receiptDataUrl: receiptStr,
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

    // Send Telegram notification in background via waitUntil on Cloudflare Workers
    // so mobile Safari/LTE clients get an instant <150ms response without timeout/Load failed.
    const notifyPromise = !resellerId
      ? notifyAdminNewOrder(order)
      : resellerTelegram
      ? notifyAdminNewOrder(order, resellerTelegram)
      : Promise.resolve({ ok: false });

    let telegramNotified = false;
    let scheduledBackground = false;
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const cfCtx = await getCloudflareContext({ async: true });
      if (cfCtx?.ctx && typeof cfCtx.ctx.waitUntil === "function") {
        cfCtx.ctx.waitUntil(notifyPromise.catch(() => {}));
        scheduledBackground = true;
        telegramNotified = true;
      }
    } catch {
      // Local Node dev fallback
    }
    if (!scheduledBackground) {
      const tg = await notifyPromise;
      telegramNotified = tg.ok;
    }

    // Strip heavy base64 receiptDataUrl from response so mobile clients don't re-download it
    const responseOrder = {
      ...order,
      receiptDataUrl: `/api/orders/${order.id}/receipt`,
    };
    const res = NextResponse.json(
      { order: responseOrder, customerToken, magicLink, telegramNotified },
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
