import { CustomerAccountClient } from "@/components/CustomerAccountClient";
import { getPublicSettings } from "@/lib/settings-store";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const settings = await getPublicSettings();
  return <CustomerAccountClient brandName={settings.brandName} />;
}
