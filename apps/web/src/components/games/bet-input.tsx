"use client";

import { CREDIT_AMOUNT_PATTERN, formatCredits, type GameConfigDto, minorToInput, parseCredits } from "@stakeclone/shared";
import { Field, Input } from "@stakeclone/ui";
import { useAuth } from "@/providers/auth";

/** Validates a bet amount string against the game's limits and the player's balance. */
export function betError(amount: string, config?: GameConfigDto, balance?: string): string | null {
  if (!CREDIT_AMOUNT_PATTERN.test(amount.trim())) return "Enter an amount with up to 2 decimals";
  const v = parseCredits(amount.trim());
  if (config && v < BigInt(config.minBet)) return `Minimum bet is ${formatCredits(config.minBet)}`;
  if (config && v > BigInt(config.maxBet)) return `Maximum bet is ${formatCredits(config.maxBet)}`;
  if (balance !== undefined && v > BigInt(balance)) return "Not enough demo credits";
  return null;
}

export function BetInput({
  value,
  onChange,
  config,
  disabled,
  label = "Bet amount",
  id = "bet-amount",
}: {
  value: string;
  onChange: (v: string) => void;
  config?: GameConfigDto;
  disabled?: boolean;
  label?: string;
  id?: string;
}) {
  const { me } = useAuth();
  const err = value ? betError(value, config, me?.balance) : null;
  const scale = (num: bigint, den: bigint) => {
    if (!CREDIT_AMOUNT_PATTERN.test(value.trim())) return;
    let v = (parseCredits(value.trim()) * num) / den;
    if (config) {
      if (v < BigInt(config.minBet)) v = BigInt(config.minBet);
      if (v > BigInt(config.maxBet)) v = BigInt(config.maxBet);
    }
    onChange(minorToInput(v));
  };
  const btn = "h-full px-3 text-xs font-bold text-fg-muted hover:bg-surface-4 hover:text-fg disabled:opacity-50";
  return (
    <Field label={label} htmlFor={id} error={err ?? undefined}>
      <div className="flex h-10 overflow-hidden rounded-lg border border-line bg-surface-1 focus-within:border-brand">
        <Input
          id={id}
          inputMode="decimal"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={err ? true : undefined}
          className="h-full rounded-none border-0 bg-transparent focus:ring-0"
        />
        <button type="button" className={btn + " border-l border-line"} disabled={disabled} onClick={() => scale(1n, 2n)} aria-label="Halve bet">
          ½
        </button>
        <button type="button" className={btn + " border-l border-line"} disabled={disabled} onClick={() => scale(2n, 1n)} aria-label="Double bet">
          2×
        </button>
      </div>
    </Field>
  );
}
