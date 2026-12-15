import { ResellerPortalClient } from "@/components/ResellerPortalClient";

export const dynamic = "force-dynamic";

export default function ResellerSettingsPage() {
  return <ResellerPortalClient initialTab="settings" />;
}
