"use client";

import type { Paged } from "@stakeclone/shared";
import { Alert, Card, Input, PageHeader, Skeleton } from "@stakeclone/ui";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/use-api";
import { AuditList, type AuditEntry } from "./audit-list";
import { Pager } from "./common";

const ACTION = /^[a-z._]{1,60}$/;

export function AdminAudit() {
  const [input, setInput] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      const v = input.trim().toLowerCase();
      setAction(ACTION.test(v) ? v : "");
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [input]);

  const { data, error, loading } = useApi<Paged<AuditEntry>>(`/v1/admin/audit?page=${page}${action ? `&action=${action}` : ""}`);
  const invalid = input.trim() !== "" && !ACTION.test(input.trim().toLowerCase());

  return (
    <>
      <PageHeader title="Audit log" description="Security-relevant actions by players and staff, newest first. Entries can't be edited or deleted." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input aria-label="Filter by action prefix" placeholder="Action prefix, e.g. admin. or auth.login" value={input} onChange={(e) => setInput(e.target.value)} className="max-w-sm" />
        {invalid ? <span className="text-xs text-red-300">Lowercase letters, dots and underscores only</span> : null}
      </div>
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4">
            <Alert tone="danger">{error.message}</Alert>
          </div>
        ) : loading && !data ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : data ? (
          <>
            <AuditList entries={data.items} showActor />
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        ) : null}
      </Card>
    </>
  );
}
