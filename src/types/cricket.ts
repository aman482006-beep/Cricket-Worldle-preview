export type PlayerRole = 'Batsman' | 'Bowler' | 'All-Rounder' | 'Wicketkeeper';

export type BattingHand = 'Right' | 'Left';

export type CareerStatus = 'active' | 'retired' | 'retired_intl';

export type Difficulty = 'starter' | 'mid' | 'watcher' | 'knower';

/** Legacy difficulty identifiers kept for automatic save migration */
export type LegacyDifficulty = 'easy' | 'hard';

/** Daily challenge vs Endless practice within any Cricket Mode */
export type GameMode = 'daily' | 'endless';

/** The 4 distinct Cricket Wordle game modes */
export type CricketModeId = 'ipl' | 't20' | 'india' | 'international';

export type CountryCode =
  | 'IND'
  | 'AUS'
  | 'ENG'
  | 'SA'
  | 'NZ'
  | 'WI'
  | 'PAK'
  | 'SL'
  | 'BAN'
  | 'AFG'
  | 'ZIM'
  | 'IRE';

export type IplTeamCode =
  | 'CSK'
  | 'MI'
  | 'RCB'
  | 'KKR'
  | 'SRH'
  | 'RR'
  | 'DC'
  | 'PBKS'
  | 'GT'
  | 'LSG'
  | 'None';

export interface PlayerPhotoMeta {
  /** Relative path under public/, e.g. "./avatars/virat-kohli.jpg" */
  file: string;
  author: string;
  license: string;
  sourceUrl: string;
}

export interface Cricketer {
  id: string;
  name: string;
  aliases: string[];
  country: CountryCode;
  /** Most recent / iconic IPL franchise ("None" for non-IPL players) */
  iplTeam: IplTeamCode;
  /** All IPL franchises played for across career (used for amber "Ex-Team" match) */
  iplTeams: IplTeamCode[];
  role: PlayerRole;
  battingHand: BattingHand;
  /** Verified bowling style from Wikipedia (shown on profile reveal) */
  bowlingStyle?: string;
  /** Verified global T20 leagues played (IPL, BBL, PSL, CPL, SA20, Hundred, etc.) */
  leagues?: string[];
  /** Strict verified eligibility tags for the 4 cricket game modes */
  modes: CricketModeId[];
  birthYear: number;
  /** Exact verified birth date (YYYY-MM-DD) for exact calendar age calculation */
  birthDate?: string;
  /** Optional year of passing for historical legends */
  deceasedYear?: number;
  /** Optional exact date of passing (YYYY-MM-DD) for historical legends */
  deathDate?: string;
  /** Career status used for Active/Retired clues and filtering */
  careerStatus?: CareerStatus;
  /** Short memorable trivia line shown on round reveal */
  fact: string;
  difficulty: Difficulty;
  /** True for the curated Top 400 famous cricketers included in Starter (Easy) mode */
  easy?: boolean;
  /** Optional bundled CC-licensed portrait thumbnail */
  photo?: PlayerPhotoMeta;
}

export type CellMatchState = 'exact' | 'close' | 'miss';

export type AgeDirection = 'older' | 'younger' | 'equal';

export interface GuessEvaluation {
  player: Cricketer;
  isWin: boolean;
  country: CellMatchState;
  iplTeam: CellMatchState;
  role: CellMatchState;
  battingHand: CellMatchState;
  age: {
    value: number;
    isDeceased: boolean;
    state: CellMatchState;
    direction: AgeDirection;
  };
}

export interface DailySlotState {
  dateKey: string;
  targetId: string;
  guessIds: string[];
  status: 'playing' | 'needs_bonus_decision' | 'won' | 'lost';
  bonusUsed: boolean;
  bonusClue: string | null;
  lifelineClue?: string | null;
}

export interface PlayerStats {
  dailyPlayed: number;
  dailyWon: number;
  currentDailyStreak: number;
  maxDailyStreak: number;
  lastDailyWinDate: string | null;
  guessDistribution: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', number>;
  endlessPlayed: number;
  endlessWon: number;
  endlessCurrentStreak: number;
  endlessBestStreak: number;
  /** Cumulative guesses across all winning rounds (Daily + Endless) for exact average attempts */
  totalWinGuesses?: number;
}

export type DailyModeSlots = Record<CricketModeId, Record<Difficulty, DailySlotState | null>>;
export type ModeStatsMap = Record<CricketModeId, PlayerStats>;

export interface PersistedGameData {
  version: 3;
  activeCricketMode: CricketModeId;
  difficulty: Difficulty;
  dailyByMode: DailyModeSlots;
  statsByMode: ModeStatsMap;
  /** Embedded progression data (Favorite Cricketer, Fan Points, Collection, Achievements, Special Modes) for YouTube Playables cloud save */
  progression?: Record<string, unknown>;
}

/** Legacy v2 save shape (4 modes, easy/hard) supported for automatic migration */
export interface LegacyPersistedGameDataV2 {
  version: 2;
  activeCricketMode: CricketModeId;
  difficulty: LegacyDifficulty;
  dailyByMode: Record<CricketModeId, Record<LegacyDifficulty, DailySlotState | null>>;
  statsByMode: ModeStatsMap;
}

/** Legacy v1 save shape supported for automatic migration without losing player progress */
export interface LegacyPersistedGameDataV1 {
  version: 1;
  difficulty: LegacyDifficulty;
  daily: Record<LegacyDifficulty, DailySlotState | null>;
  stats: PlayerStats;
}
