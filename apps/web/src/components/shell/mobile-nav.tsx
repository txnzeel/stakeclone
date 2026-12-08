"use client";

import { cx } from "@stakeclone/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/providers/auth";
import { useBetSlip } from "@/providers/betslip";
import { useHydrated } from "@/lib/use-hydrated";
import { IconBall, IconCards, IconHome, IconTicket, IconUser } from "../icons";

export function MobileNav() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const session = useAuth();
  // Hydrates inside Suspense, possibly after the session loaded: match the server HTML first.
  const me = hydrated ? session.me : null;
  const slip = useBetSlip();
  const items = [
    { href: "/", label: "Home", icon: IconHome, active: pathname === "/" },
    { href: "/casino", label: "Casino", icon: IconCards, active: pathname.startsWith("/casino") },
    { href: "/sports", label: "Sports", icon: IconBall, active: pathname === "/sports" },
  ];
  return (
    <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface-1/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <ul className="grid grid-cols-5">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className={cx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", i.active ? "text-brand" : "text-fg-muted")}>
              <i.icon className="size-5" />
              {i.label}
            </Link>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => slip.setOpen(true)} className="relative flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-fg-muted">
            <IconTicket className="size-5" />
            Bet slip
            {hydrated && slip.picks.length > 0 ? (
              <span className="absolute right-[calc(50%-18px)] top-1 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">{slip.picks.length}</span>
            ) : null}
          </button>
        </li>
        <li>
          <Link href={me ? "/account" : "/login"} className={cx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", pathname.startsWith("/account") || pathname === "/login" ? "text-brand" : "text-fg-muted")}>
            <IconUser className="size-5" />
            {me ? "Account" : "Log in"}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
