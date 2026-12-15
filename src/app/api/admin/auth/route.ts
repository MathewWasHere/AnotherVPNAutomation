import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/settings-store";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { password?: string };
    const settings = await getSettings();
    const ok = (body.password || "").trim() === settings.adminPassword;
    if (!ok) {
      return NextResponse.json(
        { ok: false, error: "رمز عبور اشتباه است" },
        { status: 401 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "خطا در بررسی رمز عبور" },
      { status: 500 }
    );
  }
}
