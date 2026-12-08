import type { ReactNode } from "react";
import { IconLeaf } from "../icons";

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface-2 md:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-900/60 via-surface-3 to-surface-1 p-8 md:flex">
        <div className="absolute -right-16 -top-16 size-64 rounded-full bg-brand/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 size-56 rounded-full bg-lime-400/10 blur-3xl" />
        <IconLeaf className="relative size-10 text-brand" />
        <div className="relative">
          <p className="text-2xl font-bold leading-tight">Eight original games. A mock sportsbook. Zero real money.</p>
          <ul className="mt-5 flex flex-col gap-2 text-sm text-fg-muted">
            <li>• 1,000 free demo credits on sign-up</li>
            <li>• Provably fair outcomes you can verify</li>
            <li>• Limits, cool-offs and self-exclusion built in</li>
          </ul>
        </div>
        <p className="relative text-xs text-fg-subtle">Demo credits have no cash value and cannot be withdrawn as money.</p>
      </div>
      <div className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-fg-muted">{subtitle}</p>
        <div className="mt-6">{children}</div>
        <div className="mt-6 text-center text-sm text-fg-muted">{footer}</div>
      </div>
    </div>
  );
}
