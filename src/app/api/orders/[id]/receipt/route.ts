import { NextRequest, NextResponse } from "next/server";
import { getOrderReceipt } from "@/lib/orders-store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const dataUrl = await getOrderReceipt(id);
  if (!dataUrl || !dataUrl.startsWith("data:")) {
    return NextResponse.json({ error: "تصویر فیش یافت نشد" }, { status: 404 });
  }

  const match = /^data:([^;,]+)(;base64)?,(.*)$/i.exec(dataUrl);
  if (!match) {
    return NextResponse.json({ error: "فرمت تصویر نامعتبر است" }, { status: 400 });
  }

  const mime = match[1];
  const isBase64 = Boolean(match[2]);
  const payload = match[3];

  try {
    let bytes: Uint8Array;
    if (isBase64) {
      const bin = atob(payload);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(payload));
    }

    const body = new Uint8Array(bytes);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "خطا در خواندن تصویر" }, { status: 500 });
  }
}
