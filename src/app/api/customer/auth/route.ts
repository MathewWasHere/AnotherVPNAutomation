import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  isValidCustomerHandle,
  normalizeCustomerHandle,
  signToken,
} from "@/lib/auth";
import { authenticateCustomer } from "@/lib/platform-store";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rl = await checkRateLimit(`cust_auth:${ip}`, 15, 900);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تعداد تلاش‌ها زیاد است؛ چند دقیقه دیگر امتحان کنید." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      phone?: string;
      handle?: string;
      pin?: string;
      resellerId?: string | null;
    };
    const handle = normalizeCustomerHandle(body.handle || body.phone || "");
    const pin = (body.pin || "").trim();
    const resellerId = body.resellerId ? String(body.resellerId) : null;

    if (!isValidCustomerHandle(handle) || !/^\d{4}$/.test(pin)) {
      return NextResponse.json(
        { error: "شناسه ورود یا پین ۴ رقمی معتبر نیست." },
        { status: 400 }
      );
    }

    const customer = await authenticateCustomer(handle, pin, resellerId);
    if (!customer) {
      return NextResponse.json(
        { error: "شناسه ورود یا پین ۴ رقمی اشتباه است." },
        { status: 401 }
      );
    }

    const token = await signToken({
      role: "customer",
      customerId: customer.id,
      phone: customer.phone,
      resellerId,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 60,
    });

    const res = NextResponse.json({
      token,
      customer: {
        id: customer.id,
        phone: customer.phone,
        referralCode: customer.referralCode,
        bonusDaysEarned: customer.bonusDaysEarned,
        invitedCount: customer.invitedCount,
      },
    });
    res.cookies.set("pn_customer_token", token, {
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
