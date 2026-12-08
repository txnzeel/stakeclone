"use client";

import type { LedgerEntryDto, Page, WalletSummaryDto } from "@stakeclone/shared";
import { Alert, Button, Card, CardHeader, cx, EmptyState, Field, Input, PageHeader, Segmented, Skeleton, Stat } from "@stakeclone/ui";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { credits, fmtDateTime, ledgerLabel, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { useToast } from "@/providers/toast";

function TransferForm({ onDone }: { onDone: (s: WalletSummaryDto) => void }) {
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("100");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const s = await api<WalletSummaryDto>(`/v1/wallet/${mode}`, { body: { amount } });
      onDone(s);
      toast({ tone: "success", title: mode === "deposit" ? "Demo credits added" : "Demo credits removed", body: `${amount} credits. Simulated, no real money moved.` });
    } catch (err) {
      setError(err instanceof ApiError && err.fields?.amount ? err.fields.amount : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 p-5">
      <Segmented
        label="Transfer type"
        value={mode}
        onChange={setMode}
        options={[
          { value: "deposit", label: "Top up" },
          { value: "withdraw", label: "Withdraw" },
        ]}
      />
      <Field label="Amount (demo credits)" htmlFor="amount">
        <Input id="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {["50", "100", "500", "1000"].map((v) => (
          <Button key={v} type="button" size="sm" variant="secondary" onClick={() => setAmount(v)}>
            {v}
          </Button>
        ))}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button type="submit" loading={busy}>
        {mode === "deposit" ? "Add demo credits" : "Remove demo credits"}
      </Button>
      <p className="text-xs text-fg-subtle">Simulated transfer. No payment provider is involved and credits never convert to money.</p>
    </form>
  );
}

export function WalletView() {
  const { setBalance, touch } = useAuth();
  const summary = useApi<WalletSummaryDto>("/v1/wallet");
  const [type, setType] = useState("");
  const tx = useApi<Page<LedgerEntryDto>>(`/v1/wallet/transactions?limit=25${type ? `&type=${type}` : ""}`);
  const [more, setMore] = useState<LedgerEntryDto[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);
  const next = cursor === undefined ? tx.data?.nextCursor : cursor;
  const rows = [...(tx.data?.items ?? []), ...more];

  async function loadMore() {
    if (!next) return;
    setLoadingMore(true);
    try {
      const p = await api<Page<LedgerEntryDto>>(`/v1/wallet/transactions?limit=25&cursor=${next}${type ? `&type=${type}` : ""}`);
      setMore((m) => [...m, ...p.items]);
      setCursor(p.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  const s = summary.data;
  return (
    <>
      <PageHeader title="Wallet" description="Your play-money balance and full transaction history." />
      <div className="grid gap-4 sm:grid-cols-3">
        {s ? (
          <>
            <Stat label="Demo balance" value={credits(s.balance)} />
            <Stat label="Topped up today" value={credits(s.depositedToday)} hint={`Daily cap ${credits(s.depositDailyCap)}`} />
            <Stat label="Top-up remaining today" value={credits(s.depositRemainingToday)} hint={`Max ${credits(s.depositMaxPerRequest)} per top-up`} />
          </>
        ) : summary.error ? (
          <Alert tone="danger" className="sm:col-span-3">{summary.error.message}</Alert>
        ) : (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)
        )}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="self-start">
          <CardHeader title="Simulated transfer" />
          <TransferForm
            onDone={(n) => {
              summary.setData(n);
              setBalance(n.balance);
              setMore([]);
              setCursor(undefined);
              void tx.reload();
              touch();
            }}
          />
        </Card>
        <Card>
          <CardHeader
            title="Transactions"
            action={
              <select
                aria-label="Filter by type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setMore([]);
                  setCursor(undefined);
                }}
                className="h-9 rounded-lg border border-line bg-surface-1 px-2 text-sm"
              >
                <option value="">All types</option>
                {["WELCOME_CREDIT", "DEMO_DEPOSIT", "DEMO_WITHDRAWAL", "BET", "PAYOUT", "REFUND", "ADMIN_ADJUSTMENT"].map((t) => (
                  <option key={t} value={t}>
                    {ledgerLabel(t)}
                  </option>
                ))}
              </select>
            }
          />
          {tx.loading ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : tx.error ? (
            <div className="p-4"><Alert tone="danger">{tx.error.message}</Alert></div>
          ) : rows.length === 0 ? (
            <div className="p-4"><EmptyState title="No transactions">Nothing matches this filter yet.</EmptyState></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="transactions">
                <thead className="text-left text-xs uppercase tracking-wide text-fg-subtle">
                  <tr>
                    <th className="px-5 py-2 font-medium">When</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="px-3 py-2 font-medium">Details</th>
                    <th className="px-3 py-2 text-right font-medium">Amount</th>
                    <th className="px-5 py-2 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t border-line/60">
                      <td className="whitespace-nowrap px-5 py-2.5 text-fg-muted">{fmtDateTime(r.createdAt)}</td>
                      <td className="px-3 py-2.5">{ledgerLabel(r.type)}</td>
                      <td className="max-w-56 truncate px-3 py-2.5 text-fg-muted">{r.description}</td>
                      <td className={cx("px-3 py-2.5 text-right font-semibold tabular-nums", BigInt(r.amount) >= 0n ? "text-win" : "text-fg")}>{signedCredits(r.amount)}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums text-fg-muted">{credits(r.balanceAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {next ? (
                <div className="border-t border-line p-3 text-center">
                  <Button variant="ghost" size="sm" loading={loadingMore} onClick={loadMore}>
                    Load more
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
