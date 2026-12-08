"use client";

import { buttonClasses, cx, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { credits } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { IconBell, IconChevronRight, IconCrown, IconLogout, IconMenu, IconSettings, IconShield, IconUser, IconWallet, IconX } from "../icons";
import { Logo } from "./logo";
import { isReady } from "./nav";
import { SidebarNav, SidebarSkeleton } from "./sidebar";

export function Header() {
  const { status, me, logout } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
  }, [drawer]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl">
        <div className="flex h-16 items-center gap-3 px-4 lg:px-6">
          <button type="button" className="rounded-lg p-2 text-fg-muted hover:bg-surface-3 hover:text-fg lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu">
            <IconMenu className="size-5" />
          </button>
          <Logo />
          <div className="ml-auto flex items-center gap-2">
            {status === "loading" ? (
              <Skeleton className="h-9 w-40" />
            ) : me ? (
              <>
                <Link
                  href="/wallet"
                  className="flex h-10 items-center gap-2 rounded-lg bg-surface-2 pl-3 pr-1 ring-1 ring-line transition hover:ring-line-strong"
                  aria-label={`Demo balance ${credits(me.balance)} credits. Open wallet`}
                >
                  <span className="text-sm font-semibold tabular-nums text-fg" data-testid="header-balance">
                    {credits(me.balance)}
                  </span>
                  <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-fg-subtle sm:inline">demo</span>
                  <span className="grid size-8 place-items-center rounded-md bg-brand text-brand-ink">
                    <IconWallet className="size-4" />
                  </span>
                </Link>
                <Link href="/account/notifications" className="relative rounded-lg p-2.5 text-fg-muted hover:bg-surface-3 hover:text-fg" aria-label={`Notifications${me.unreadNotifications ? `, ${me.unreadNotifications} unread` : ""}`}>
                  <IconBell className="size-5" />
                  {me.unreadNotifications > 0 ? (
                    <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">
                      {me.unreadNotifications > 9 ? "9+" : me.unreadNotifications}
                    </span>
                  ) : null}
                </Link>
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenu((m) => !m)}
                    className="flex items-center gap-2 rounded-lg p-1.5 pr-2 hover:bg-surface-3"
                    aria-haspopup="menu"
                    aria-expanded={menu}
                    data-testid="user-menu"
                  >
                    <span className="grid size-8 place-items-center rounded-full bg-surface-4 text-sm font-bold uppercase text-brand-soft ring-1 ring-line-strong">
                      {me.user.username.slice(0, 1)}
                    </span>
                    <span className="hidden max-w-28 truncate text-sm font-medium md:inline">{me.user.username}</span>
                  </button>
                  {menu ? (
                    <div role="menu" className="absolute right-0 mt-2 w-64 animate-rise overflow-hidden rounded-xl border border-line bg-surface-2 shadow-2xl">
                      <div className="border-b border-line px-4 py-3">
                        <p className="truncate text-sm font-semibold">{me.user.username}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-fg-muted">
                          <IconCrown className="size-3.5 text-gold" /> {me.vip.name}
                        </p>
                      </div>
                      {[
                        { href: "/account", label: "Dashboard", icon: IconUser },
                        { href: "/wallet", label: "Wallet", icon: IconWallet },
                        { href: "/account/responsible-gaming", label: "Responsible gaming", icon: IconShield },
                        { href: "/account/settings", label: "Settings", icon: IconSettings },
                      ].filter((l) => isReady(l.href)).map((l) => (
                        <Link key={l.href} role="menuitem" href={l.href} onClick={() => setMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-fg-muted hover:bg-surface-3 hover:text-fg">
                          <l.icon className="size-4" />
                          {l.label}
                        </Link>
                      ))}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={async () => {
                          setMenu(false);
                          await logout();
                          router.push("/");
                        }}
                        className="flex w-full items-center gap-3 border-t border-line px-4 py-2.5 text-left text-sm text-fg-muted hover:bg-surface-3 hover:text-fg"
                      >
                        <IconLogout className="size-4" /> Log out
                      </button>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-fg-muted hover:text-fg">
                  Log in
                </Link>
                <Link href="/register" className={buttonClasses()}>
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile navigation drawer */}
      <div className={cx("fixed inset-0 z-50 lg:hidden", drawer ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!drawer}>
        <div className={cx("absolute inset-0 bg-black/60 transition-opacity", drawer ? "opacity-100" : "opacity-0")} onClick={() => setDrawer(false)} />
        <aside
          className={cx(
            "absolute inset-y-0 left-0 flex w-72 flex-col border-r border-line bg-surface-1 transition-transform duration-200",
            drawer ? "translate-x-0" : "-translate-x-full",
          )}
          aria-label="Menu"
        >
          <div className="flex h-16 items-center justify-between px-4">
            <Logo />
            <button type="button" onClick={() => setDrawer(false)} className="rounded-lg p-2 text-fg-muted hover:bg-surface-3" aria-label="Close menu">
              <IconX className="size-5" />
            </button>
          </div>
          <div className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-6">
            {drawer ? (
              <Suspense fallback={<SidebarSkeleton />}>
                <SidebarNav onNavigate={() => setDrawer(false)} />
              </Suspense>
            ) : null}
          </div>
          {status === "anonymous" ? (
            <div className="border-t border-line p-4">
              <Link href="/register" onClick={() => setDrawer(false)} className="flex items-center justify-between rounded-lg bg-brand/10 px-3 py-2 text-sm font-semibold text-brand-soft">
                Create a demo account <IconChevronRight />
              </Link>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}
