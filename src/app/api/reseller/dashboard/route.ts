import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type ResellerTokenPayload } from "@/lib/auth";
import {
  getResellerById,
  listCustomersByReseller,
  listWalletTransactions,
} from "@/lib/platform-store";
import { listOrders } from "@/lib/orders-store";
import { computeLiveStatusFromOrder, isMockMode } from "@/lib/pasarguard";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const cookieToken = req.cookies.get("pn_reseller_token")?.value;
  const rawToken = bearer || cookieToken;

  const payload = await verifyToken<ResellerTokenPayload>(rawToken, "reseller");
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

  const [orders, customers, transactions, mock] = await Promise.all([
    listOrders(reseller.id),
    listCustomersByReseller(reseller.id),
    listWalletTransactions(reseller.id),
    isMockMode(),
  ]);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const approvedThisMonth = orders.filter(
    (o) =>
      o.status === "approved" && new Date(o.createdAt).getTime() >= monthStart
  );
  const netProfitThisMonth = approvedThisMonth.reduce(
    (sum, o) => sum + Math.max(0, o.amountToman - (o.wholesaleToman ?? 0)),
    0
  );

  const enrichedCustomers = customers.map((c) => {
    const custApproved = orders.filter(
      (o) =>
        o.status === "approved" &&
        (o.customerId === c.id || o.customerPhone === c.phone)
    );
    const latest = custApproved[0];
    const live = latest ? computeLiveStatusFromOrder(latest, mock) : null;
    return {
      id: c.id,
      phone: c.phone,
      referralCode: c.referralCode,
      invitedCount: c.invitedCount,
      bonusDaysEarned: c.bonusDaysEarned,
      latestPlanName: live?.planName || null,
      remainingDays: live?.remainingDays ?? null,
      status: live?.status ?? null,
      statusLabel: live?.statusLabel ?? "بدون اشتراک",
    };
  });

  const { passwordHash: _ph, ...safeReseller } = reseller;

  return NextResponse.json({
    reseller: safeReseller,
    kpis: {
      netProfitThisMonth,
      walletBalance: reseller.walletBalance,
      pendingOrdersCount: orders.filter((o) => o.status === "pending").length,
      activeCustomersCount: enrichedCustomers.filter(
        (c) => c.status === "active" || c.status === "expiring"
      ).length,
    },
    orders,
    customers: enrichedCustomers,
    transactions,
  });
}
