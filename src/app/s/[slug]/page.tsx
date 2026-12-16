import type { Metadata } from "next";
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
  return {
    title: reseller.brandName,
    robots: { index: false, follow: false },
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
