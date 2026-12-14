import { NextRequest, NextResponse } from "next/server";
import { getOrderById, updateOrderStatus } from "@/lib/orders-store";
import { provisionPasarguardUser } from "@/lib/pasarguard";
import { notifyAdminOrderApproved } from "@/lib/telegram";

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
    let panelSynced = false;

    if (action === "approve") {
      const pg = await provisionPasarguardUser(existing);
      panelSynced = pg.synced;
      pasarguardSubUrl = pg.subscriptionUrl;
    }

    const updated = await updateOrderStatus(
      id,
      action,
      body?.rejectionReason,
      pasarguardSubUrl
    );
    if (!updated) {
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
    }

    if (action === "approve") {
      void notifyAdminOrderApproved(updated);
    }

    return NextResponse.json({ order: updated, panelSynced });
  } catch {
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
