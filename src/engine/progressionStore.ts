export type PitchThemeId =
  | 'buttercream'
  | 'pavilion-mint'
  | 'floodlight-blue'
  | 'sunset-oval'
  | 'immortal-gold';

export type CardFrameId =
  | 'rookie'
  | 'stadium'
  | 'superfan'
  | 'biggest-fan'
  | 'immortal';

export interface LoginStreakState {
  current: number;
  best: number;
  lastCheckInDate: string | null;
  freezes: number;
  lastFreezeUsedDate: string | null;
  totalCheckIns: number;
}

export interface SpeedRoundStats {
  roundsPlayed: number;
  bestScore: number;
  bestStreak: number;
  totalSolved: number;
}

export interface MysteryDailySlot {
  dateKey: string;
  themeId: string;
  targetId: string;
  guessIds: string[];
  cluesRevealed: number;
  status: 'playing' | 'won' | 'lost';
}

export interface MysteryStats {
  played: number;
  won: number;
  currentStreak: number;
  bestStreak: number;
  lastWinDate: string | null;
}

export interface LegendStats {
  played: number;
  won: number;
  currentStreak: number;
  bestStreak: number;
}

export interface H2HStats {
  played: number;
  won: number;
  tied: number;
  created: number;
}

export interface ProgressionData {
  version: 1;
  /** User's chosen favorite cricketer ID (null = generic XP fallback) */
  favoritePlayerId: string | null;
  /** True once the user has completed or dismissed the initial Favorite Cricketer picker */
  hasChosenFavorite: boolean;
  /** Total accumulated Fan Points (or XP) across all modes & actions */
  fanPoints: number;
  /** Consecutive daily login streak, multiplier progression, and streak freezes */
  loginStreak: LoginStreakState;
  /** Consecutive round wins across modes; 3+ triggers Powerplay Over (2x Fan Points) */
  powerplayStreak: number;
  bestPowerplayStreak: number;
  /** Equipped rank-unlocked stadium pitch theme */
  equippedThemeId: PitchThemeId;
  /** Equipped rank-unlocked Certified Fan Card frame */
  equippedFrameId: CardFrameId;
  /** Unique player IDs solved across any mode */
  collectedIds: string[];
  /** Map of playerId -> YYYY-MM-DD when first collected */
  collectedAt: Record<string, string>;
  /** Map of achievementId -> YYYY-MM-DD when unlocked */
  unlockedAchievements: Record<string, string>;
  /** Tracks one-guess wins and all-4-dailies sweeps */
  oneGuessWins: number;
  fourModeDailySweeps: number;
  speedStats: SpeedRoundStats;
  mysteryDaily: MysteryDailySlot | null;
  mysteryStats: MysteryStats;
  legendStats: LegendStats;
  h2hStats: H2HStats;
}

const STORAGE_KEY = 'cricket-wordle-progression-v1';

const VALID_THEME_IDS: ReadonlySet<string> = new Set([
  'buttercream',
  'pavilion-mint',
  'floodlight-blue',
  'sunset-oval',
  'immortal-gold',
]);

const VALID_FRAME_IDS: ReadonlySet<string> = new Set([
  'rookie',
  'stadium',
  'superfan',
  'biggest-fan',
  'immortal',
]);

export function createInitialProgression(): ProgressionData {
  return {
    version: 1,
    favoritePlayerId: null,
    hasChosenFavorite: false,
    fanPoints: 0,
    loginStreak: {
      current: 0,
      best: 0,
      lastCheckInDate: null,
      freezes: 1,
      lastFreezeUsedDate: null,
      totalCheckIns: 0,
    },
    powerplayStreak: 0,
    bestPowerplayStreak: 0,
    equippedThemeId: 'buttercream',
    equippedFrameId: 'rookie',
    collectedIds: [],
    collectedAt: {},
    unlockedAchievements: {},
    oneGuessWins: 0,
    fourModeDailySweeps: 0,
    speedStats: {
      roundsPlayed: 0,
      bestScore: 0,
      bestStreak: 0,
      totalSolved: 0,
    },
    mysteryDaily: null,
    mysteryStats: {
      played: 0,
      won: 0,
      currentStreak: 0,
      bestStreak: 0,
      lastWinDate: null,
    },
    legendStats: {
      played: 0,
      won: 0,
      currentStreak: 0,
      bestStreak: 0,
    },
    h2hStats: {
      played: 0,
      won: 0,
      tied: 0,
      created: 0,
    },
  };
}

export function normalizeProgression(
  raw: Partial<ProgressionData> | null | undefined,
): ProgressionData {
  const base = createInitialProgression();
  if (!raw || typeof raw !== 'object') return base;
  const rawLogin = raw.loginStreak && typeof raw.loginStreak === 'object' ? raw.loginStreak : null;
  return {
    ...base,
    ...raw,
    favoritePlayerId:
      typeof raw.favoritePlayerId === 'string' && raw.favoritePlayerId.trim()
        ? raw.favoritePlayerId
        : null,
    hasChosenFavorite: Boolean(raw.hasChosenFavorite || raw.favoritePlayerId),
    fanPoints:
      typeof raw.fanPoints === 'number' && Number.isFinite(raw.fanPoints) && raw.fanPoints >= 0
        ? Math.floor(raw.fanPoints)
        : 0,
    loginStreak: {
      current:
        typeof rawLogin?.current === 'number' && Number.isFinite(rawLogin.current) && rawLogin.current >= 0
          ? Math.floor(rawLogin.current)
          : 0,
      best:
        typeof rawLogin?.best === 'number' && Number.isFinite(rawLogin.best) && rawLogin.best >= 0
          ? Math.floor(rawLogin.best)
          : 0,
      lastCheckInDate:
        typeof rawLogin?.lastCheckInDate === 'string' ? rawLogin.lastCheckInDate : null,
      freezes:
        typeof rawLogin?.freezes === 'number' && Number.isFinite(rawLogin.freezes)
          ? Math.min(3, Math.max(0, Math.floor(rawLogin.freezes)))
          : base.loginStreak.freezes,
      lastFreezeUsedDate:
        typeof rawLogin?.lastFreezeUsedDate === 'string' ? rawLogin.lastFreezeUsedDate : null,
      totalCheckIns:
        typeof rawLogin?.totalCheckIns === 'number' && Number.isFinite(rawLogin.totalCheckIns)
          ? Math.max(0, Math.floor(rawLogin.totalCheckIns))
          : 0,
    },
    powerplayStreak:
      typeof raw.powerplayStreak === 'number' && Number.isFinite(raw.powerplayStreak)
        ? Math.max(0, Math.floor(raw.powerplayStreak))
        : 0,
    bestPowerplayStreak:
      typeof raw.bestPowerplayStreak === 'number' && Number.isFinite(raw.bestPowerplayStreak)
        ? Math.max(0, Math.floor(raw.bestPowerplayStreak))
        : 0,
    equippedThemeId:
      typeof raw.equippedThemeId === 'string' && VALID_THEME_IDS.has(raw.equippedThemeId)
        ? (raw.equippedThemeId as PitchThemeId)
        : 'buttercream',
    equippedFrameId:
      typeof raw.equippedFrameId === 'string' && VALID_FRAME_IDS.has(raw.equippedFrameId)
        ? (raw.equippedFrameId as CardFrameId)
        : 'rookie',
    collectedIds: Array.isArray(raw.collectedIds)
      ? Array.from(new Set(raw.collectedIds.filter((id) => typeof id === 'string')))
      : [],
    collectedAt:
      raw.collectedAt && typeof raw.collectedAt === 'object' ? raw.collectedAt : {},
    unlockedAchievements:
      raw.unlockedAchievements && typeof raw.unlockedAchievements === 'object'
        ? raw.unlockedAchievements
        : {},
    speedStats: {...base.speedStats, ...(raw.speedStats ?? {})},
    mysteryDaily: raw.mysteryDaily ?? null,
    mysteryStats: {...base.mysteryStats, ...(raw.mysteryStats ?? {})},
    legendStats: {...base.legendStats, ...(raw.legendStats ?? {})},
    h2hStats: {...base.h2hStats, ...(raw.h2hStats ?? {})},
  };
}

export function loadProgression(): ProgressionData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgression();
    return normalizeProgression(JSON.parse(raw) as Partial<ProgressionData>);
  } catch {
    return createInitialProgression();
  }
}

export function saveProgression(data: ProgressionData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export function addCollectedCricketers(
  prev: ProgressionData,
  playerIds: string[],
  dateKey: string,
): ProgressionData {
  const existing = new Set(prev.collectedIds);
  let changed = false;
  const nextCollectedAt = {...prev.collectedAt};
  for (const id of playerIds) {
    if (!existing.has(id)) {
      existing.add(id);
      nextCollectedAt[id] = dateKey;
      changed = true;
    }
  }
  if (!changed) return prev;
  return {
    ...prev,
    collectedIds: Array.from(existing),
    collectedAt: nextCollectedAt,
  };
}
