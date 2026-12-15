import { ResellerPortalClient } from "@/components/ResellerPortalClient";

export const dynamic = "force-dynamic";

export default function ResellerOrdersPage() {
  return <ResellerPortalClient initialTab="orders" />;
}
