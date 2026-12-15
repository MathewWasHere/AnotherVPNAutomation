import { CheckoutFlow } from "@/components/CheckoutFlow";
import { getPublicSettings } from "@/lib/settings-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getPublicSettings();
  return <CheckoutFlow initialSettings={settings} />;
}
