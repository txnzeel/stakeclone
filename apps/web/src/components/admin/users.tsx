"use client";

import type { Paged, UserDto } from "@stakeclone/shared";
import { Alert, Badge, Card, cx, EmptyState, Input, PageHeader, Select, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { credits, fmtDateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Pager, td, th, UserStatusBadge } from "./common";

type AdminUserRow = UserDto & { balance: string; totalWagered: string; lastLoginAt: string | null };
const STATUSES = ["ACTIVE", "SUSPENDED", "SELF_EXCLUDED", "CLOSED"] as const;

export function AdminUsers() {
  const sp = useSearchParams();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>((STATUSES as readonly string[]).includes(sp.get("status") ?? "") ? sp.get("status")! : "");
  const [page, setPage] = useState(1);

  // Debounce the search box so each keystroke doesn't hit the API.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  const { data, error, loading } = useApi<Paged<AdminUserRow>>(`/v1/admin/users?${params.toString()}`);

  return (
    <>
      <PageHeader title="Users" description="Search players, review accounts and take action." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input type="search" placeholder="Search email or username" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" className="max-w-xs" maxLength={100} />
        <div className="w-48">
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace("_", " ").toLowerCase()}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4">
            <Alert tone="danger">{error.message}</Alert>
          </div>
        ) : loading && !data ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <div className="p-6">
            <EmptyState title="No users match" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-b border-line">
                  <tr>
                    <th className={th}>User</th>
                    <th className={th}>Status</th>
                    <th className={cx(th, "text-right")}>Balance</th>
                    <th className={cx(th, "text-right")}>Wagered</th>
                    <th className={th}>Joined</th>
                    <th className={th}>Last login</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((u) => (
                    <tr key={u.id} className="border-b border-line/60 last:border-0 hover:bg-surface-3/50">
                      <td className={td}>
                        <Link href={`/admin/users/${u.id}`} className="font-semibold hover:text-brand">
                          {u.username}
                        </Link>{" "}
                        {u.role === "ADMIN" ? <Badge tone="info">admin</Badge> : null}
                        <p className="text-xs text-fg-subtle">{u.email}</p>
                      </td>
                      <td className={td}>
                        <UserStatusBadge status={u.status} />
                      </td>
                      <td className={cx(td, "text-right font-mono")}>{credits(u.balance)}</td>
                      <td className={cx(td, "text-right font-mono")}>{credits(u.totalWagered)}</td>
                      <td className={cx(td, "text-fg-muted")}>{fmtDateTime(u.createdAt)}</td>
                      <td className={cx(td, "text-fg-muted")}>{fmtDateTime(u.lastLoginAt)}</td>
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
