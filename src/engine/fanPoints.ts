import type {Cricketer, Difficulty, GuessEvaluation} from '../types/cricket';

export interface FanTierDefinition {
  id: string;
  minPoints: number;
  title: string;
  /** Function producing personalized flavor copy for the user's favorite cricketer (or XP fallback) */
  getMessage: (playerName: string | null) => string;
  badgeBg: string;
  cardBg: string;
  isElite?: boolean;
}

export const FAN_TIERS: readonly FanTierDefinition[] = [
  {
    id: 'rookie',
    minPoints: 0,
    title: 'Rookie Watcher',
    getMessage: (p) => (p ? `Just started cheering for ${p}` : 'Just stepped onto the pitch'),
    badgeBg: 'bg-[#FAF6E8] text-[#14121D]',
    cardBg: 'bg-[#FAF6E8] dark:bg-[#1F1930]',
  },
  {
    id: 'stands',
    minPoints: 500,
    title: 'Stadium Regular',
    getMessage: (p) => (p ? `${p} spotted you waving in the stands` : 'Warming up in the powerplay'),
    badgeBg: 'bg-[#E5F6FF] text-[#14121D]',
    cardBg: 'bg-[#E5F6FF] dark:bg-[#222B42]',
  },
  {
    id: 'supporter',
    minPoints: 1500,
    title: 'True Supporter',
    getMessage: (p) => (p ? `${p} appreciates your cricket IQ` : 'Solid middle-order knower'),
    badgeBg: 'bg-[#3BE09A] text-[#14121D]',
    cardBg: 'bg-[#E6FAF0] dark:bg-[#1C332B]',
  },
  {
    id: 'likes-you',
    minPoints: 4000,
    title: 'Fan Club Captain',
    getMessage: (p) => (p ? `I think ${p} really likes you!` : 'Leading the fan club chants'),
    badgeBg: 'bg-[#7BD7FF] text-[#14121D]',
    cardBg: 'bg-[#E5F6FF] dark:bg-[#1D2D44]',
  },
  {
    id: 'loves-you',
    minPoints: 10000,
    title: 'Super Fan',
    getMessage: (p) => (p ? `I think ${p} loves your dedication!` : 'Certified cricket encyclopedia'),
    badgeBg: 'bg-[#FFE44D] text-[#14121D]',
    cardBg: 'bg-[#FFF7CC] dark:bg-[#352C1A]',
  },
  {
    id: 'vip',
    minPoints: 25000,
    title: 'Dressing Room VIP',
    getMessage: (p) => (p ? `${p} saved you a seat in the pavilion!` : 'Dressing room insider status'),
    badgeBg: 'bg-[#FFB478] text-[#14121D]',
    cardBg: 'bg-[#FFF0E3] dark:bg-[#38271E]',
  },
  {
    id: 'biggest-fan',
    minPoints: 60000,
    title: 'Biggest Fan Alive',
    getMessage: (p) => (p ? `You are ${p}'s #1 Die-Hard Fan!` : 'Unstoppable cricket mastermind'),
    badgeBg: 'bg-[#FF76B8] text-[#14121D]',
    cardBg: 'bg-[#FFEBF5] dark:bg-[#3B1E32]',
  },
  {
    id: 'ultimate-fan',
    minPoints: 150000,
    title: 'Ultimate Fan',
    getMessage: (p) => (p ? `${p}'s Hall of Fame Ultimate Fan!` : 'Hall of Fame Cricket Genius'),
    badgeBg: 'bg-[#C4B5FD] text-[#14121D]',
    cardBg: 'bg-[#F3ECFF] dark:bg-[#2F214A]',
  },
  {
    id: 'elite-immortal',
    minPoints: 500000,
    title: 'ELITE IMMORTAL',
    getMessage: (p) =>
      p
        ? `Mythic 0.01% Elite — Forever in ${p}'s Inner Circle!`
        : 'Mythic 0.01% Elite — Only true cricket immortals reach this!',
    badgeBg: 'bg-[#FFE44D] text-[#14121D]',
    cardBg: 'bg-[#1E1730] text-[#FFF2B2]',
    isElite: true,
  },
];

export const FEATURED_FAVORITE_IDS: readonly string[] = [
  'virat-kohli',
  'ms-dhoni',
  'rohit-sharma',
  'sachin-tendulkar',
  'jasprit-bumrah',
  'ab-de-villiers',
  'hardik-pandya',
  'ravindra-jadeja',
  'pat-cummins',
  'kane-williamson',
  'ben-stokes',
  'rashid-khan',
];

export interface FanRankProgress {
  currentTier: FanTierDefinition;
  nextTier: FanTierDefinition | null;
  tierIndex: number;
  progressPct: number;
  pointsToNext: number;
}

export function getFanRankProgress(points: number): FanRankProgress {
  const safePts = Math.max(0, Math.floor(points));
  let idx = 0;
  for (let i = 0; i < FAN_TIERS.length; i++) {
    if (safePts >= FAN_TIERS[i].minPoints) {
      idx = i;
    }
  }
  const currentTier = FAN_TIERS[idx];
  const nextTier = idx + 1 < FAN_TIERS.length ? FAN_TIERS[idx + 1] : null;
  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      tierIndex: idx,
      progressPct: 100,
      pointsToNext: 0,
    };
  }
  const span = Math.max(1, nextTier.minPoints - currentTier.minPoints);
  const gained = safePts - currentTier.minPoints;
  return {
    currentTier,
    nextTier,
    tierIndex: idx,
    progressPct: Math.min(100, Math.max(0, Math.round((gained / span) * 100))),
    pointsToNext: Math.max(0, nextTier.minPoints - safePts),
  };
}

export function getCurrencyLabel(favoritePlayer: Cricketer | null, short = false): string {
  if (!favoritePlayer) return 'XP';
  if (short) {
    const parts = favoritePlayer.name.trim().split(/\s+/);
    const shortName = parts[0].length <= 3 && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0];
    return `${shortName} pts`;
  }
  return `${favoritePlayer.name} Points`;
}

export function formatPoints(value: number): string {
  return Math.max(0, Math.floor(value)).toLocaleString('en-US');
}

export interface PointBreakdownItem {
  label: string;
  points: number;
}

export interface PointAwardEvent {
  id: number;
  totalPoints: number;
  title: string;
  breakdown: PointBreakdownItem[];
  size: 'mini' | 'major';
  rankUpTier?: FanTierDefinition | null;
  multiplierBadges?: string[];
}

export function calculateGuessTilePoints(ev: GuessEvaluation): number {
  const states = [ev.country, ev.iplTeam, ev.role, ev.battingHand, ev.age.state];
  let pts = 5; // base participation per guess
  for (const st of states) {
    if (st === 'exact') pts += 12;
    else if (st === 'close') pts += 6;
  }
  return pts;
}

export function calculateSpeedBonus(elapsedSeconds: number): {label: string; points: number} | null {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return null;
  if (elapsedSeconds <= 15) return {label: 'Lightning Speed (<15s)', points: 150};
  if (elapsedSeconds <= 30) return {label: 'Quick Fire (<30s)', points: 100};
  if (elapsedSeconds <= 60) return {label: 'Fast Solve (<60s)', points: 55};
  if (elapsedSeconds <= 120) return {label: 'Steady Pace', points: 25};
  return null;
}

export function calculateClassicRoundPoints(params: {
  difficulty: Difficulty;
  mode: 'daily' | 'endless';
  won: boolean;
  attempts: number;
  elapsedSeconds: number;
  streakCount: number;
  usedLifeline: boolean;
}): {total: number; breakdown: PointBreakdownItem[]} {
  const {difficulty, mode, won, attempts, elapsedSeconds, streakCount, usedLifeline} = params;
  const breakdown: PointBreakdownItem[] = [];

  if (!won) {
    breakdown.push({label: 'Match Played', points: 35});
    return {total: 35, breakdown};
  }

  // Difficulty base points (Starter is generous, scaling smoothly through Mid, Watcher & Elite Ball Knower)
  const diffBase: Record<Difficulty, {label: string; pts: number}> = {
    starter: {label: 'Starter Solve', pts: 140},
    mid: {label: 'Mid Solve', pts: 210},
    watcher: {label: 'Watcher Solve', pts: 290},
    knower: {label: 'Ball Knower Solve', pts: 400},
  };
  breakdown.push({label: diffBase[difficulty].label, points: diffBase[difficulty].pts});

  if (mode === 'daily') {
    breakdown.push({label: 'Daily Challenge', points: 80});
  }

  // Fewer guesses = bigger accuracy bonus
  const accuracyMap: Record<number, number> = {1: 300, 2: 200, 3: 130, 4: 80, 5: 45, 6: 20, 7: 10};
  const accPts = accuracyMap[Math.min(7, Math.max(1, attempts))] ?? 15;
  breakdown.push({
    label: attempts === 1 ? '1-Ball Wonder!' : `Solved in ${attempts} Tries`,
    points: accPts,
  });

  // Faster answer = bigger speed bonus
  const speed = calculateSpeedBonus(elapsedSeconds);
  if (speed) {
    breakdown.push({label: speed.label, points: speed.points});
  }

  // No-clue bonus
  if (!usedLifeline) {
    breakdown.push({label: 'No Clues Used', points: 30});
  }

  // Streak bonus
  if (streakCount >= 2) {
    const streakPts = Math.min(200, streakCount * 25);
    breakdown.push({label: `${streakCount}x Streak Bonus`, points: streakPts});
  }

  const total = breakdown.reduce((sum, item) => sum + item.points, 0);
  return {total, breakdown};
}

export function calculateSpeedRoundPoints(params: {
  solvedCount: number;
  bestStreak: number;
}): {total: number; breakdown: PointBreakdownItem[]} {
  const breakdown: PointBreakdownItem[] = [];
  if (params.solvedCount <= 0) {
    breakdown.push({label: 'Blitz Attempted', points: 25});
    return {total: 25, breakdown};
  }
  const solvePts = params.solvedCount * 75;
  breakdown.push({label: `${params.solvedCount} Solved × 75`, points: solvePts});
  if (params.bestStreak >= 2) {
    const comboPts = params.bestStreak * 30;
    breakdown.push({label: `${params.bestStreak}x Combo Bonus`, points: comboPts});
  }
  const total = breakdown.reduce((s, i) => s + i.points, 0);
  return {total, breakdown};
}

export function calculateMysteryRoundPoints(params: {
  won: boolean;
  attempts: number;
  cluesUsed: number;
  elapsedSeconds: number;
}): {total: number; breakdown: PointBreakdownItem[]} {
  const breakdown: PointBreakdownItem[] = [];
  if (!params.won) {
    breakdown.push({label: 'Mystery Played', points: 40});
    return {total: 40, breakdown};
  }
  breakdown.push({label: 'Daily Mystery Solved', points: 240});
  const accPts = Math.max(20, (6 - params.attempts) * 65);
  breakdown.push({label: `${params.attempts}/5 Accuracy`, points: accPts});
  const savedClues = Math.max(0, 5 - params.cluesUsed);
  if (savedClues > 0) {
    breakdown.push({label: `${savedClues} Clues Saved`, points: savedClues * 35});
  }
  const speed = calculateSpeedBonus(params.elapsedSeconds);
  if (speed) {
    breakdown.push({label: speed.label, points: speed.points});
  }
  const total = breakdown.reduce((s, i) => s + i.points, 0);
  return {total, breakdown};
}

export function calculateLegendRoundPoints(params: {
  won: boolean;
  attempts: number;
  elapsedSeconds: number;
  streak: number;
}): {total: number; breakdown: PointBreakdownItem[]} {
  const breakdown: PointBreakdownItem[] = [];
  if (!params.won) {
    breakdown.push({label: 'Legend Challenge', points: 45});
    return {total: 45, breakdown};
  }
  breakdown.push({label: 'Legend Mode Mastery', points: 420});
  const accPts = Math.max(40, (6 - params.attempts) * 90);
  breakdown.push({label: `${params.attempts}/5 Strict Solve`, points: accPts});
  const speed = calculateSpeedBonus(params.elapsedSeconds);
  if (speed) {
    breakdown.push({label: speed.label, points: speed.points});
  }
  if (params.streak >= 2) {
    breakdown.push({label: `${params.streak}x Legend Streak`, points: Math.min(250, params.streak * 40)});
  }
  const total = breakdown.reduce((s, i) => s + i.points, 0);
  return {total, breakdown};
}

export function calculateH2HPoints(params: {
  won: boolean;
  tied: boolean;
  attempts: number;
}): {total: number; breakdown: PointBreakdownItem[]} {
  const breakdown: PointBreakdownItem[] = [];
  if (params.won) {
    breakdown.push({label: 'Head-to-Head Victory', points: 280});
    breakdown.push({label: `Solved in ${params.attempts}/6`, points: Math.max(20, (7 - params.attempts) * 35)});
  } else if (params.tied) {
    breakdown.push({label: 'Head-to-Head Tie', points: 150});
  } else {
    breakdown.push({label: 'Head-to-Head Duel', points: 60});
  }
  const total = breakdown.reduce((s, i) => s + i.points, 0);
  return {total, breakdown};
}
