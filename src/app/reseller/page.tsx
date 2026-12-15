import { ResellerPortalClient } from "@/components/ResellerPortalClient";

export const dynamic = "force-dynamic";

export default function ResellerOverviewPage() {
  return <ResellerPortalClient initialTab="overview" />;
}
