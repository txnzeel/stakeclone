import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { Skeleton } from "@stakeclone/ui";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-[640px] max-w-4xl" />}>
      <RegisterForm />
    </Suspense>
  );
}
