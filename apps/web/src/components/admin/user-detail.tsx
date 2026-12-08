"use client";

import type { LedgerEntryDto, UserDto } from "@stakeclone/shared";
import { Alert, Badge, Card, CardHeader, cx, Field, Input, PageHeader, Select, Skeleton, Stat } from "@stakeclone/ui";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { credits, fmtDateTime, ledgerLabel, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { useToast } from "@/providers/toast";
import { AuditList, type AuditEntry } from "./audit-list";
import { ConfirmButton, td, th, UserStatusBadge } from "./common";

interface AdminUserDetail extends UserDto {
  dateOfBirth: string;
  lastLoginAt: string | null;
  balance: string;
  stats: { totalWagered: string; totalPayout: string; betsCount: number };
  counts: { sessions: number; rounds: number; sportsBets: number };
  responsibleGaming: {
    coolOffUntil: string | null;
    selfExcludedUntil: string | null;
    dailyLossLimit: string | null;
    dailyWagerLimit: string | null;
    dailyDepositLimit: string | null;
  };
  ledger: LedgerEntryDto[];
  audit: AuditEntry[];
}

const SIGNED = /^-?(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/;

export function AdminUserDetailView({ id }: { id: string }) {
  const { me, touch } = useAuth();
  const toast = useToast();
  const { data: u, error, setData } = useApi<AdminUserDetail>(`/v1/admin/users/${id}`);
  const [status, setStatus] = useState<"ACTIVE" | "SUSPENDED" | "CLOSED">("SUSPENDED");
  const [statusReason, setStatusReason] = useState("");
  const [amount, setAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [busy, setBusy] = useState<"status" | "adjust" | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (error) return <Alert tone="danger">{error.status === 404 ? "User not found." : error.message}</Alert>;
  if (!u)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );

  const self = me?.user.id === u.id;
  const excluded = u.status === "SELF_EXCLUDED";
  const rg = u.responsibleGaming;

  async function run(kind: "status" | "adjust", path: string, body: unknown, done: string) {
    setBusy(kind);
    setFieldErrors({});
    try {
      const next = await api<AdminUserDetail>(path, { method: kind === "status" ? "PUT" : "POST", body });
      setData(next);
      // Adjusting your own demo balance should show up in the header straight away.
      if (next.id === me?.user.id) touch();
      toast({ tone: "success", title: done });
      if (kind === "status") setStatusReason("");
      else {
        setAmount("");
        setAdjReason("");
      }
    } catch (err) {
      if (err instanceof ApiError && err.fields) setFieldErrors(err.fields);
      toast({ tone: "error", title: "Action failed", body: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  // Forms only prevent Enter-to-submit: actions go through the two-step confirm buttons.
  const noSubmit = (e: FormEvent) => e.preventDefault();

  const amountInvalid = amount !== "" && (!SIGNED.test(amount.trim()) || Number(amount) === 0);
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {u.username} <UserStatusBadge status={u.status} /> {u.role === "ADMIN" ? <Badge tone="info">admin</Badge> : null}
          </span>
        }
        description={`${u.email} · born ${u.dateOfBirth} · joined ${fmtDateTime(u.createdAt)} · last login ${fmtDateTime(u.lastLoginAt)}`}
        action={
          <Link href="/admin/users" className="text-sm text-brand hover:underline">
            All users
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Demo balance" value={credits(u.balance)} />
        <Stat label="Wagered" value={credits(u.stats.totalWagered)} hint={`${u.stats.betsCount} bets`} />
        <Stat label="Net result" value={signedCredits(BigInt(u.stats.totalPayout) - BigInt(u.stats.totalWagered))} />
        <Stat label="Activity" value={`${u.counts.rounds} rounds`} hint={`${u.counts.sportsBets} sports bets · ${u.counts.sessions} sessions`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Account status" description="Suspending or closing signs the player out everywhere. Every change is audited." />
          <form onSubmit={noSubmit} className="flex flex-col gap-3 p-5">
            {self ? <Alert tone="info">You can&apos;t change your own status.</Alert> : null}
            {excluded ? <Alert tone="warning">This player self-excluded. Staff cannot lift a self-exclusion early.</Alert> : null}
            <Field label="New status" htmlFor="st">
              <Select id="st" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} disabled={self || excluded}>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="CLOSED">Closed</option>
              </Select>
            </Field>
            <Field label="Reason" htmlFor="st-reason" error={fieldErrors.reason} hint="Recorded in the audit log.">
              <Input id="st-reason" value={statusReason} onChange={(e) => setStatusReason(e.target.value)} maxLength={500} disabled={self || excluded} />
            </Field>
            <div>
              <ConfirmButton
                confirmLabel={`Confirm: set ${status.toLowerCase()}`}
                variant={status === "ACTIVE" ? "primary" : "danger"}
                loading={busy === "status"}
                disabled={self || excluded || statusReason.trim().length < 3 || status === u.status || busy !== null}
                onConfirm={() => void run("status", `/v1/admin/users/${u.id}/status`, { status, reason: statusReason.trim() }, "Status updated")}
              >
                Update status
              </ConfirmButton>
            </div>
          </form>
        </Card>
        <Card>
          <CardHeader title="Adjust demo balance" description="Credit or debit play-money credits, e.g. to correct a test account. The player is notified." />
          <form onSubmit={noSubmit} className="flex flex-col gap-3 p-5">
            <Field label="Amount" htmlFor="adj" error={fieldErrors.amount ?? (amountInvalid ? "Signed amount like 50 or -12.50, not zero" : undefined)}>
              <Input id="adj" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 100 or -25.50" />
            </Field>
            <Field label="Reason" htmlFor="adj-reason" error={fieldErrors.reason} hint="Shown to the player and recorded in the audit log.">
              <Input id="adj-reason" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} maxLength={500} />
            </Field>
            <div>
              <ConfirmButton
                variant="primary"
                confirmLabel={`Confirm ${amount.trim().startsWith("-") ? "debit" : "credit"} of ${amount.trim().replace(/^-/, "")}`}
                loading={busy === "adjust"}
                disabled={!amount.trim() || amountInvalid || adjReason.trim().length < 3 || busy !== null}
                onConfirm={() => void run("adjust", `/v1/admin/users/${u.id}/adjust-balance`, { amount: amount.trim(), reason: adjReason.trim() }, "Balance adjusted")}
              >
                Apply adjustment
              </ConfirmButton>
            </div>
          </form>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Responsible gaming" />
        <dl className="grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-3">
          {[
            ["Daily deposit limit", rg.dailyDepositLimit ? credits(rg.dailyDepositLimit) : "None"],
            ["Daily loss limit", rg.dailyLossLimit ? credits(rg.dailyLossLimit) : "None"],
            ["Daily wager limit", rg.dailyWagerLimit ? credits(rg.dailyWagerLimit) : "None"],
            ["Cool-off until", rg.coolOffUntil ? fmtDateTime(rg.coolOffUntil) : "–"],
            ["Self-excluded until", rg.selfExcludedUntil ? fmtDateTime(rg.selfExcludedUntil) : "–"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-fg-subtle">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            title="Recent ledger entries"
            action={
              <Link href={`/admin/transactions?userId=${u.id}`} className="text-sm text-brand hover:underline">
                All transactions
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Type</th>
                  <th className={cx(th, "text-right")}>Amount</th>
                  <th className={cx(th, "text-right")}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {u.ledger.map((e) => (
                  <tr key={e.id} className="border-b border-line/60 last:border-0">
                    <td className={cx(td, "text-fg-muted")}>{fmtDateTime(e.createdAt)}</td>
                    <td className={td}>{ledgerLabel(e.type)}</td>
                    <td className={cx(td, "text-right font-mono", BigInt(e.amount) >= 0n ? "text-win" : "text-red-300")}>{signedCredits(e.amount)}</td>
                    <td className={cx(td, "text-right font-mono")}>{credits(e.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Audit trail" description="Actions by or about this account." />
          <AuditList entries={u.audit} />
        </Card>
      </div>
    </>
  );
}
