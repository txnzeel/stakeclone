import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@stakeclone/ui";

export const metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-[480px] max-w-4xl" />}>
      <LoginForm />
    </Suspense>
  );
}
