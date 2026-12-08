import Link from "next/link";
import { BRAND_NAME } from "@stakeclone/shared";
import { Logo } from "./logo";
import { isReady } from "./nav";

const FOOTER: { title: string; links: [string, string][] }[] = [
  { title: "Play", links: [["/casino", "Casino"], ["/sports", "Sports"], ["/leaderboard", "Leaderboard"]] },
  { title: "Trust", links: [["/fairness", "Provably fair"], ["/responsible-gaming", "Responsible gaming"], ["/terms", "Terms"]] },
  { title: "Account", links: [["/wallet", "Wallet"], ["/vip", "VIP club"], ["/account/settings", "Settings"]] },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line px-4 py-10 text-sm text-fg-muted lg:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-xs leading-relaxed">
            {BRAND_NAME} is a demonstration product. All balances are play-money demo credits with no cash value. There are no real-money
            deposits, withdrawals or prizes, and credits can never be exchanged for money or crypto.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 text-xs">
            <span className="grid size-7 place-items-center rounded-full border border-fg-subtle text-[10px] font-bold">18+</span>
            Registration is limited to adults aged 18 and over.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 sm:grid-cols-3">
          {FOOTER.map((col) => {
            const links = col.links.filter(([href]) => isReady(href));
            return links.length ? (
              <div key={col.title} className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{col.title}</p>
                {links.map(([href, label]) => (
                  <Link key={href} href={href} className="hover:text-fg">
                    {label}
                  </Link>
                ))}
              </div>
            ) : null;
          })}
        </div>
      </div>
    </footer>
  );
}

export function DemoNotice() {
  return (
    <div className="border-b border-brand/20 bg-brand/10 px-4 py-1.5 text-center text-xs font-medium text-brand-soft" data-testid="demo-notice">
      Demo only: no real money. Play-money credits have no cash value.
    </div>
  );
}
