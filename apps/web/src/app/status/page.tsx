import { Button } from "@stakeclone/ui";
import { DEMO_CURRENCY } from "@stakeclone/shared";

export const metadata = { title: "Status · Stakeclone" };

/** Scaffold check: proves the shared and ui workspace packages resolve in the web app. */
export default function StatusPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Stakeclone scaffold</h1>
      <p className="text-sm text-zinc-500">
        Demo-only build. Currency: <code data-testid="demo-currency">{DEMO_CURRENCY}</code>
      </p>
      <Button data-testid="ui-button" type="button">
        Shared UI button
      </Button>
    </main>
  );
}
