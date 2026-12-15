import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/settings-store";
import { createReseller, listResellers } from "@/lib/platform-store";
import { listOrders } from "@/lib/orders-store";

async function checkSuperAdmin(req: NextRequest): Promise<boolean> {
  const pass = req.headers.get("x-admin-password");
  const settings = await getSettings();
  return Boolean(pass && pass === settings.adminPassword);
}

export async function GET(req: NextRequest) {
  if (!(await checkSuperAdmin(req))) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }
  const [resellers, allOrders] = await Promise.all([
    listResellers(),
    listOrders(undefined),
  ]);

  const enriched = resellers.map((r) => {
    const rOrders = allOrders.filter((o) => o.resellerId === r.id);
    const approved = rOrders.filter((o) => o.status === "approved");
    const totalRetail = approved.reduce((s, o) => s + o.amountToman, 0);
    const totalWholesale = approved.reduce(
      (s, o) => s + (o.wholesaleToman ?? 0),
      0
    );
    const { passwordHash: _ph, ...safe } = r;
    return {
      ...safe,
      stats: {
        ordersCount: rOrders.length,
        pendingCount: rOrders.filter((o) => o.status === "pending").length,
        totalRetail,
        totalWholesale,
      },
    };
  });

  return NextResponse.json({ resellers: enriched });
}

export async function POST(req: NextRequest) {
  if (!(await checkSuperAdmin(req))) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }
  try {
    const body = await req.json();
    if (!body?.slug || !body?.username || !body?.password || !body?.brandName) {
      return NextResponse.json(
        { error: "لطفاً نام برند، slug، نام کاربری و رمز عبور را وارد کنید." },
        { status: 400 }
      );
    }
    const created = await createReseller({
      slug: String(body.slug),
      username: String(body.username),
      password: String(body.password),
      brandName: String(body.brandName),
      accentTheme: body.accentTheme,
      cardNumber: body.cardNumber,
      cardHolder: body.cardHolder,
      whatsappUrl: body.whatsappUrl,
      initialWallet: Number(body.initialWallet || 0),
      wholesalePrices: body.wholesalePrices,
    });
    const { passwordHash: _ph, ...safe } = created;
    return NextResponse.json({ reseller: safe }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در ساخت نماینده" },
      { status: 400 }
    );
  }
}
