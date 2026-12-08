import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin/common";
import { RequireAuth } from "@/components/require-auth";

export const metadata: Metadata = {
  title: { template: "%s · Admin · Verdant", default: "Admin · Verdant" },
  robots: { index: false, follow: false },
};

/** Back office. The client gate is cosmetic; every /v1/admin route is enforced by the API's AdminGuard. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth admin>
      <Suspense fallback={<div className="mb-6 h-10" />}>
        <AdminNav />
      </Suspense>
      {children}
    </RequireAuth>
  );
}
