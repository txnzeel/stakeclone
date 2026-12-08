"use client";

import { changePasswordSchema, type MeDto, updateProfileSchema } from "@stakeclone/shared";
import { Alert, Badge, Button, Card, CardHeader, Field, Input, PageHeader, Skeleton } from "@stakeclone/ui";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { fmtDateTime, timeAgo } from "@/lib/format";
import { type ApiState, useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { useToast } from "@/providers/toast";

interface SessionDto {
  id: string;
  current: boolean;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
}

/** Short, human description of a user-agent string ("Chrome on Windows"). */
function device(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "unknown OS";
  return `${browser} on ${os}`;
}

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) =>
  Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]).reverse()) as Record<string, string>;

function ProfileForm({ me }: { me: MeDto }) {
  const { signedIn } = useAuth();
  const toast = useToast();
  const [username, setUsername] = useState(me.user.username);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = updateProfileSchema.safeParse({ username });
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setBusy(true);
    setError(null);
    try {
      signedIn(await api<MeDto>("/v1/account/profile", { method: "PATCH", body: parsed.data }));
      toast({ tone: "success", title: "Username updated" });
    } catch (err) {
      setError(err instanceof ApiError && err.fields?.username ? err.fields.username : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Profile" description="Your username appears on leaderboards and the live feed." />
      <form onSubmit={submit} className="flex flex-col gap-4 p-5" noValidate>
        <Field label="Email" htmlFor="email" hint="Email can't be changed in the demo.">
          <Input id="email" value={me.user.email} disabled />
        </Field>
        <Field label="Username" htmlFor="username" error={error ?? undefined}>
          <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" maxLength={20} aria-invalid={!!error} />
        </Field>
        <Button type="submit" className="self-start" loading={busy} disabled={username.trim() === me.user.username}>
          Save username
        </Button>
      </form>
    </Card>
  );
}

function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse({ currentPassword: form.currentPassword, newPassword: form.newPassword });
    const next = parsed.success ? {} : firstIssues(parsed.error.issues);
    if (form.newPassword !== form.confirm) next.confirm = "Passwords don't match";
    setErrors(next);
    if (!parsed.success || next.confirm) return;
    setBusy(true);
    try {
      await api("/v1/account/password", { method: "POST", body: parsed.data });
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      toast({ tone: "success", title: "Password changed", body: "Your other devices have been signed out." });
      onChanged();
    } catch (err) {
      setErrors(err instanceof ApiError && err.fields ? err.fields : { form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Password" description="Changing your password signs out every other device." />
      <form onSubmit={submit} className="flex flex-col gap-4 p-5" noValidate>
        {errors.form ? <Alert tone="danger">{errors.form}</Alert> : null}
        <Field label="Current password" htmlFor="pw-current" error={errors.currentPassword}>
          <Input id="pw-current" type="password" value={form.currentPassword} onChange={set("currentPassword")} autoComplete="current-password" />
        </Field>
        <Field label="New password" htmlFor="pw-new" error={errors.newPassword} hint="At least 10 characters, with a letter and a number.">
          <Input id="pw-new" type="password" value={form.newPassword} onChange={set("newPassword")} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" htmlFor="pw-confirm" error={errors.confirm}>
          <Input id="pw-confirm" type="password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" />
        </Field>
        <Button type="submit" className="self-start" loading={busy} disabled={!form.currentPassword || !form.newPassword}>
          Change password
        </Button>
      </form>
    </Card>
  );
}

function Sessions({ sessions }: { sessions: ApiState<SessionDto[]> }) {
  const toast = useToast();
  const [revoking, setRevoking] = useState<string | null>(null);
  const others = sessions.data?.filter((s) => !s.current) ?? [];

  async function revoke(ids: string[]) {
    setRevoking(ids.length > 1 ? "all" : ids[0]!);
    try {
      for (const id of ids) await api(`/v1/account/sessions/${id}`, { method: "DELETE" });
      sessions.setData((list) => (list ?? []).filter((s) => !ids.includes(s.id)));
      toast({ tone: "success", title: ids.length > 1 ? "Other devices signed out" : "Device signed out" });
    } catch (err) {
      toast({ tone: "error", title: "Couldn't sign out device", body: errorMessage(err) });
      void sessions.reload();
    } finally {
      setRevoking(null);
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Signed-in devices"
        description="Sessions expire after inactivity. Sign out any device you don't recognise."
        action={
          others.length > 1 ? (
            <Button size="sm" variant="secondary" onClick={() => void revoke(others.map((s) => s.id))} loading={revoking === "all"}>
              Sign out all others
            </Button>
          ) : null
        }
      />
      {sessions.error ? (
        <div className="p-4">
          <Alert tone="danger">{sessions.error.message}</Alert>
        </div>
      ) : !sessions.data ? (
        <div className="flex flex-col gap-2 p-4">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {sessions.data.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  {device(s.userAgent)} {s.current ? <Badge tone="brand">This device</Badge> : null}
                </p>
                <p className="text-xs text-fg-subtle">
                  {s.ip ?? "Unknown IP"} · signed in {fmtDateTime(s.createdAt)} · active {timeAgo(s.lastSeenAt)}
                </p>
              </div>
              {!s.current ? (
                <Button size="sm" variant="ghost" onClick={() => void revoke([s.id])} loading={revoking === s.id} disabled={revoking !== null}>
                  Sign out
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function AccountSettings() {
  const { me } = useAuth();
  const sessions = useApi<SessionDto[]>("/v1/account/sessions");
  if (!me) return null;
  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, password and signed-in devices." />
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm me={me} />
        <PasswordForm onChanged={() => void sessions.reload()} />
        <Sessions sessions={sessions} />
      </div>
    </>
  );
}
