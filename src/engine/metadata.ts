import type {CountryCode, CricketModeId, Difficulty, IplTeamCode} from '../types/cricket';

export interface DifficultyMeta {
  id: Difficulty;
  label: string;
  shortLabel: string;
  description: string;
  nextDifficulty: Difficulty;
}

export const DIFFICULTY_ORDER: readonly Difficulty[] = [
  'starter',
  'mid',
  'watcher',
  'knower',
] as const;

export const DIFFICULTY_META: Record<Difficulty, DifficultyMeta> = {
  starter: {
    id: 'starter',
    label: 'Starter',
    shortLabel: 'Starter',
    description: 'Household superstars only — easiest curated pool',
    nextDifficulty: 'mid',
  },
  mid: {
    id: 'mid',
    label: 'Mid',
    shortLabel: 'Mid',
    description: 'Regular internationals & popular franchise stars',
    nextDifficulty: 'watcher',
  },
  watcher: {
    id: 'watcher',
    label: 'Watcher',
    shortLabel: 'Watcher',
    description: 'Serious cricket fans — bilateral & IPL squad depth',
    nextDifficulty: 'knower',
  },
  knower: {
    id: 'knower',
    label: 'Ball Knower',
    shortLabel: 'Knower',
    description: 'Elite deep cuts, domestic pros & vintage legends',
    nextDifficulty: 'starter',
  },
};

export interface CountryVisualMeta {
  code: CountryCode;
  name: string;
  jerseyBg: string;
  jerseyAccent: string;
  jerseyText: string;
}

export const COUNTRY_META: Record<CountryCode, CountryVisualMeta> = {
  IND: {code: 'IND', name: 'India', jerseyBg: '#0E66D0', jerseyAccent: '#F97316', jerseyText: '#FFFFFF'},
  AUS: {code: 'AUS', name: 'Australia', jerseyBg: '#EAB308', jerseyAccent: '#15803D', jerseyText: '#14291D'},
  ENG: {code: 'ENG', name: 'England', jerseyBg: '#1D4ED8', jerseyAccent: '#DC2626', jerseyText: '#FFFFFF'},
  SA: {code: 'SA', name: 'South Africa', jerseyBg: '#166534', jerseyAccent: '#FACC15', jerseyText: '#FFFFFF'},
  NZ: {code: 'NZ', name: 'New Zealand', jerseyBg: '#1E293B', jerseyAccent: '#94A3B8', jerseyText: '#FFFFFF'},
  WI: {code: 'WI', name: 'West Indies', jerseyBg: '#7F1D1D', jerseyAccent: '#FBBF24', jerseyText: '#FFFFFF'},
  PAK: {code: 'PAK', name: 'Pakistan', jerseyBg: '#14532D', jerseyAccent: '#86EFAC', jerseyText: '#FFFFFF'},
  SL: {code: 'SL', name: 'Sri Lanka', jerseyBg: '#1E3A8A', jerseyAccent: '#FACC15', jerseyText: '#FFFFFF'},
  BAN: {code: 'BAN', name: 'Bangladesh', jerseyBg: '#065F46', jerseyAccent: '#EF4444', jerseyText: '#FFFFFF'},
  AFG: {code: 'AFG', name: 'Afghanistan', jerseyBg: '#0369A1', jerseyAccent: '#EF4444', jerseyText: '#FFFFFF'},
  ZIM: {code: 'ZIM', name: 'Zimbabwe', jerseyBg: '#B91C1C', jerseyAccent: '#FACC15', jerseyText: '#FFFFFF'},
  IRE: {code: 'IRE', name: 'Ireland', jerseyBg: '#15803D', jerseyAccent: '#BAE6FD', jerseyText: '#FFFFFF'},
};

export const IPL_TEAM_NAMES: Record<IplTeamCode, string> = {
  CSK: 'Chennai Super Kings',
  MI: 'Mumbai Indians',
  RCB: 'Royal Challengers Bengaluru',
  KKR: 'Kolkata Knight Riders',
  SRH: 'Sunrisers Hyderabad',
  RR: 'Rajasthan Royals',
  DC: 'Delhi Capitals',
  PBKS: 'Punjab Kings',
  GT: 'Gujarat Titans',
  LSG: 'Lucknow Super Giants',
  None: 'No IPL Team',
};

export const ROLE_SHORT_LABELS = {
  Batsman: 'Batsman',
  Bowler: 'Bowler',
  'All-Rounder': 'All-Round',
  Wicketkeeper: 'Keeper',
} as const;

export interface CricketModeMeta {
  id: CricketModeId;
  title: string;
  shortLabel: string;
  tagline: string;
  description: string;
  searchPlaceholderHint: string;
  starterPlayers: Array<{id: string; shortName: string}>;
  iconSrc: string;
  accentBg: string;
  accentText: string;
  accentSoftBg: string;
  cardBg: string;
  badgeBg: string;
  bannerGradient: string;
}

export const CRICKET_MODE_ORDER: readonly CricketModeId[] = [
  'ipl',
  't20',
  'india',
  'international',
] as const;

export const CRICKET_MODES: Record<CricketModeId, CricketModeMeta> = {
  ipl: {
    id: 'ipl',
    title: 'IPL Mode',
    shortLabel: 'IPL',
    tagline: 'Indian Premier League',
    description: 'Guess Indian and overseas cricketers who have appeared in the IPL.',
    searchPlaceholderHint: 'e.g. Virat, MSD, Warner',
    starterPlayers: [
      {id: 'virat-kohli', shortName: 'Virat'},
      {id: 'ms-dhoni', shortName: 'Dhoni'},
      {id: 'david-warner', shortName: 'Warner'},
    ],
    iconSrc: './assets/aistudio/image_0116fd0e.png',
    accentBg: 'bg-[#FFE44D] text-[#14121D]',
    accentText: 'text-[#14121D] dark:text-[#FFE44D]',
    accentSoftBg: 'bg-[#FFF5BA] dark:bg-[#3A3114]',
    cardBg: 'bg-[#FFF7CC] dark:bg-[#27203A]',
    badgeBg: 'bg-[#FFE44D] text-[#14121D]',
    bannerGradient: 'linear-gradient(135deg, #0D3BE0 0%, #0933CA 60%, #082BB3 100%)',
  },
  t20: {
    id: 't20',
    title: 'T20 Mode',
    shortLabel: 'T20',
    tagline: 'Global T20 Cricket',
    description: 'Guess stars from T20Is and franchise leagues worldwide — IPL, BBL, PSL, CPL & more.',
    searchPlaceholderHint: 'e.g. Rashid, Buttler, SKY',
    starterPlayers: [
      {id: 'virat-kohli', shortName: 'Virat'},
      {id: 'rashid-khan', shortName: 'Rashid'},
      {id: 'jos-buttler', shortName: 'Buttler'},
    ],
    iconSrc: './assets/aistudio/image_55c26336.png',
    accentBg: 'bg-[#3BE09A] text-[#14121D]',
    accentText: 'text-[#0E6B45] dark:text-[#3BE09A]',
    accentSoftBg: 'bg-[#E2FAF0] dark:bg-[#133528]',
    cardBg: 'bg-[#E6FAF0] dark:bg-[#27203A]',
    badgeBg: 'bg-[#3BE09A] text-[#14121D]',
    bannerGradient: 'linear-gradient(135deg, #138257 0%, #0E6947 100%)',
  },
  india: {
    id: 'india',
    title: 'India Mode',
    shortLabel: 'India',
    tagline: 'Team India Only',
    description: 'Guess Indian cricketers across all eras and formats — Tests, ODIs, T20Is & IPL.',
    searchPlaceholderHint: 'e.g. Sachin, Rohit, Bumrah',
    starterPlayers: [
      {id: 'virat-kohli', shortName: 'Virat'},
      {id: 'ms-dhoni', shortName: 'Dhoni'},
      {id: 'sachin-tendulkar', shortName: 'Sachin'},
    ],
    iconSrc: './assets/aistudio/image_820ccf45.png',
    accentBg: 'bg-[#7BD7FF] text-[#14121D]',
    accentText: 'text-[#2553E8] dark:text-[#7BD7FF]',
    accentSoftBg: 'bg-[#E5F6FF] dark:bg-[#172C4B]',
    cardBg: 'bg-[#E5F6FF] dark:bg-[#27203A]',
    badgeBg: 'bg-[#7BD7FF] text-[#14121D]',
    bannerGradient: 'linear-gradient(135deg, #2553E8 0%, #3944D9 100%)',
  },
  international: {
    id: 'international',
    title: 'International Players',
    shortLabel: 'Intl',
    tagline: 'Non-Indian World XI',
    description: 'Guess non-Indian cricketers from Australia, England, South Africa, Pakistan & more.',
    searchPlaceholderHint: 'e.g. Cummins, Stokes, Kane',
    starterPlayers: [
      {id: 'pat-cummins', shortName: 'Cummins'},
      {id: 'kane-williamson', shortName: 'Kane'},
      {id: 'ben-stokes', shortName: 'Stokes'},
    ],
    iconSrc: './assets/aistudio/image_95e8dd9e.png',
    accentBg: 'bg-[#FF76B8] text-[#14121D]',
    accentText: 'text-[#A61B60] dark:text-[#FF76B8]',
    accentSoftBg: 'bg-[#FFEAF5] dark:bg-[#3B1B30]',
    cardBg: 'bg-[#FFEBF5] dark:bg-[#27203A]',
    badgeBg: 'bg-[#FF76B8] text-[#14121D]',
    bannerGradient: 'linear-gradient(135deg, #623CEB 0%, #4E2BC9 100%)',
  },
};
