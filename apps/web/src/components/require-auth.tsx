"use client";

import { Alert, Skeleton } from "@stakeclone/ui";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { useAuth } from "@/providers/auth";

/** Client-side gate for signed-in pages. The API enforces access independently. */
export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { status, me } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") {
      const next = window.location.pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [status, router]);

  if (status !== "authenticated" || !me) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (admin && me.user.role !== "ADMIN") {
    return (
      <Alert tone="danger" title="Administrators only">
        Your account does not have access to this area.
      </Alert>
    );
  }
  return <>{children}</>;
}
