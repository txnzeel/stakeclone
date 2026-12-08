import { BRAND_NAME, MIN_AGE_YEARS } from "@stakeclone/shared";
import { Card, PageHeader } from "@stakeclone/ui";

export const metadata = { title: "Demo terms" };

export default function TermsPage() {
  const items = [
    `${BRAND_NAME} is a demonstration product. It is not a gambling service and accepts no real money.`,
    "All balances are play-money demo credits. They have no cash value and can never be withdrawn, sold, or exchanged for money, crypto, goods or services.",
    "Demo top-ups and withdrawals are simulated. No payment details are ever collected.",
    `You must be ${MIN_AGE_YEARS} or older to create an account.`,
    "Sportsbook fixtures, teams and results are fictional and simulated.",
    "We may reset, adjust or remove demo balances and accounts at any time, for example to correct errors.",
    "Responsible gaming tools (limits, cool-off, self-exclusion) apply to your demo account and are enforced on our servers.",
  ];
  return (
    <>
      <PageHeader title="Demo terms" description="Plain-language terms for using this demo." />
      <Card className="p-6">
        <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm text-fg-muted">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </Card>
    </>
  );
}
