"use client";

import { type FairnessDto } from "@stakeclone/shared";
import { Alert, Button, Card, CardHeader, Field, Input, PageHeader, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useToast } from "@/providers/toast";
import { SeedValue } from "./copy-button";

const CLIENT_SEED = /^[\w-]{1,64}$/;

export function SeedSettings() {
  const toast = useToast();
  const { data, error, setData } = useApi<FairnessDto>("/v1/fairness");
  const [clientSeed, setClientSeed] = useState("");
  const [busy, setBusy] = useState<"rotate" | "client" | null>(null);

  async function rotate(body?: { clientSeed: string }) {
    setBusy(body ? "client" : "rotate");
    try {
      const next = await api<FairnessDto>(body ? "/v1/fairness/client-seed" : "/v1/fairness/rotate", { method: body ? "PUT" : "POST", body: body ?? {} });
      setData(next);
      setClientSeed("");
      toast({ tone: "success", title: "Seed pair rotated", body: "Your previous server seed is now revealed below." });
    } catch (err) {
      toast({
        tone: "error",
        title: err instanceof ApiError && err.code === "ROUND_IN_PROGRESS" ? "Finish your open round first" : "Couldn't rotate seeds",
        body: errorMessage(err),
      });
    } finally {
      setBusy(null);
    }
  }

  function submitClient(e: FormEvent) {
    e.preventDefault();
    if (CLIENT_SEED.test(clientSeed.trim())) void rotate({ clientSeed: clientSeed.trim() });
  }

  const invalid = clientSeed.trim() !== "" && !CLIENT_SEED.test(clientSeed.trim());
  const prev = data?.previous;

  return (
    <>
      <PageHeader
        title="Provably fair seeds"
        description={
          <>
            Your active seed pair decides every casino result. <Link href="/fairness" className="text-brand hover:underline">How it works</Link>
          </>
        }
      />
      {error ? <Alert tone="danger">{error.message}</Alert> : null}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Active seed pair" description="The server seed stays secret until you rotate. Its hash is your proof it can't change." />
          <div className="flex flex-col gap-4 p-5">
            {!data ? (
              <>
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-8 w-32" />
              </>
            ) : (
              <>
                <SeedValue label="Server seed hash (SHA-256)" value={data.serverSeedHash} />
                <SeedValue label="Client seed" value={data.clientSeed} />
                <p className="text-sm text-fg-muted">
                  Next nonce: <span className="font-mono text-fg" data-testid="nonce">{data.nonce}</span> · bets placed with this pair: {data.nonce}
                </p>
              </>
            )}
            <form onSubmit={submitClient} className="flex flex-col gap-2 border-t border-line pt-4">
              <Field label="New client seed" htmlFor="client-seed" error={invalid ? "Letters, numbers, - and _ only (max 64)" : undefined} hint="Setting a client seed also rotates and reveals the server seed.">
                <Input id="client-seed" value={clientSeed} onChange={(e) => setClientSeed(e.target.value)} maxLength={64} placeholder="e.g. my-lucky-seed" autoComplete="off" spellCheck={false} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={!clientSeed.trim() || invalid || busy !== null} loading={busy === "client"}>
                  Use this client seed
                </Button>
                <Button type="button" variant="secondary" onClick={() => void rotate()} disabled={busy !== null || !data} loading={busy === "rotate"} data-testid="rotate">
                  Rotate seed pair
                </Button>
              </div>
            </form>
          </div>
        </Card>
        <Card>
          <CardHeader title="Previous seed pair" description="Revealed when you last rotated. Use it to check any round played with it." />
          <div className="flex flex-col gap-4 p-5">
            {!data ? (
              <Skeleton className="h-40" />
            ) : prev ? (
              <>
                <SeedValue label="Server seed (revealed)" value={prev.serverSeed} />
                <SeedValue label="Its hash" value={prev.serverSeedHash} />
                <SeedValue label="Client seed" value={prev.clientSeed} />
                <p className="text-sm text-fg-muted">
                  Covers nonces 0 to {Math.max(0, prev.finalNonce - 1)} ({prev.finalNonce} bets).
                </p>
                <Link
                  href={`/fairness?serverSeed=${prev.serverSeed}&clientSeed=${encodeURIComponent(prev.clientSeed)}&nonce=0`}
                  className="self-start rounded-lg bg-surface-4 px-4 py-2 text-sm font-semibold hover:bg-line-strong"
                >
                  Open in verifier
                </Link>
              </>
            ) : (
              <p className="text-sm text-fg-muted">You haven&apos;t rotated yet. Rotate to reveal your current server seed and start a new pair.</p>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
