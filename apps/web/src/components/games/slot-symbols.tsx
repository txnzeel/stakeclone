import type { SlotSymbol } from "@stakeclone/game-engines/rules";

/** Original forest-themed slot symbols, drawn as simple inline SVG. */
export function SlotGlyph({ symbol, className }: { symbol: SlotSymbol; className?: string }) {
  const common = { viewBox: "0 0 48 48", className, "aria-label": symbol, role: "img" } as const;
  switch (symbol) {
    case "leaf":
      return (
        <svg {...common}>
          <path d="M10 38C10 20 22 10 40 8c-1 20-12 30-30 30Z" fill="#34d399" />
          <path d="M10 38 30 18" stroke="#065f46" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "acorn":
      return (
        <svg {...common}>
          <ellipse cx="24" cy="29" rx="10" ry="12" fill="#b45309" />
          <path d="M11 22c0-7 6-11 13-11s13 4 13 11Z" fill="#78350f" />
          <path d="M24 11V6" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "mushroom":
      return (
        <svg {...common}>
          <path d="M6 24C6 14 14 8 24 8s18 6 18 16Z" fill="#ef4444" />
          <circle cx="16" cy="17" r="3" fill="#fee2e2" />
          <circle cx="29" cy="14" r="2.5" fill="#fee2e2" />
          <circle cx="33" cy="20" r="2" fill="#fee2e2" />
          <path d="M18 24h12v12a6 6 0 0 1-12 0Z" fill="#fef3c7" />
        </svg>
      );
    case "flower":
      return (
        <svg {...common}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="24" cy="13" rx="6" ry="9" fill="#f0abfc" transform={`rotate(${a} 24 24)`} />
          ))}
          <circle cx="24" cy="24" r="6" fill="#facc15" />
        </svg>
      );
    case "crystal":
      return (
        <svg {...common}>
          <path d="M24 4 38 18 24 44 10 18Z" fill="#67e8f9" />
          <path d="M24 4 30 18 24 44 18 18Z" fill="#22d3ee" />
          <path d="M10 18h28" stroke="#0e7490" strokeWidth="1.5" />
        </svg>
      );
    case "sun":
      return (
        <svg {...common}>
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d="M24 2v8" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" transform={`rotate(${i * 45} 24 24)`} />
          ))}
          <circle cx="24" cy="24" r="10" fill="#facc15" />
        </svg>
      );
    case "wild":
      return (
        <svg {...common}>
          <rect x="4" y="10" width="40" height="28" rx="8" fill="#10b981" />
          <text x="24" y="30" textAnchor="middle" fontSize="13" fontWeight="900" fill="#03140d" fontFamily="system-ui">
            WILD
          </text>
        </svg>
      );
  }
}
