"use client";

import type { LedgerEntryDto, LedgerTypeName, Paged } from "@stakeclone/shared";
import { CREDIT_AMOUNT_PATTERN } from "@stakeclone/shared";
import { Alert, Button, Card, cx, EmptyState, Input, PageHeader, Select, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { credits, fmtDateTime, ledgerLabel, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Pager, td, th } from "./common";

type Row = LedgerEntryDto & { userId: string; username: string };
const TYPES: LedgerTypeName[] = ["WELCOME_CREDIT", "DEMO_DEPOSIT", "DEMO_WITHDRAWAL", "BET", "PAYOUT", "REFUND", "ADMIN_ADJUSTMENT"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function AdminTransactions() {
  const sp = useSearchParams();
  const initialUser = sp.get("userId") ?? "";
  const [userId, setUserId] = useState(UUID.test(initialUser) ? initialUser : "");
  const [type, setType] = useState("");
  const [minAbs, setMinAbs] = useState("");
  const [page, setPage] = useState(1);

  const minValid = minAbs === "" || (CREDIT_AMOUNT_PATTERN.test(minAbs) && Number(minAbs) > 0);
  const params = new URLSearchParams({ page: String(page) });
  if (type) params.set("type", type);
  if (userId) params.set("userId", userId);
  if (minAbs && minValid) params.set("minAbs", minAbs);
  const { data, error, loading } = useApi<Paged<Row>>(`/v1/admin/transactions?${params.toString()}`);

  return (
    <>
      <PageHeader title="Transactions" description="The demo-credit ledger across all players. Every balance change is an immutable entry." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-52">
          <Select
            aria-label="Filter by type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {ledgerLabel(t)}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-44">
        <Input
          aria-label="Minimum absolute amount"
          placeholder="Min amount, e.g. 100"
          value={minAbs}
          onChange={(e) => {
            setMinAbs(e.target.value.trim());
            setPage(1);
          }}
          inputMode="decimal"
          aria-invalid={!minValid}
          className={cx(!minValid && "ring-red-400")}
        />
        </div>
        {userId ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setUserId("");
              setPage(1);
            }}
          >
            Showing one player · clear
          </Button>
        ) : null}
      </div>
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4">
            <Alert tone="danger">{error.message}</Alert>
          </div>
        ) : loading && !data ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <div className="p-6">
            <EmptyState title="No transactions match" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="border-b border-line">
                  <tr>
                    <th className={th}>When</th>
                    <th className={th}>Player</th>
                    <th className={th}>Type</th>
                    <th className={th}>Description</th>
                    <th className={cx(th, "text-right")}>Amount</th>
                    <th className={cx(th, "text-right")}>Balance after</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((e) => (
                    <tr key={e.id} className="border-b border-line/60 last:border-0">
                      <td className={cx(td, "whitespace-nowrap text-fg-muted")}>{fmtDateTime(e.createdAt)}</td>
                      <td className={td}>
                        <Link href={`/admin/users/${e.userId}`} className="font-semibold hover:text-brand">
                          {e.username}
                        </Link>
                      </td>
                      <td className={td}>{ledgerLabel(e.type)}</td>
                      <td className={cx(td, "max-w-64 truncate text-fg-muted")} title={e.description}>
                        {e.description}
                      </td>
                      <td className={cx(td, "text-right font-mono", BigInt(e.amount) >= 0n ? "text-win" : "text-red-300")}>{signedCredits(e.amount)}</td>
                      <td className={cx(td, "text-right font-mono")}>{credits(e.balanceAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
