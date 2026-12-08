"use client";

import { EmptyState } from "@stakeclone/ui";
import { fmtDateTime } from "@/lib/format";

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorUsername?: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: string;
}

/** Compact list of audit entries with expandable metadata. */
export function AuditList({ entries, showActor = false }: { entries: AuditEntry[]; showActor?: boolean }) {
  if (entries.length === 0)
    return (
      <div className="p-6">
        <EmptyState title="No audit entries" />
      </div>
    );
  return (
    <ul className="divide-y divide-line">
      {entries.map((a) => (
        <li key={a.id} className="px-5 py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <code className="font-mono text-xs font-semibold text-brand-soft">{a.action}</code>
            <span className="text-xs text-fg-subtle">{fmtDateTime(a.createdAt)}</span>
          </div>
          <p className="mt-0.5 text-xs text-fg-muted">
            {showActor ? `by ${a.actorUsername ?? (a.actorId ? a.actorId.slice(0, 8) : "system")} · ` : ""}
            {a.targetType ? `${a.targetType} ${a.targetId?.slice(0, 8) ?? ""}` : "no target"}
            {a.ip ? ` · ${a.ip}` : ""}
          </p>
          {a.metadata && typeof a.metadata === "object" && Object.keys(a.metadata).length ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-xs text-fg-subtle hover:text-fg">Details</summary>
              <pre className="mt-1 overflow-x-auto rounded-md bg-surface-1 p-2 font-mono text-xs text-fg-muted ring-1 ring-line">{JSON.stringify(a.metadata, null, 2)}</pre>
            </details>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
