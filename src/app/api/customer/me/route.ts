import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type CustomerTokenPayload } from "@/lib/auth";
import { getCustomerById } from "@/lib/platform-store";
import { listOrders } from "@/lib/orders-store";
import { computeLiveStatusFromOrder, isMockMode } from "@/lib/pasarguard";

export async function GET(req: NextRequest) {
  const queryToken = req.nextUrl.searchParams.get("token");
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const cookieToken = req.cookies.get("pn_customer_token")?.value;

  const rawToken = queryToken || bearer || cookieToken;
  const payload = await verifyToken<CustomerTokenPayload>(rawToken, "customer");
  if (!payload) {
    return NextResponse.json({ error: "وارد حساب خود شوید" }, { status: 401 });
  }

  const customer = await getCustomerById(payload.customerId);
  if (!customer) {
    return NextResponse.json({ error: "حساب کاربری یافت نشد" }, { status: 404 });
  }

  const allOrders = await listOrders(customer.resellerId);
  const myOrders = allOrders.filter(
    (o) =>
      o.customerId === customer.id || o.customerPhone === customer.phone
  );

  const mock = await isMockMode();
  const approvedOrders = myOrders.filter(
    (o) => o.status === "approved" && o.subscriptionUrl
  );
  const liveSubscriptions = approvedOrders.map((o) =>
    computeLiveStatusFromOrder(o, mock)
  );

  const res = NextResponse.json({
    token: rawToken,
    customer: {
      id: customer.id,
      phone: customer.phone,
      resellerId: customer.resellerId,
      referralCode: customer.referralCode,
      bonusDaysEarned: customer.bonusDaysEarned,
      invitedCount: customer.invitedCount,
    },
    orders: myOrders,
    liveSubscriptions,
  });

  if (queryToken && rawToken) {
    res.cookies.set("pn_customer_token", rawToken, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
  }
  return res;
}
