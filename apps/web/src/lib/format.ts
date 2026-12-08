import { formatCredits, formatMultiplier } from "@stakeclone/shared";

export { formatCredits, formatMultiplier };

export const credits = (minor: string | bigint | null | undefined, compact = false): string =>
  minor === null || minor === undefined ? "–" : formatCredits(minor, { compact });

export const signedCredits = (minor: string | bigint): string => {
  const v = BigInt(minor);
  return `${v > 0n ? "+" : v < 0n ? "−" : ""}${formatCredits(v < 0n ? -v : v)}`;
};

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const timeOnly = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const dateOnly = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

export const fmtDateTime = (iso: string | null | undefined) => (iso ? dateTime.format(new Date(iso)) : "–");
export const fmtTime = (iso: string) => timeOnly.format(new Date(iso));
export const fmtDay = (iso: string) => dateOnly.format(new Date(iso));

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const pct = (bp: number) => `${(bp / 100).toFixed(bp % 100 === 0 ? 0 : 1)}%`;

const LEDGER_LABELS: Record<string, string> = {
  WELCOME_CREDIT: "Welcome credit",
  DEMO_DEPOSIT: "Demo top-up",
  DEMO_WITHDRAWAL: "Demo withdrawal",
  BET: "Bet",
  PAYOUT: "Payout",
  REFUND: "Refund",
  ADMIN_ADJUSTMENT: "Adjustment",
};
export const ledgerLabel = (t: string) => LEDGER_LABELS[t] ?? t;
