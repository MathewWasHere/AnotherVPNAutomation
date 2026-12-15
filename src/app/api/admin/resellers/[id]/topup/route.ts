import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/settings-store";
import { topUpResellerWallet } from "@/lib/platform-store";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const pass = req.headers.get("x-admin-password");
  const settings = await getSettings();
  if (!pass || pass !== settings.adminPassword) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as { amount?: number; note?: string };
  const amount = Number(body.amount || 0);
  if (!Number.isFinite(amount) || amount === 0) {
    return NextResponse.json({ error: "مبلغ نامعتبر است" }, { status: 400 });
  }

  const result = await topUpResellerWallet(
    id,
    amount,
    body.note || "شارژ کیف پول توسط مدیریت"
  );
  if (!result) {
    return NextResponse.json({ error: "نماینده یافت نشد" }, { status: 404 });
  }

  const { passwordHash: _ph, ...safeReseller } = result.reseller;
  return NextResponse.json({
    reseller: safeReseller,
    transaction: result.tx,
  });
}
