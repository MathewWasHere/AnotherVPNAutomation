import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type ResellerTokenPayload } from "@/lib/auth";
import { getResellerById, updateReseller } from "@/lib/platform-store";
import type { ManagedPlan } from "@/lib/settings-store";
import type { AccentTheme } from "@/lib/plans";

export async function PATCH(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const cookieToken = req.cookies.get("pn_reseller_token")?.value;
  const payload = await verifyToken<ResellerTokenPayload>(
    bearer || cookieToken,
    "reseller"
  );
  if (!payload) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }

  const reseller = await getResellerById(payload.resellerId);
  if (!reseller) {
    return NextResponse.json({ error: "نماینده یافت نشد" }, { status: 404 });
  }

  try {
    const body = (await req.json()) as {
      brandName?: string;
      accentTheme?: AccentTheme;
      cardNumber?: string;
      cardHolder?: string;
      whatsappUrl?: string;
      trialEnabled?: boolean;
      retailPlans?: ManagedPlan[];
    };

    // Validate retail_price >= wholesale_price
    if (Array.isArray(body.retailPlans)) {
      for (const plan of body.retailPlans) {
        const minWholesale = reseller.wholesalePrices[plan.id] ?? 0;
        if (plan.monthlyPrice < minWholesale) {
          return NextResponse.json(
            {
              error: `قیمت پلن «${plan.name}» نمی‌تواند کمتر از قیمت عمده (${minWholesale.toLocaleString()} تومان) باشد.`,
            },
            { status: 400 }
          );
        }
      }
    }

    const updated = await updateReseller(reseller.id, {
      brandName: body.brandName?.trim() || reseller.brandName,
      accentTheme: body.accentTheme || reseller.accentTheme,
      cardNumber: body.cardNumber?.replace(/\D/g, "") || reseller.cardNumber,
      cardHolder: body.cardHolder?.trim() || reseller.cardHolder,
      whatsappUrl:
        body.whatsappUrl !== undefined
          ? body.whatsappUrl.trim()
          : reseller.whatsappUrl,
      trialEnabled:
        typeof body.trialEnabled === "boolean"
          ? body.trialEnabled
          : reseller.trialEnabled,
      retailPlans: Array.isArray(body.retailPlans)
        ? body.retailPlans
        : reseller.retailPlans,
    });

    if (!updated) {
      return NextResponse.json({ error: "خطا در ذخیره" }, { status: 500 });
    }
    const { passwordHash: _ph, ...safe } = updated;
    return NextResponse.json({ reseller: safe });
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
