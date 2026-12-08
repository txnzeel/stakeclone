import { Skeleton } from "@stakeclone/ui";
import { Suspense } from "react";
import { AdminUsers } from "@/components/admin/users";

export const metadata = { title: "Users" };

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <AdminUsers />
    </Suspense>
  );
}
