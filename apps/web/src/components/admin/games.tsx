"use client";

import { CREDIT_AMOUNT_PATTERN, minorToInput, parseCredits } from "@stakeclone/shared";
import { Alert, Badge, Button, Card, cx, Input, PageHeader, Skeleton } from "@stakeclone/ui";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useToast } from "@/providers/toast";
import { td, th } from "./common";

interface GameConfigRow {
  game: string;
  slug: string;
  name: string;
  enabled: boolean;
  minBet: string;
  maxBet: string;
}

function GameRow({ g, onSaved }: { g: GameConfigRow; onSaved: (rows: GameConfigRow[]) => void }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(g.enabled);
  const [minBet, setMin] = useState(minorToInput(g.minBet));
  const [maxBet, setMax] = useState(minorToInput(g.maxBet));
  const [busy, setBusy] = useState(false);

  const valid = CREDIT_AMOUNT_PATTERN.test(minBet) && CREDIT_AMOUNT_PATTERN.test(maxBet) && Number(minBet) > 0 && parseCredits(maxBet) >= parseCredits(minBet);
  const dirty = enabled !== g.enabled || minBet !== minorToInput(g.minBet) || maxBet !== minorToInput(g.maxBet);

  async function save() {
    setBusy(true);
    try {
      onSaved(await api<GameConfigRow[]>(`/v1/admin/games/${g.slug}`, { method: "PUT", body: { enabled, minBet, maxBet } }));
      toast({ tone: "success", title: `${g.name} updated` });
    } catch (err) {
      toast({ tone: "error", title: `Couldn't update ${g.name}`, body: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr className="border-b border-line/60 last:border-0">
      <td className={cx(td, "font-semibold")}>{g.name}</td>
      <td className={td}>
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-4 accent-emerald-500" aria-label={`${g.name} enabled`} />
          {enabled ? <Badge tone="brand">Enabled</Badge> : <Badge tone="danger">Disabled</Badge>}
        </label>
      </td>
      <td className={td}>
        <Input aria-label={`${g.name} minimum bet`} value={minBet} onChange={(e) => setMin(e.target.value.trim())} inputMode="decimal" className="w-28" />
      </td>
      <td className={td}>
        <Input aria-label={`${g.name} maximum bet`} value={maxBet} onChange={(e) => setMax(e.target.value.trim())} inputMode="decimal" className="w-28" />
      </td>
      <td className={cx(td, "text-right")}>
        <Button size="sm" onClick={() => void save()} disabled={!dirty || !valid} loading={busy}>
          Save
        </Button>
        {!valid ? <p className="mt-1 text-xs text-red-300">Min must be &gt; 0 and ≤ max</p> : null}
      </td>
    </tr>
  );
}

export function AdminGames() {
  const { data, error, setData } = useApi<GameConfigRow[]>("/v1/admin/games");
  return (
    <>
      <PageHeader title="Games" description="Turn games on or off and set demo bet limits. Changes apply to new rounds immediately; open rounds finish normally." />
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4">
            <Alert tone="danger">{error.message}</Alert>
          </div>
        ) : !data ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>Game</th>
                  <th className={th}>Availability</th>
                  <th className={th}>Min bet</th>
                  <th className={th}>Max bet</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {data.map((g) => (
                  // Key on saved values so the row's inputs reset to the server's state after a save.
                  <GameRow key={`${g.slug}:${g.enabled}:${g.minBet}:${g.maxBet}`} g={g} onSaved={setData} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
