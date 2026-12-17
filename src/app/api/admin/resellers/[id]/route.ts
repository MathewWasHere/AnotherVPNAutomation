import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/settings-store";
import {
  deleteReseller,
  getResellerById,
  listCustomersByReseller,
  listWalletTransactions,
  updateReseller,
} from "@/lib/platform-store";
import { listOrders } from "@/lib/orders-store";

async function checkSuperAdmin(req: NextRequest): Promise<boolean> {
  const pass = req.headers.get("x-admin-password");
  const settings = await getSettings();
  return Boolean(pass && pass === settings.adminPassword);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await checkSuperAdmin(req))) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }
  const { id } = await context.params;
  const reseller = await getResellerById(id);
  if (!reseller) {
    return NextResponse.json({ error: "نماینده یافت نشد" }, { status: 404 });
  }

  const [orders, customers, transactions] = await Promise.all([
    listOrders(reseller.id),
    listCustomersByReseller(reseller.id),
    listWalletTransactions(reseller.id),
  ]);

  const approved = orders.filter((o) => o.status === "approved");
  const totalRetailVolume = approved.reduce((s, o) => s + o.amountToman, 0);
  const totalWholesalePaid = approved.reduce(
    (s, o) => s + (o.wholesaleToman ?? 0),
    0
  );

  const { passwordHash: _ph, ...safe } = reseller;
  return NextResponse.json({
    reseller: safe,
    orders,
    customers: customers.map(({ pinHash: _p, ...c }) => c),
    transactions,
    totals: {
      totalRetailVolume,
      totalWholesalePaid,
      approvedCount: approved.length,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await checkSuperAdmin(req))) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }
  const { id } = await context.params;
  const body = await req.json();
  const updated = await updateReseller(id, {
    isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
    wholesalePrices: body.wholesalePrices,
    brandName: body.brandName,
    newPassword: body.newPassword,
  });
  if (!updated) {
    return NextResponse.json({ error: "نماینده یافت نشد" }, { status: 404 });
  }
  const { passwordHash: _ph, ...safe } = updated;
  return NextResponse.json({ reseller: safe });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await checkSuperAdmin(req))) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }
  const { id } = await context.params;
  const ok = await deleteReseller(id);
  if (!ok) {
    return NextResponse.json({ error: "نماینده یافت نشد" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
