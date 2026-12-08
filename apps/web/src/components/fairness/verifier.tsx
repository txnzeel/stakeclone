"use client";

import type { SlotSymbol } from "@stakeclone/game-engines/rules";
import { Alert, Button, Card, CardHeader, Field, Input, Segmented, Select } from "@stakeclone/ui";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatMultiplier } from "@/lib/format";
import { SlotGlyph } from "../games/slot-symbols";
import { SeedValue } from "./copy-button";

const VERIFIABLE = ["dice", "limbo", "plinko", "roulette", "slots", "crash"] as const;
type Game = (typeof VERIFIABLE)[number];

interface VerifyResponse {
  serverSeedHash: string;
  edgeBp?: number;
  result: {
    roll?: number;
    win?: boolean;
    resultBp?: number;
    slot?: number;
    path?: (0 | 1)[];
    number?: number;
    grid?: SlotSymbol[][];
    crashBp?: number;
    multiplierBp?: number;
  };
}

/** Games whose payouts depend on the house edge recorded with each round. */
const EDGE_GAMES: readonly Game[] = ["dice", "limbo", "plinko", "crash"];

const isGame = (g: string | null): g is Game => !!g && (VERIFIABLE as readonly string[]).includes(g);

export function Verifier() {
  const sp = useSearchParams();
  const [game, setGame] = useState<Game>(isGame(sp.get("game")) ? (sp.get("game") as Game) : "dice");
  const [serverSeed, setServerSeed] = useState(sp.get("serverSeed") ?? "");
  const [clientSeed, setClientSeed] = useState(sp.get("clientSeed") ?? "");
  const [nonce, setNonce] = useState(sp.get("nonce") ?? "0");
  const [target, setTarget] = useState(sp.get("target") ? (Number(sp.get("target")) / 100).toFixed(2) : "50.00");
  const [direction, setDirection] = useState<"under" | "over">(sp.get("direction") === "over" ? "over" : "under");
  const [targetX, setTargetX] = useState(sp.get("targetBp") ? (Number(sp.get("targetBp")) / 10_000).toFixed(2) : "2.00");
  const [rows, setRows] = useState<8 | 12 | 16>(([8, 12, 16] as const).find((r) => String(r) === sp.get("rows")) ?? 12);
  const [risk, setRisk] = useState<"low" | "medium" | "high">((["low", "medium", "high"] as const).find((r) => r === sp.get("risk")) ?? "medium");
  const [edgeBp, setEdgeBp] = useState<100 | 300>(sp.get("edgeBp") === "100" ? 100 : 300);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [res, setRes] = useState<{ game: Game; data: VerifyResponse } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const gameParams =
      game === "dice"
        ? { target: Math.round(Number(target) * 100), direction }
        : game === "limbo"
          ? { targetBp: Math.round(Number(targetX) * 100) * 100 }
          : game === "plinko"
            ? { rows, risk }
            : {};
    const params = EDGE_GAMES.includes(game) ? { ...gameParams, edgeBp } : undefined;
    try {
      const data = await api<VerifyResponse>("/v1/fairness/verify", {
        method: "POST",
        body: { game, serverSeed: serverSeed.trim().toLowerCase(), clientSeed: clientSeed.trim(), nonce: Number(nonce), ...(params ? { params } : {}) },
      });
      setRes({ game, data });
    } catch (err) {
      setRes(null);
      setError(errorMessage(err));
      if (err instanceof ApiError && err.fields) setFields(err.fields);
    } finally {
      setBusy(false);
    }
  }

  const r = res?.data.result;
  return (
    <Card>
      <CardHeader title="Verify a result" description="Paste a revealed server seed, your client seed and the round's nonce. The calculation runs the same engine code that settled your bet." />
      <form onSubmit={submit} className="grid gap-4 p-5 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Field label="Game" htmlFor="v-game">
            <Select id="v-game" value={game} onChange={(e) => setGame(e.target.value as Game)}>
              {VERIFIABLE.map((g) => (
                <option key={g} value={g}>
                  {g[0]!.toUpperCase() + g.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Server seed (revealed)" htmlFor="v-server" error={fields.serverSeed} hint="64 hex characters, shown after you rotate your seed pair.">
            <Input id="v-server" value={serverSeed} onChange={(e) => setServerSeed(e.target.value)} className="font-mono" spellCheck={false} autoComplete="off" required />
          </Field>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <Field label="Client seed" htmlFor="v-client" error={fields.clientSeed}>
              <Input id="v-client" value={clientSeed} onChange={(e) => setClientSeed(e.target.value)} className="font-mono" spellCheck={false} autoComplete="off" required />
            </Field>
            <Field label="Nonce" htmlFor="v-nonce" error={fields.nonce}>
              <Input id="v-nonce" inputMode="numeric" value={nonce} onChange={(e) => setNonce(e.target.value.replace(/\D/g, ""))} required />
            </Field>
          </div>
          {game === "dice" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Target" htmlFor="v-target">
                <Input id="v-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Direction</span>
                <Segmented label="Direction" value={direction} onChange={setDirection} options={[{ value: "under", label: "Under" }, { value: "over", label: "Over" }]} />
              </div>
            </div>
          ) : game === "limbo" ? (
            <Field label="Target multiplier" htmlFor="v-limbo">
              <Input id="v-limbo" inputMode="decimal" value={targetX} onChange={(e) => setTargetX(e.target.value)} />
            </Field>
          ) : game === "plinko" ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Rows</span>
                <Segmented label="Rows" value={rows} onChange={setRows} options={[{ value: 8, label: "8" }, { value: 12, label: "12" }, { value: 16, label: "16" }]} />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Risk</span>
                <Segmented label="Risk" value={risk} onChange={setRisk} options={[{ value: "low", label: "Low" }, { value: "medium", label: "Med" }, { value: "high", label: "High" }]} />
              </div>
            </div>
          ) : null}
          {EDGE_GAMES.includes(game) ? (
            <div>
              <Segmented
                label="House edge"
                value={edgeBp}
                onChange={setEdgeBp}
                options={[
                  { value: 300, label: "3% (current)" },
                  { value: 100, label: "1% (earlier rounds)" },
                ]}
              />
              <p className="mt-1 text-xs text-fg-subtle">Use the edge the round was played at. Links from your history fill this in.</p>
            </div>
          ) : null}
          <Button type="submit" loading={busy} disabled={!serverSeed.trim() || !clientSeed.trim() || nonce === ""} data-testid="verify">
            Verify
          </Button>
        </div>
        <div className="flex flex-col gap-3" aria-live="polite">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {res && r ? (
            <>
              <SeedValue label="SHA-256 of the server seed" value={res.data.serverSeedHash} />
              <p className="text-xs text-fg-subtle">This must match the hash you were shown before playing.</p>
              <div className="rounded-xl bg-surface-1 p-4 ring-1 ring-line" data-testid="verify-result">
                <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Result</p>
                {res.game === "dice" ? (
                  <p className="font-mono text-3xl font-bold">{((r.roll ?? 0) / 100).toFixed(2)}</p>
                ) : res.game === "limbo" ? (
                  <p className="font-mono text-3xl font-bold">{formatMultiplier(r.resultBp ?? 0)}</p>
                ) : res.game === "plinko" ? (
                  <p className="font-mono text-3xl font-bold">
                    Slot {r.slot} <span className="text-base text-fg-muted">path {r.path?.map((p) => (p ? "R" : "L")).join("")}</span>
                  </p>
                ) : res.game === "roulette" ? (
                  <p className="font-mono text-3xl font-bold">{r.number}</p>
                ) : res.game === "crash" ? (
                  <p className="font-mono text-3xl font-bold">Crashed at {formatMultiplier(r.crashBp ?? 0)}</p>
                ) : (
                  <div className="mt-2 grid w-40 grid-cols-3 gap-1">
                    {r.grid?.flatMap((row, i) => row.map((s, j) => <SlotGlyph key={`${i}-${j}`} symbol={s} className="size-12 rounded-md bg-surface-3 p-1" />))}
                  </div>
                )}
                {r.multiplierBp !== undefined ? (
                  <p className="mt-2 text-sm text-fg-muted">
                    Pays <span className="font-mono text-fg">{formatMultiplier(r.multiplierBp)}</span>
                    {r.win !== undefined ? (r.win ? " · win" : " · loss") : ""}
                  </p>
                ) : null}
                {res.data.edgeBp !== undefined ? (
                  <p className="mt-1 text-xs text-fg-subtle">Computed at a {res.data.edgeBp / 100}% house edge.</p>
                ) : null}
              </div>
            </>
          ) : !error ? (
            <div className="grid h-full min-h-40 place-items-center rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-muted">
              The recomputed result will appear here.
            </div>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
