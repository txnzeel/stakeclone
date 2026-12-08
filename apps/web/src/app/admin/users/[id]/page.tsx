import { Skeleton } from "@stakeclone/ui";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminUserDetailView } from "@/components/admin/user-detail";

type Params = { params: Promise<{ id: string }> };

export const metadata = { title: "User" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Detail({ params }: Params) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <AdminUserDetailView id={id} />;
}

export default function AdminUserPage({ params }: Params) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Detail params={params} />
    </Suspense>
  );
}
