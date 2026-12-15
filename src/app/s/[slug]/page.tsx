import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getResellerBySlug } from "@/lib/platform-store";
import { getPublicSettings } from "@/lib/settings-store";
import { CheckoutFlow } from "@/components/CheckoutFlow";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const reseller = await getResellerBySlug(slug);
  if (!reseller) return {};

  let origin = "";
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto = h.get("x-forwarded-proto") || "https";
    if (host) origin = `${proto}://${host}`;
  } catch {
    // ignore
  }
  const ogImageUrl = origin ? `${origin}/og-banner.png` : "/og-banner.png";

  return {
    title: reseller.brandName,
    description: `${reseller.brandName} • اتصال پرسرعت و تحویل آنی با تست رایگان ۲۴ ساعته`,
    openGraph: {
      type: "website",
      locale: "fa_IR",
      siteName: reseller.brandName,
      title: `${reseller.brandName} | اتصال پرسرعت و تحویل آنی ⚡`,
      description: "با یک کلیک وصل شو! حجم نامحدود، آی‌پی ثابت و تحویل آنی",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: reseller.brandName,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${reseller.brandName} | اتصال پرسرعت و تحویل آنی ⚡`,
      description: "با یک کلیک وصل شو! حجم نامحدود، آی‌پی ثابت و تحویل آنی",
      images: [ogImageUrl],
    },
  };
}

export default async function ResellerStorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [reseller, settings] = await Promise.all([
    getResellerBySlug(slug),
    getPublicSettings(),
  ]);
  if (!reseller || !reseller.isActive) notFound();

  const {
    passwordHash: _ph,
    walletBalance: _wb,
    wholesalePrices: _wp,
    username: _un,
    telegramBotToken: _bt,
    telegramChatId: _bc,
    ...publicReseller
  } = reseller;

  return <CheckoutFlow initialSettings={settings} reseller={publicReseller} />;
}
