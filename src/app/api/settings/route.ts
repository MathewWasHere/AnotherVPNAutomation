import { NextRequest, NextResponse } from "next/server";
import { getPublicSettings, getSettings, saveSettings } from "@/lib/settings-store";

export async function GET() {
  const settings = await getPublicSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const adminPassHeader = req.headers.get("x-admin-password") || body?.authPassword;
    const current = await getSettings();

    if (adminPassHeader !== current.adminPassword) {
      return NextResponse.json(
        { error: "رمز مدیریت اشتباه است" },
        { status: 401 }
      );
    }

    const { authPassword: _auth, ...patch } = body;
    const updated = await saveSettings(patch);
    const { adminPassword: _pw, ...pub } = updated;
    return NextResponse.json({ settings: pub });
  } catch {
    return NextResponse.json(
      { error: "خطا در ذخیره تنظیمات" },
      { status: 500 }
    );
  }
}
