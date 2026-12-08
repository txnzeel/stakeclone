import Link from "next/link";
import { BRAND_NAME } from "@stakeclone/shared";
import { IconLeaf } from "../icons";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2 font-bold tracking-tight text-fg" aria-label={`${BRAND_NAME} home`}>
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-brand to-lime-400 text-brand-ink shadow-[0_0_20px_-4px_rgba(16,185,129,0.8)] transition-transform group-hover:rotate-[-8deg]">
        <IconLeaf className="size-5" strokeWidth={2.4} />
      </span>
      {compact ? null : <span className="text-lg">{BRAND_NAME}</span>}
    </Link>
  );
}
