import { notFound } from "next/navigation";
import { getResellerBySlug } from "@/lib/platform-store";
import { CustomerAccountClient } from "@/components/CustomerAccountClient";

export const dynamic = "force-dynamic";

export default async function ResellerAccountPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const reseller = await getResellerBySlug(slug);
  if (!reseller || !reseller.isActive) notFound();

  return (
    <CustomerAccountClient
      resellerId={reseller.id}
      resellerSlug={reseller.slug}
      brandName={reseller.brandName}
    />
  );
}
