import { NextRequest, NextResponse } from "next/server";
import { getOrderById, updateOrderStatus } from "@/lib/orders-store";
import { provisionPasarguardUser } from "@/lib/pasarguard";
import { notifyAdminOrderApproved } from "@/lib/telegram";
import {
  creditReferralReward,
  deductResellerWalletForOrder,
  getResellerById,
} from "@/lib/platform-store";
import { getSettings } from "@/lib/settings-store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await getOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
  }
  return NextResponse.json({ order });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json();
    const action = body?.action;
    if (action !== "approve" && action !== "reject") {
      return NextResponse.json({ error: "عملیات نامعتبر است" }, { status: 400 });
    }

    const existing = await getOrderById(id);
    if (!existing) {
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
    }

    let pasarguardSubUrl: string | undefined;
    let pasarguardUsername: string | undefined;
    let panelSynced = false;

    if (action === "approve" && existing.status !== "approved") {
      let resellerSlug: string | undefined;
      if (existing.resellerId) {
        const reseller = await getResellerById(existing.resellerId);
        resellerSlug = reseller?.slug;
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
        }
      }

      const pg = await provisionPasarguardUser(existing, resellerSlug);
      panelSynced = pg.synced;
      pasarguardSubUrl = pg.subscriptionUrl;
      pasarguardUsername = pg.username;

      if (existing.referralCodeUsed) {
        const settings = await getSettings();
        await creditReferralReward(
          existing.referralCodeUsed,
          settings.referral?.bonusDays ?? 15
        );
      }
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

    if (action === "approve" && !existing.resellerId) {
      await notifyAdminOrderApproved(updated);
    }

    return NextResponse.json({ order: updated, panelSynced });
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
