import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type ResellerTokenPayload } from "@/lib/auth";
import { getResellerById, updateReseller } from "@/lib/platform-store";
import type { ManagedPlan } from "@/lib/settings-store";
import { computePlanWholesale, type AccentTheme } from "@/lib/plans";
import type { ResellerThemeConfig } from "@/lib/themes";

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
  if (!reseller.isActive) {
    return NextResponse.json({ error: "حساب نمایندگی مسدود است" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      brandName?: string;
      logoDataUrl?: string;
      accentTheme?: AccentTheme;
      themeConfig?: ResellerThemeConfig;
      cardNumber?: string;
      cardHolder?: string;
      whatsappUrl?: string;
      telegramSupportUrl?: string;
      baleSupportUrl?: string;
      telegramBotToken?: string;
      telegramChatId?: string;
      approvalEtaText?: string;
      trialEnabled?: boolean;
      retailPlans?: ManagedPlan[];
    };

    // Validate retail_price >= wholesale floor (supports custom reseller plans like 20GB)
    if (Array.isArray(body.retailPlans)) {
      if (body.retailPlans.length === 0) {
        return NextResponse.json(
          { error: "حداقل یک پلن باید وجود داشته باشد." },
          { status: 400 }
        );
      }
      for (const plan of body.retailPlans) {
        const minWholesale = computePlanWholesale(plan, reseller.wholesalePrices);
        if (plan.monthlyPrice < minWholesale) {
          return NextResponse.json(
            {
              error: `قیمت پلن «${plan.name}» نمی‌تواند کمتر از کف عمده (${minWholesale.toLocaleString()} تومان) باشد.`,
            },
            { status: 400 }
          );
        }
      }
    }

    const updated = await updateReseller(reseller.id, {
      brandName: body.brandName?.trim() || reseller.brandName,
      logoDataUrl:
        body.logoDataUrl !== undefined ? body.logoDataUrl : reseller.logoDataUrl,
      accentTheme:
        body.themeConfig?.accentTheme || body.accentTheme || reseller.accentTheme,
      themeConfig: body.themeConfig ?? reseller.themeConfig,
      cardNumber: body.cardNumber?.replace(/\D/g, "") || reseller.cardNumber,
      cardHolder: body.cardHolder?.trim() || reseller.cardHolder,
      whatsappUrl:
        body.whatsappUrl !== undefined
          ? body.whatsappUrl.trim()
          : reseller.whatsappUrl,
      telegramSupportUrl:
        body.telegramSupportUrl !== undefined
          ? body.telegramSupportUrl.trim()
          : reseller.telegramSupportUrl,
      baleSupportUrl:
        body.baleSupportUrl !== undefined
          ? body.baleSupportUrl.trim()
          : reseller.baleSupportUrl,
      telegramBotToken:
        body.telegramBotToken !== undefined
          ? body.telegramBotToken.trim()
          : reseller.telegramBotToken,
      telegramChatId:
        body.telegramChatId !== undefined
          ? body.telegramChatId.trim()
          : reseller.telegramChatId,
      approvalEtaText:
        body.approvalEtaText !== undefined
          ? body.approvalEtaText.trim() || "زیر ۲ دقیقه"
          : reseller.approvalEtaText,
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

    // Auto-register Telegram webhook if bot token is set
    if (updated.telegramBotToken) {
      const webhookUrl = `${req.nextUrl.origin}/api/telegram/webhook/${updated.id}`;
      try {
        await fetch(
          `https://api.telegram.org/bot${updated.telegramBotToken}/setWebhook`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: webhookUrl,
              allowed_updates: ["callback_query", "message"],
            }),
          }
        );
      } catch {
        // Non-blocking
      }
    }

    const { passwordHash: _ph, ...safe } = updated;
    return NextResponse.json({ reseller: safe });
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
