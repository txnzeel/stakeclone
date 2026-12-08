"use client";

import type { NotificationDto } from "@stakeclone/shared";
import { Alert, Button, Card, cx, EmptyState, PageHeader, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { isReady } from "../shell/nav";

export function Notifications() {
  const { data, loading, error, reload } = useApi<NotificationDto[]>("/v1/account/notifications");
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const unread = data?.filter((n) => !n.readAt).length ?? 0;

  async function markAll() {
    setBusy(true);
    await api("/v1/account/notifications/read", { method: "POST" }).catch(() => undefined);
    await Promise.all([reload(), refresh()]);
    setBusy(false);
  }
  async function markOne(id: string) {
    await api(`/v1/account/notifications/${id}/read`, { method: "POST" }).catch(() => undefined);
    await Promise.all([reload(), refresh()]);
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up."}
        action={unread ? <Button variant="secondary" size="sm" loading={busy} onClick={markAll}>Mark all as read</Button> : null}
      />
      {error ? (
        <Alert tone="danger">{error.message}</Alert>
      ) : loading ? (
        <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : !data?.length ? (
        <EmptyState title="No notifications yet">Achievements, VIP tiers and bet results will show up here.</EmptyState>
      ) : (
        <Card className="divide-y divide-line/60">
          {data.map((n) => (
            <div key={n.id} className={cx("flex items-start gap-3 px-5 py-4", !n.readAt && "bg-brand/5")}>
              <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-brand")} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.title}</p>
                <p className="text-sm text-fg-muted">{n.body}</p>
                <p className="mt-1 text-xs text-fg-subtle">{fmtDateTime(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {n.href && isReady(n.href) ? (
                  <Link href={n.href} className="text-xs font-semibold text-brand hover:underline" onClick={() => !n.readAt && void markOne(n.id)}>
                    Open
                  </Link>
                ) : null}
                {!n.readAt ? (
                  <button type="button" onClick={() => void markOne(n.id)} className="text-xs text-fg-subtle hover:text-fg">
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
