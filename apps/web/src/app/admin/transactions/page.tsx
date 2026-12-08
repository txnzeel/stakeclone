import { Skeleton } from "@stakeclone/ui";
import { Suspense } from "react";
import { AdminTransactions } from "@/components/admin/transactions";

export const metadata = { title: "Transactions" };

export default function AdminTransactionsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <AdminTransactions />
    </Suspense>
  );
}
