import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, signToken } from "@/lib/auth";
import { authenticateReseller } from "@/lib/platform-store";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rl = await checkRateLimit(`reseller_login:${ip}`, 12, 900);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تعداد تلاش‌ها زیاد است؛ چند دقیقه دیگر امتحان کنید." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { username?: string; password?: string };
    const reseller = await authenticateReseller(
      body.username || "",
      body.password || ""
    );
    if (!reseller) {
      return NextResponse.json(
        { error: "نام کاربری یا رمز عبور اشتباه است یا حساب غیرفعال است." },
        { status: 401 }
      );
    }

    const token = await signToken({
      role: "reseller",
      resellerId: reseller.id,
      slug: reseller.slug,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
    });

    const res = NextResponse.json({
      token,
      reseller: {
        id: reseller.id,
        slug: reseller.slug,
        brandName: reseller.brandName,
      },
    });
    res.cookies.set("pn_reseller_token", token, {
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
