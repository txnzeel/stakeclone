"use client";

import { cx } from "@stakeclone/ui";
import { useState } from "react";
import { IconCheck } from "../icons";

export function CopyButton({ value, label = "Copy", className }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
      className={cx("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-fg-muted ring-1 ring-line hover:text-fg", className)}
      aria-label={`${label} to clipboard`}
    >
      {copied ? <IconCheck className="size-3.5 text-win" /> : null}
      {copied ? "Copied" : label}
    </button>
  );
}

/** Long hex value on one line that wraps safely, with a copy button. */
export function SeedValue({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">{label}</p>
      <div className="flex items-start gap-2 rounded-lg bg-surface-1 px-3 py-2 ring-1 ring-line">
        <code className={cx("min-w-0 flex-1 break-all text-sm", mono && "font-mono")}>{value}</code>
        <CopyButton value={value} />
      </div>
    </div>
  );
}
