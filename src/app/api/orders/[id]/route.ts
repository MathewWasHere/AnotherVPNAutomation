import { NextRequest, NextResponse } from "next/server";
import { getOrderById, updateOrderStatus } from "@/lib/orders-store";
import { provisionPasarguardUser } from "@/lib/pasarguard";
import { notifyAdminOrderApproved, notifySuperAdminResellerSale } from "@/lib/telegram";
import {
  creditReferralReward,
  deductResellerWalletForOrder,
  getResellerById,
} from "@/lib/platform-store";
import { getSettings } from "@/lib/settings-store";
import { toPersianDigits } from "@/lib/format";
import {
  timingSafeEqualStr,
  verifyToken,
  type ResellerTokenPayload,
} from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await getOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
  }
  const { receiptDataUrl: _omitReceipt, ...publicOrder } = order;
  return NextResponse.json(
    {
      order: {
        ...publicOrder,
        receiptDataUrl: "",
      },
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const existing = await getOrderById(id);
    if (!existing) {
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
    }

    // Strict Authorization: Super Admin password OR matching active Reseller token
    const settings = await getSettings();
    const adminPassHeader = (req.headers.get("x-admin-password") || "").trim();
    const isSuperAdmin =
      Boolean(adminPassHeader) &&
      timingSafeEqualStr(adminPassHeader, settings.adminPassword);

    if (!isSuperAdmin) {
      const authHeader = req.headers.get("authorization");
      const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
      const cookieToken = req.cookies.get("pn_reseller_token")?.value;
      const resellerPayload = await verifyToken<ResellerTokenPayload>(
        bearer || cookieToken,
        "reseller"
      );

      if (
        !resellerPayload ||
        !existing.resellerId ||
        resellerPayload.resellerId !== existing.resellerId
      ) {
        return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
      }

      const ownerReseller = await getResellerById(resellerPayload.resellerId);
      if (!ownerReseller || !ownerReseller.isActive) {
        return NextResponse.json(
          { error: "حساب نمایندگی غیرفعال است" },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    const action = body?.action;
    if (action !== "approve" && action !== "reject") {
      return NextResponse.json({ error: "عملیات نامعتبر است" }, { status: 400 });
    }

    let pasarguardSubUrl: string | undefined;
    let pasarguardUsername: string | undefined;
    let panelSynced = false;

    let resellerBrandForNotice: string | undefined;
    let resellerBalanceAfter: number | undefined;

    if (action === "approve" && existing.status !== "approved") {
      let resellerSlug: string | undefined;
      if (existing.resellerId) {
        const reseller = await getResellerById(existing.resellerId);
        resellerSlug = reseller?.slug;
        resellerBrandForNotice = reseller?.brandName;
        resellerBalanceAfter = reseller?.walletBalance;
        const wholesale = existing.wholesaleToman ?? 0;
        if (wholesale > 0) {
          const deduction = await deductResellerWalletForOrder(
            existing.resellerId,
            wholesale,
            existing.id,
            existing.orderCode
          );
          if (!deduction.ok) {
            return NextResponse.json(
              { error: deduction.error || "موجودی کیف پول کافی نیست" },
              { status: 400 }
            );
          }
          resellerBalanceAfter = deduction.balanceAfter;
        }
      }

      const pg = await provisionPasarguardUser(existing, resellerSlug);
      panelSynced = pg.synced;
      pasarguardSubUrl = pg.subscriptionUrl;
      pasarguardUsername = pg.username;
    }

    const updated = await updateOrderStatus(
      id,
      action,
      body?.rejectionReason,
      pasarguardSubUrl,
      pasarguardUsername
    );
    if (!updated) {
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
    }

    let referralNote: string | undefined;
    if (action === "approve" && existing.status !== "approved" && existing.referralCodeUsed) {
      const refRes = await creditReferralReward(
        existing.referralCodeUsed,
        settings.referral?.bonusDays ?? 15
      );
      if (refRes.credited) {
        referralNote = refRes.panelExtended && refRes.inviterUsername
          ? `🎁 رفرال: +${toPersianDigits(refRes.bonusDays)} روز به اشتراک <code>${refRes.inviterUsername}</code> اضافه شد`
          : `🎁 رفرال: کد <code>${existing.referralCodeUsed}</code> ثبت شد${refRes.error ? ` (${refRes.error})` : ""}`;
      }
    }

    if (action === "approve") {
      if (!existing.resellerId) {
        await notifyAdminOrderApproved(updated, undefined, referralNote);
      } else if (resellerBrandForNotice) {
        await notifySuperAdminResellerSale(
          updated,
          resellerBrandForNotice,
          resellerBalanceAfter
        );
      }
    }

    return NextResponse.json({ order: updated, panelSynced });
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
