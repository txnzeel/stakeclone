"use client";

import { Badge, Button, cx } from "@stakeclone/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { NAV } from "../shell/nav";

const ADMIN_ITEMS = NAV.find((s) => s.admin)!.items;

/** Tab strip for the admin area; mirrors the sidebar's admin section. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="scrollbar-thin -mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-line px-1">
      {ADMIN_ITEMS.map((it) => {
        const active = it.href === "/admin" ? pathname === "/admin" : pathname.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium",
              active ? "border-brand text-fg" : "border-transparent text-fg-muted hover:text-fg",
            )}
          >
            <it.icon className="size-4" />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm text-fg-muted">
      <span>
        {total === 0 ? "No results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

const STATUS_TONE = { ACTIVE: "brand", SUSPENDED: "warning", SELF_EXCLUDED: "info", CLOSED: "danger" } as const;

export function UserStatusBadge({ status }: { status: keyof typeof STATUS_TONE }) {
  return <Badge tone={STATUS_TONE[status]}>{status.replace("_", " ").toLowerCase()}</Badge>;
}

/**
 * Destructive or irreversible action guarded by a second click. The confirm state times out so a
 * stray click later doesn't trigger it.
 */
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  loading,
  disabled,
  variant = "danger",
  size = "sm",
}: {
  children: ReactNode;
  confirmLabel: ReactNode;
  onConfirm: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "danger" | "primary" | "secondary";
  size?: "sm" | "md";
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      size={size}
      variant={armed ? variant : "secondary"}
      loading={loading}
      disabled={disabled}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  );
}

export const th = "px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-fg-subtle";
export const td = "px-4 py-2.5";
