import { buttonClasses, Card, PageHeader } from "@stakeclone/ui";
import Link from "next/link";

export const metadata = { title: "Responsible gaming" };

const TOOLS = [
  ["Daily limits", "Cap how much you top up, wager or lose each day. Tightening a limit applies at once; loosening waits 24 hours."],
  ["Reality checks", "Get a reminder every 10 to 480 minutes showing how long you have been playing."],
  ["Cool-off", "Pause play and top-ups for 24 hours, 3 days or 7 days. It cannot be cancelled early."],
  ["Self-exclusion", "Lock your account for 1 to 12 months. Staff cannot lift it early."],
];

export default function ResponsibleGamingInfo() {
  return (
    <>
      <PageHeader title="Responsible gaming" description="Even with play money, healthy habits matter. These tools are enforced on our servers." />
      <div className="grid gap-4 md:grid-cols-2">
        {TOOLS.map(([t, d]) => (
          <Card key={t} className="p-5">
            <h2 className="font-semibold">{t}</h2>
            <p className="mt-1 text-sm text-fg-muted">{d}</p>
          </Card>
        ))}
      </div>
      <div className="mt-6">
        <Link href="/account/responsible-gaming" className={buttonClasses()}>
          Manage my limits
        </Link>
      </div>
    </>
  );
}
