import { NextRequest, NextResponse } from "next/server";
import {
  isValidIranPhone,
  normalizeIranPhone,
  signToken,
} from "@/lib/auth";
import { authenticateCustomer } from "@/lib/platform-store";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      pin?: string;
      resellerId?: string | null;
    };
    const phone = normalizeIranPhone(body.phone || "");
    const pin = (body.pin || "").trim();
    const resellerId = body.resellerId ? String(body.resellerId) : null;

    if (!isValidIranPhone(phone) || !/^\d{4}$/.test(pin)) {
      return NextResponse.json(
        { error: "شماره موبایل یا پین ۴ رقمی معتبر نیست." },
        { status: 400 }
      );
    }

    const customer = await authenticateCustomer(phone, pin, resellerId);
    if (!customer) {
      return NextResponse.json(
        { error: "شماره موبایل یا پین ۴ رقمی اشتباه است." },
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
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
