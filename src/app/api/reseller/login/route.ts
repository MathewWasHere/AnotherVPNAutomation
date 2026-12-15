import { NextRequest, NextResponse } from "next/server";
import { signToken } from "@/lib/auth";
import { authenticateReseller } from "@/lib/platform-store";

export async function POST(req: NextRequest) {
  try {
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
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
