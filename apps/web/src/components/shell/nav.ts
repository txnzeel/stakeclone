import { GAMES } from "@stakeclone/shared";
import type { SVGProps } from "react";
import {
  GAME_ICONS,
  IconBall,
  IconBell,
  IconCards,
  IconChart,
  IconCrown,
  IconFingerprint,
  IconHistory,
  IconHome,
  IconMegaphone,
  IconScroll,
  IconSettings,
  IconShield,
  IconTicket,
  IconTrophy,
  IconUser,
  IconUsers,
  IconWallet,
  IconGamepad,
} from "../icons";

export interface NavItem {
  href: string;
  label: string;
  icon: (p: SVGProps<SVGSVGElement>) => React.JSX.Element;
  /** Match nested routes too (e.g. /casino/dice for /casino). */
  prefix?: boolean;
}
export interface NavSection {
  title?: string;
  items: NavItem[];
  auth?: boolean;
  admin?: boolean;
}

export const NAV: NavSection[] = [
  {
    items: [
      { href: "/", label: "Home", icon: IconHome },
      { href: "/casino", label: "Casino", icon: IconCards },
      { href: "/sports", label: "Sports", icon: IconBall },
    ],
  },
  {
    title: "Originals",
    items: GAMES.map((g) => ({ href: `/casino/${g.slug}`, label: g.name, icon: GAME_ICONS[g.slug] })),
  },
  {
    title: "Community",
    items: [
      { href: "/vip", label: "VIP club", icon: IconCrown },
      { href: "/leaderboard", label: "Leaderboard", icon: IconTrophy },
    ],
  },
  {
    title: "My account",
    auth: true,
    items: [
      { href: "/account", label: "Dashboard", icon: IconUser },
      { href: "/wallet", label: "Wallet", icon: IconWallet, prefix: true },
      { href: "/sports/bets", label: "My bets", icon: IconTicket },
      { href: "/account/history", label: "Game history", icon: IconHistory },
      { href: "/account/achievements", label: "Achievements", icon: IconTrophy },
      { href: "/account/notifications", label: "Notifications", icon: IconBell },
      { href: "/account/fairness", label: "Provably fair", icon: IconFingerprint },
      { href: "/account/responsible-gaming", label: "Responsible gaming", icon: IconShield },
      { href: "/account/settings", label: "Settings", icon: IconSettings },
    ],
  },
  {
    title: "Admin",
    auth: true,
    admin: true,
    items: [
      { href: "/admin", label: "Overview", icon: IconChart },
      { href: "/admin/users", label: "Users", icon: IconUsers },
      { href: "/admin/games", label: "Games", icon: IconGamepad },
      { href: "/admin/transactions", label: "Transactions", icon: IconWallet },
      { href: "/admin/sports", label: "Sportsbook", icon: IconBall },
      { href: "/admin/banners", label: "Promotions", icon: IconMegaphone },
      { href: "/admin/audit", label: "Audit log", icon: IconScroll },
    ],
  },
];

export function isActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || (!!item.prefix && pathname.startsWith(item.href + "/")) || (item.href === "/casino" && pathname.startsWith("/casino/"));
}

/**
 * Routes that are implemented. Navigation hides anything else so there are no dead links while the
 * remaining phases are built. Remove entries' gating by adding their paths here.
 */
export const READY_ROUTES = new Set<string>([
  "/",
  "/casino",
  "/casino/dice",
  "/casino/mines",
  "/casino/plinko",
  "/casino/limbo",
  "/casino/crash",
  "/casino/roulette",
  "/casino/blackjack",
  "/casino/slots",
  "/sports",
  "/sports/bets",
  "/wallet",
  "/account",
  "/account/notifications",
  "/account/responsible-gaming",
  "/terms",
  "/vip",
  "/leaderboard",
  "/fairness",
  "/account/fairness",
  "/account/history",
  "/account/achievements",
  "/account/settings",
  "/admin",
  "/admin/users",
  "/admin/games",
  "/admin/transactions",
  "/admin/sports",
  "/admin/banners",
  "/admin/audit",
  "/responsible-gaming",
  "/login",
  "/register",
]);
export const isReady = (href: string) => READY_ROUTES.has(href.split("?")[0]!);
