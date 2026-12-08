import { Card, PageHeader, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { Suspense } from "react";
import { Verifier } from "@/components/fairness/verifier";

export const metadata = { title: "Provably fair" };

const STEPS = [
  {
    title: "1. We commit",
    body: "Before you play, the server generates a secret 64-character server seed and shows you its SHA-256 hash. The hash locks the seed in without revealing it.",
  },
  {
    title: "2. You contribute",
    body: "Your client seed is mixed into every result. You can change it at any time, so the server can't pick seeds that suit it.",
  },
  {
    title: "3. Every bet counts up",
    body: "Each round uses the next nonce. Results come from HMAC-SHA256(server seed, \"client seed:nonce:cursor\"), turned into numbers by each game's published rules.",
  },
  {
    title: "4. We reveal, you check",
    body: "Rotate your seed pair to reveal the old server seed. Hash it to confirm it matches the commitment, then recompute any past round below.",
  },
];

export default function FairnessPage() {
  return (
    <>
      <PageHeader
        title="Provably fair"
        description="Every Verdant result is computed on the server from seeds you can audit. Nothing here involves real money: it's a demo of how verifiable game outcomes work."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s) => (
          <Card key={s.title} className="p-4">
            <h2 className="font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-fg-muted">{s.body}</p>
          </Card>
        ))}
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Verifier />
      </Suspense>
      <p className="mt-4 text-sm text-fg-muted">
        Mines and Blackjack use the same byte stream to shuffle the board or deck; the full mine layout and dealt cards are shown on each settled round in your{" "}
        <Link href="/account/history" className="text-brand hover:underline">
          game history
        </Link>
        . Manage your seeds on the{" "}
        <Link href="/account/fairness" className="text-brand hover:underline">
          seed settings
        </Link>{" "}
        page.
      </p>
    </>
  );
}
