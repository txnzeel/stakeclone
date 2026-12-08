"use client";

import { minorToInput, type RgDto } from "@stakeclone/shared";
import { Alert, Button, Card, CardHeader, Field, Input, PageHeader, Select, Skeleton, Stat } from "@stakeclone/ui";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { credits, fmtDateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { useToast } from "@/providers/toast";

type LimitKey = "dailyDepositLimit" | "dailyLossLimit" | "dailyWagerLimit";
const LIMITS: [LimitKey, string, string][] = [
  ["dailyDepositLimit", "Daily top-up limit", "Most demo credits you can add per day."],
  ["dailyLossLimit", "Daily loss limit", "Most you can lose (bets minus returns) per day."],
  ["dailyWagerLimit", "Daily wager limit", "Most you can stake per day across games and sports."],
];

function LimitsForm({ rg, onSaved }: { rg: RgDto; onSaved: (r: RgDto) => void }) {
  const toInput = (v: string | null) => (v === null ? "" : minorToInput(v));
  const [form, setForm] = useState({
    dailyDepositLimit: toInput(rg.dailyDepositLimit),
    dailyLossLimit: toInput(rg.dailyLossLimit),
    dailyWagerLimit: toInput(rg.dailyWagerLimit),
    sessionReminderMinutes: rg.sessionReminderMinutes ? String(rg.sessionReminderMinutes) : "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      const body = {
        dailyDepositLimit: form.dailyDepositLimit.trim() || null,
        dailyLossLimit: form.dailyLossLimit.trim() || null,
        dailyWagerLimit: form.dailyWagerLimit.trim() || null,
        sessionReminderMinutes: form.sessionReminderMinutes ? Number(form.sessionReminderMinutes) : null,
      };
      const r = await api<RgDto>("/v1/account/responsible-gaming/limits", { method: "PUT", body });
      onSaved(r);
      toast({ tone: "success", title: "Limits saved", body: r.pending ? "Tighter limits apply now. Looser ones take effect after 24 hours." : undefined });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 p-5">
      {LIMITS.map(([k, label, hint]) => (
        <Field key={k} label={label} htmlFor={k} hint={`${hint} Leave empty for no limit.`} error={errors[k]}>
          <Input id={k} inputMode="decimal" placeholder="No limit" value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
        </Field>
      ))}
      <Field label="Reality check reminder" htmlFor="reminder" error={errors.sessionReminderMinutes}>
        <Select id="reminder" value={form.sessionReminderMinutes} onChange={(e) => setForm((f) => ({ ...f, sessionReminderMinutes: e.target.value }))}>
          <option value="">Off</option>
          {[15, 30, 60, 120].map((m) => (
            <option key={m} value={m}>
              Every {m} minutes
            </option>
          ))}
        </Select>
      </Field>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button type="submit" loading={busy}>Save limits</Button>
    </form>
  );
}

function BreakControls({ rg, onChange }: { rg: RgDto; onChange: (r: RgDto) => void }) {
  const [hours, setHours] = useState("24");
  const [months, setMonths] = useState("1");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useAuth();

  async function run(kind: "cool-off" | "self-exclude") {
    setBusy(kind);
    setError(null);
    try {
      const r = await api<RgDto>(`/v1/account/responsible-gaming/${kind}`, {
        body: kind === "cool-off" ? { hours: Number(hours) } : { months: Number(months), confirm },
      });
      onChange(r);
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-5">
      {rg.coolOffUntil ? <Alert tone="warning" title="Cool-off active">Play and top-ups are paused until {fmtDateTime(rg.coolOffUntil)}.</Alert> : null}
      {rg.selfExcludedUntil ? <Alert tone="warning" title="Self-excluded">Your account is locked until {fmtDateTime(rg.selfExcludedUntil)}.</Alert> : null}
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Take a cool-off</h3>
        <p className="text-sm text-fg-muted">Pause all betting and top-ups. A cool-off cannot be cancelled early.</p>
        <div className="flex gap-2">
          <Select aria-label="Cool-off length" value={hours} onChange={(e) => setHours(e.target.value)} className="max-w-40">
            <option value="24">24 hours</option>
            <option value="72">3 days</option>
            <option value="168">7 days</option>
          </Select>
          <Button variant="secondary" loading={busy === "cool-off"} onClick={() => void run("cool-off")}>Start cool-off</Button>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <h3 className="font-semibold">Self-exclude</h3>
        <p className="text-sm text-fg-muted">Lock your account for a fixed period. Staff cannot reverse this. Type <b>EXCLUDE ME</b> to confirm.</p>
        <div className="flex flex-wrap gap-2">
          <Select aria-label="Self-exclusion length" value={months} onChange={(e) => setMonths(e.target.value)} className="max-w-40">
            {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}</option>)}
          </Select>
          <Input aria-label="Type EXCLUDE ME to confirm" placeholder="EXCLUDE ME" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="max-w-48" />
          <Button variant="danger" disabled={confirm !== "EXCLUDE ME"} loading={busy === "self-exclude"} onClick={() => void run("self-exclude")}>Self-exclude</Button>
        </div>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

export function ResponsibleGaming() {
  const { data, error, loading, setData } = useApi<RgDto>("/v1/account/responsible-gaming");
  return (
    <>
      <PageHeader title="Responsible gaming" description="Limits and breaks are enforced by the server on every bet and top-up." />
      {error ? (
        <Alert tone="danger">{error.message}</Alert>
      ) : loading || !data ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <Stat label="Topped up today" value={credits(data.today.deposited)} hint={data.dailyDepositLimit ? `Limit ${credits(data.dailyDepositLimit)}` : "No limit"} />
            <Stat label="Wagered today" value={credits(data.today.wagered)} hint={data.dailyWagerLimit ? `Limit ${credits(data.dailyWagerLimit)}` : "No limit"} />
            <Stat label="Net loss today" value={credits(data.today.netLoss)} hint={data.dailyLossLimit ? `Limit ${credits(data.dailyLossLimit)}` : "No limit"} />
          </div>
          {data.pending ? (
            <Alert tone="info" title="Pending changes" className="mb-6">
              Looser limits take effect on {fmtDateTime(data.pending.effectiveAt)}.
            </Alert>
          ) : null}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="self-start">
              <CardHeader title="Daily limits" description="Limits reset at 00:00 UTC." />
              <LimitsForm key={[data.dailyDepositLimit, data.dailyLossLimit, data.dailyWagerLimit, data.sessionReminderMinutes, data.pending?.effectiveAt].join("|")} rg={data} onSaved={setData} />
            </Card>
            <Card className="self-start">
              <CardHeader title="Take a break" />
              <BreakControls rg={data} onChange={setData} />
            </Card>
          </div>
        </>
      )}
    </>
  );
}
