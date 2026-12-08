"use client";

import { MIN_AGE_YEARS, type MeDto, registerSchema } from "@stakeclone/shared";
import { Alert, Button, Field, Input } from "@stakeclone/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/providers/auth";
import { useToast } from "@/providers/toast";
import { AuthCard } from "./auth-card";
import { safeNext } from "./login-form";

type Fields = "email" | "username" | "password" | "dateOfBirth" | "acceptTerms";

export function RegisterForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const router = useRouter();
  const toast = useToast();
  const { signedIn, status } = useAuth();
  const [form, setForm] = useState({ email: "", username: "", password: "", dateOfBirth: "", acceptTerms: false });
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "authenticated" && !busy) router.replace(next);
  }, [status, next, router, busy]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      const fe: Partial<Record<Fields, string>> = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as Fields;
        fe[k] ??= issue.message;
      }
      setErrors(fe);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const me = await api<MeDto>("/v1/auth/register", { body: form });
      signedIn(me);
      toast({ tone: "success", title: "Welcome to Verdant", body: "1,000 demo credits have been added to your wallet." });
      router.replace(next === "/" ? "/casino" : next);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields as Partial<Record<Fields, string>>);
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const err = (k: Fields) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `${k}-error` } : {});

  return (
    <AuthCard
      title="Create your demo account"
      subtitle="Free play-money credits. No payment details, ever."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} {...err("email")} />
        </Field>
        <Field label="Username" htmlFor="username" error={errors.username} hint="3-20 letters, numbers or underscores. Shown on leaderboards.">
          <Input id="username" autoComplete="username" value={form.username} onChange={(e) => set("username", e.target.value)} {...err("username")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 10 characters with a letter and a number.">
          <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} {...err("password")} />
        </Field>
        <Field label="Date of birth" htmlFor="dateOfBirth" error={errors.dateOfBirth} hint={`You must be ${MIN_AGE_YEARS} or older to register.`}>
          <Input id="dateOfBirth" type="date" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} {...err("dateOfBirth")} />
        </Field>
        <div>
          <label className="flex items-start gap-3 text-sm text-fg-muted">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--color-brand)]"
              checked={form.acceptTerms}
              onChange={(e) => set("acceptTerms", e.target.checked)}
              aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined}
            />
            <span>
              I am {MIN_AGE_YEARS}+ and accept the{" "}
              <Link href="/terms" target="_blank" className="text-brand hover:underline">
                demo terms
              </Link>
              . I understand credits are play money with no cash value.
            </span>
          </label>
          {errors.acceptTerms ? (
            <p id="acceptTerms-error" className="mt-1 text-xs text-red-300">
              {errors.acceptTerms}
            </p>
          ) : null}
        </div>
        {error && !Object.keys(errors).length ? <Alert tone="danger">{error}</Alert> : null}
        <Button type="submit" size="lg" block loading={busy}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
