"use client";

import { cx } from "@stakeclone/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/providers/auth";
import { isActive, isReady, NAV } from "./nav";

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { me } = useAuth();
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {NAV.map((s) => ({ ...s, items: s.items.filter((it) => isReady(it.href)) })).filter((s) => s.items.length > 0 && (!s.auth || me) && (!s.admin || me?.user.role === "ADMIN")).map((section, i) => (
        <div key={section.title ?? i}>
          {section.title ? <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">{section.title}</p> : null}
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-surface-4 text-fg shadow-[inset_2px_0_0_var(--color-brand)]" : "text-fg-muted hover:bg-surface-3 hover:text-fg",
                    )}
                  >
                    <Icon className={cx("size-[18px] shrink-0", active && "text-brand")} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SidebarSkeleton() {
  return (
    <div className="flex flex-col gap-2 px-3">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-lg bg-surface-3" />
      ))}
    </div>
  );
}
