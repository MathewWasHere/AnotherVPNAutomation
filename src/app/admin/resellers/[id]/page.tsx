import { AdminResellerDetailClient } from "@/components/AdminResellerDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminResellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminResellerDetailClient id={id} />;
}
