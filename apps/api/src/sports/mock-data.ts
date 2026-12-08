/**
 * Fictional sportsbook fixtures. Every team, league and score here is invented and clearly
 * labelled as mock data in the UI. No real-world sports data feed is used.
 */
export interface MockCompetition {
  slug: string;
  name: string;
  region: string;
  teams: string[];
}

export interface MockSport {
  slug: string;
  name: string;
  /** Market style used to build odds and settle results. */
  kind: 'football' | 'basketball' | 'tennis' | 'hockey' | 'esports';
  competitions: MockCompetition[];
}

export const MOCK_SPORTS: MockSport[] = [
  {
    slug: 'football',
    name: 'Football',
    kind: 'football',
    competitions: [
      {
        slug: 'verdant-premier',
        name: 'Verdant Premier League',
        region: 'Fictional',
        teams: ['Mossbridge FC', 'Larkfield United', 'Cedar Vale', 'Harrowgate Rovers', 'Port Ellis', 'Ashby Wanderers', 'Kingsmere City', 'Blackfen Athletic'],
      },
      {
        slug: 'coastal-cup',
        name: 'Coastal Cup',
        region: 'Fictional',
        teams: ['Saltmarsh SC', 'Gullhaven', 'Tidewater FC', 'Driftwood Town', 'Seacliff Albion', 'Harbourne'],
      },
    ],
  },
  {
    slug: 'basketball',
    name: 'Basketball',
    kind: 'basketball',
    competitions: [
      {
        slug: 'canopy-hoops',
        name: 'Canopy Hoops League',
        region: 'Fictional',
        teams: ['Northwind Owls', 'Granite Peaks', 'Sunbelt Comets', 'River City Herons', 'Ironwood Lynx', 'Lakeside Pilots'],
      },
    ],
  },
  {
    slug: 'tennis',
    name: 'Tennis',
    kind: 'tennis',
    competitions: [
      {
        slug: 'grove-open',
        name: 'Grove Open',
        region: 'Fictional',
        teams: ['A. Marlowe', 'T. Okafor', 'R. Lindqvist', 'S. Haddad', 'J. Moreau', 'K. Ivanova', 'L. Brennan', 'M. Takeda'],
      },
    ],
  },
  {
    slug: 'ice-hockey',
    name: 'Ice Hockey',
    kind: 'hockey',
    competitions: [
      {
        slug: 'frostline',
        name: 'Frostline Hockey Series',
        region: 'Fictional',
        teams: ['Glacier Bay Huskies', 'Pinecrest Wolves', 'Silver Lake Stags', 'Northgate Falcons', 'Timber Ridge Bears', 'Aurora Moose'],
      },
    ],
  },
  {
    slug: 'esports',
    name: 'Esports',
    kind: 'esports',
    competitions: [
      {
        slug: 'circuit-masters',
        name: 'Circuit Masters',
        region: 'Online',
        teams: ['Team Quasar', 'Nightglass', 'Voltline', 'Emberfall', 'Polar Signal', 'Rift Cartel'],
      },
    ],
  },
];

export const KIND_BY_SPORT = Object.fromEntries(MOCK_SPORTS.map((s) => [s.slug, s.kind])) as Record<string, MockSport['kind']>;

/** Bookmaker margin applied to fair prices (5%). */
const OVERROUND = 1.05;

/** Convert fair probabilities to decimal odds x1000 with margin, clamped to a sane range. */
export function priceMilli(probabilities: number[]): number[] {
  const total = probabilities.reduce((a, b) => a + b, 0);
  return probabilities.map((p) => {
    const implied = (p / total) * OVERROUND;
    const odds = Math.min(50, Math.max(1.01, 1 / implied));
    return Math.round(odds * 100) * 10;
  });
}

export interface MarketPlan {
  key: string;
  name: string;
  selections: { key: string; name: string; oddsMilli: number }[];
}

/** Build markets for an event from a random "strength" difference in [-1, 1]. */
export function planMarkets(kind: MockSport['kind'], home: string, away: string, edge: number): MarketPlan[] {
  const pHome = 0.5 + edge * 0.3;
  if (kind === 'football' || kind === 'hockey') {
    const draw = kind === 'football' ? 0.26 : 0.2;
    const [h, d, a] = priceMilli([pHome * (1 - draw), draw, (1 - pHome) * (1 - draw)]);
    const line = kind === 'football' ? 2.5 : 5.5;
    const [over, under] = priceMilli([0.5 - edge * 0.02, 0.5 + edge * 0.02]);
    const markets: MarketPlan[] = [
      {
        key: '1x2',
        name: 'Match result',
        selections: [
          { key: 'home', name: home, oddsMilli: h! },
          { key: 'draw', name: 'Draw', oddsMilli: d! },
          { key: 'away', name: away, oddsMilli: a! },
        ],
      },
      {
        key: `total_${line}`,
        name: `Total goals ${line}`,
        selections: [
          { key: 'over', name: `Over ${line}`, oddsMilli: over! },
          { key: 'under', name: `Under ${line}`, oddsMilli: under! },
        ],
      },
    ];
    if (kind === 'football') {
      const [yes, no] = priceMilli([0.52, 0.48]);
      markets.push({
        key: 'btts',
        name: 'Both teams to score',
        selections: [
          { key: 'yes', name: 'Yes', oddsMilli: yes! },
          { key: 'no', name: 'No', oddsMilli: no! },
        ],
      });
    }
    return markets;
  }
  const [h, a] = priceMilli([pHome, 1 - pHome]);
  const markets: MarketPlan[] = [
    {
      key: 'winner',
      name: kind === 'tennis' || kind === 'esports' ? 'Match winner' : 'Moneyline',
      selections: [
        { key: 'home', name: home, oddsMilli: h! },
        { key: 'away', name: away, oddsMilli: a! },
      ],
    },
  ];
  if (kind === 'basketball') {
    const [over, under] = priceMilli([0.5, 0.5]);
    markets.push({
      key: 'total_210.5',
      name: 'Total points 210.5',
      selections: [
        { key: 'over', name: 'Over 210.5', oddsMilli: over! },
        { key: 'under', name: 'Under 210.5', oddsMilli: under! },
      ],
    });
  }
  return markets;
}

const poisson = (lambda: number, rnd: () => number): number => {
  const l = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rnd();
  } while (p > l);
  return k - 1;
};

/** Simulate a final score for a sport, biased by the same strength edge used for pricing. */
export function simulateScore(kind: MockSport['kind'], edge: number, rnd: () => number = Math.random): [number, number] {
  switch (kind) {
    case 'football':
      return [poisson(1.4 + edge * 0.6, rnd), poisson(1.2 - edge * 0.6, rnd)];
    case 'hockey': {
      let h = poisson(3 + edge, rnd);
      let a = poisson(2.8 - edge, rnd);
      // Overtime winner: no draws on the result.
      if (h === a) {
        if (rnd() < 0.5 + edge * 0.3) h++;
        else a++;
      }
      return [h, a];
    }
    case 'basketball': {
      const h = Math.round(105 + edge * 8 + (rnd() - 0.5) * 30);
      let a = Math.round(103 - edge * 8 + (rnd() - 0.5) * 30);
      if (a === h) a += rnd() < 0.5 ? 3 : -3;
      return [h, a];
    }
    case 'tennis': {
      const homeWins = rnd() < 0.5 + edge * 0.3;
      const loser = rnd() < 0.5 ? 0 : 1;
      return homeWins ? [2, loser] : [loser, 2];
    }
    case 'esports': {
      const homeWins = rnd() < 0.5 + edge * 0.3;
      const loser = Math.floor(rnd() * 2);
      return homeWins ? [2, loser] : [loser, 2];
    }
  }
}

/** Which selection keys win for a market given a final score. */
export function winningKeys(marketKey: string, home: number, away: number): string[] {
  if (marketKey === '1x2' || marketKey === 'winner') return [home > away ? 'home' : home < away ? 'away' : 'draw'];
  if (marketKey === 'btts') return [home > 0 && away > 0 ? 'yes' : 'no'];
  if (marketKey.startsWith('total_')) {
    const line = Number(marketKey.slice('total_'.length));
    return [home + away > line ? 'over' : 'under'];
  }
  return [];
}
