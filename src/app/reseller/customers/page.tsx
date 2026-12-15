import { ResellerPortalClient } from "@/components/ResellerPortalClient";

export const dynamic = "force-dynamic";

export default function ResellerCustomersPage() {
  return <ResellerPortalClient initialTab="customers" />;
}
