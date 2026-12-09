import type {
  BattingHand,
  CareerStatus,
  CountryCode,
  Cricketer,
  CricketModeId,
  Difficulty,
  GuessEvaluation,
  IplTeamCode,
  LegacyDifficulty,
  LegacyPersistedGameDataV1,
  LegacyPersistedGameDataV2,
  ModeStatsMap,
  PersistedGameData,
  PlayerRole,
  PlayerStats,
} from '../types/cricket';
import {
  COUNTRY_META,
  CRICKET_MODES,
  CRICKET_MODE_ORDER,
  DIFFICULTY_META,
  DIFFICULTY_ORDER,
  IPL_TEAM_NAMES,
} from './metadata';

export const BASE_MAX_GUESSES = 6;
export const BONUS_MAX_GUESSES = 7;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const EPOCH_IST_DAY = Math.floor(Date.UTC(2025, 0, 1) / 86_400_000);

export function getIstDateKey(now: Date = new Date()): string {
  const istMs = now.getTime() + IST_OFFSET_MS;
  const ist = new Date(istMs);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPuzzleNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dayIndex = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return Math.max(1, dayIndex - EPOCH_IST_DAY + 1);
}

export function getPreviousIstDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  const py = prev.getUTCFullYear();
  const pm = String(prev.getUTCMonth() + 1).padStart(2, '0');
  const pd = String(prev.getUTCDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

export function getTimeUntilMidnightIst(now: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const istMs = now.getTime() + IST_OFFSET_MS;
  const msInDay = 86_400_000;
  const remaining = msInDay - (istMs % msInDay);
  const totalSec = Math.max(0, Math.floor(remaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const formatted = [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
  return {hours, minutes, seconds, formatted};
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Strict mode pool isolation — guarantees players from other modes can NEVER leak in.
 */
export function isPlayerEligibleForMode(player: Cricketer, mode: CricketModeId): boolean {
  if (!player.modes || !player.modes.includes(mode)) return false;
  if (mode === 'ipl') return player.iplTeam !== 'None';
  if (mode === 'india') return player.country === 'IND';
  if (mode === 'international') return player.country !== 'IND';
  return true;
}

export function getPlayersForMode(players: Cricketer[], mode: CricketModeId): Cricketer[] {
  return players.filter((p) => isPlayerEligibleForMode(p, mode));
}

export function getPoolByDifficulty(players: Cricketer[], difficulty: Difficulty): Cricketer[] {
  return players.filter((p) => p.difficulty === difficulty);
}

/**
 * Returns the searchable candidate pool for a given Cricket Mode and Difficulty.
 * Each difficulty unlocks a progressively deeper pool of cricketers:
 * - starter: Household superstars only (~113 global icons)
 * - mid: Starter + regular internationals & popular IPL stars (~400 players)
 * - watcher: Starter + Mid + serious cricket-fan squad depth (~675 players)
 * - knower: Full 1,000-player database including elite deep cuts
 */
export function getSearchPoolForModeAndDifficulty(
  players: Cricketer[],
  mode: CricketModeId,
  difficulty: Difficulty,
): Cricketer[] {
  const modePool = getPlayersForMode(players, mode);
  if (difficulty === 'starter') {
    const starterPool = modePool.filter((p) => p.difficulty === 'starter');
    return starterPool.length > 0 ? starterPool : modePool;
  }
  if (difficulty === 'mid') {
    const midPool = modePool.filter((p) => p.difficulty === 'starter' || p.difficulty === 'mid');
    return midPool.length > 0 ? midPool : modePool;
  }
  if (difficulty === 'watcher') {
    const watcherPool = modePool.filter((p) => p.difficulty !== 'knower');
    return watcherPool.length > 0 ? watcherPool : modePool;
  }
  return modePool;
}

/**
 * Deterministically picks the same daily cricketer worldwide for a given Cricket Mode, IST date, and difficulty.
 * Each of the 4 modes produces an independent deterministic daily player that never changes on refresh.
 */
export function getDailyTarget(
  players: Cricketer[],
  dateKey: string,
  difficulty: Difficulty,
  cricketMode: CricketModeId = 'ipl',
): Cricketer {
  const modePool = getPlayersForMode(players, cricketMode);
  const diffPool = getPoolByDifficulty(modePool, difficulty);
  const source = diffPool.length > 0 ? diffPool : modePool.length > 0 ? modePool : players;

  const dayNum = getPuzzleNumber(dateKey);
  const cycle = Math.floor((dayNum - 1) / source.length);
  const slot = (dayNum - 1) % source.length;
  const scored = source.map((player) => ({
    player,
    key: hashSeed(`${cricketMode}-${difficulty}-cycle-${cycle}-${player.id}`),
  }));
  scored.sort((a, b) => a.key - b.key);
  return scored[slot].player;
}

export function getRandomEndlessTarget(
  players: Cricketer[],
  difficulty: Difficulty,
  recentIds: string[] = [],
  cricketMode: CricketModeId = 'ipl',
): Cricketer {
  const modePool = getPlayersForMode(players, cricketMode);
  const diffPool = getPoolByDifficulty(modePool, difficulty);
  const source = diffPool.length > 0 ? diffPool : modePool.length > 0 ? modePool : players;

  const recentSet = new Set(recentIds.slice(-Math.min(20, Math.max(1, source.length - 1))));
  const candidates = source.filter((p) => !recentSet.has(p.id));
  const pickFrom = candidates.length > 0 ? candidates : source;
  const idx = Math.floor(Math.random() * pickFrom.length);
  return pickFrom[idx];
}

export function getPlayerAge(player: Cricketer, now: Date = new Date()): number {
  const calcExactAge = (birthIso: string, refY: number, refM: number, refD: number): number => {
    const [by, bm, bd] = birthIso.split('-').map(Number);
    let age = refY - by;
    if (refM < bm || (refM === bm && refD < bd)) {
      age -= 1;
    }
    return age;
  };

  if (player.deceasedYear) {
    if (player.birthDate && player.deathDate) {
      const [dy, dm, dd] = player.deathDate.split('-').map(Number);
      return calcExactAge(player.birthDate, dy, dm, dd);
    }
    return player.deceasedYear - player.birthYear;
  }

  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const istYear = ist.getUTCFullYear();
  if (player.birthDate) {
    return calcExactAge(player.birthDate, istYear, ist.getUTCMonth() + 1, ist.getUTCDate());
  }
  return istYear - player.birthYear;
}

export function evaluateGuess(guess: Cricketer, target: Cricketer): GuessEvaluation {
  const isWin = guess.id === target.id;
  const country = guess.country === target.country ? 'exact' : 'miss';

  let iplTeam: 'exact' | 'close' | 'miss' = 'miss';
  if (guess.iplTeam === target.iplTeam) {
    iplTeam = 'exact';
  } else if (
    guess.iplTeam !== 'None' &&
    target.iplTeam !== 'None' &&
    guess.iplTeams.some((t) => t !== 'None' && target.iplTeams.includes(t))
  ) {
    iplTeam = 'close';
  }

  const role = guess.role === target.role ? 'exact' : 'miss';
  const battingHand = guess.battingHand === target.battingHand ? 'exact' : 'miss';

  const guessAge = getPlayerAge(guess);
  const targetAge = getPlayerAge(target);
  const diff = targetAge - guessAge;

  return {
    player: guess,
    isWin,
    country,
    iplTeam,
    role,
    battingHand,
    age: {
      value: guessAge,
      isDeceased: Boolean(guess.deceasedYear),
      state: diff === 0 ? 'exact' : Math.abs(diff) <= 3 ? 'close' : 'miss',
      // ↑ means hidden target is OLDER than guessed player; ↓ means YOUNGER
      direction: diff > 0 ? 'older' : diff < 0 ? 'younger' : 'equal',
    },
  };
}

/**
 * Instant Google-style prefix & alias search restricted strictly to the provided eligible pool.
 */
export function searchCricketers(
  players: Cricketer[],
  rawQuery: string,
  excludedIds: Set<string>,
  limit = 8,
): Cricketer[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const ranked: Array<{player: Cricketer; score: number}> = [];

  for (const player of players) {
    if (excludedIds.has(player.id)) continue;
    const nameLower = player.name.toLowerCase();
    const tokens = nameLower.split(/[\s-]+/);

    let score = -1;
    if (nameLower === q) {
      score = 1000;
    } else if (nameLower.startsWith(q)) {
      score = 900;
    } else if (tokens.some((t) => t.startsWith(q))) {
      score = 800;
    } else if (player.aliases.some((a) => a.toLowerCase().startsWith(q))) {
      score = 720;
    } else if (nameLower.includes(q)) {
      score = 600;
    } else if (player.aliases.some((a) => a.toLowerCase().includes(q))) {
      score = 520;
    }

    if (score >= 0) {
      if (player.difficulty === 'starter') score += 24;
      else if (player.difficulty === 'mid') score += 15;
      else if (player.difficulty === 'watcher') score += 7;
      ranked.push({player, score});
    }
  }

  ranked.sort((a, b) => b.score - a.score || a.player.name.localeCompare(b.player.name));
  return ranked.slice(0, limit).map((r) => r.player);
}

export interface DeductionSummary {
  confirmedCountry: CountryCode | null;
  confirmedIplTeam: IplTeamCode | null;
  sharedIplHint: IplTeamCode[];
  confirmedRole: PlayerRole | null;
  confirmedHand: BattingHand | null;
  exactAge: number | null;
  minAge: number | null;
  maxAge: number | null;
  excludedCountries: CountryCode[];
  excludedRoles: PlayerRole[];
}

export function computeDeductionSummary(evaluations: GuessEvaluation[]): DeductionSummary {
  let confirmedCountry: CountryCode | null = null;
  let confirmedIplTeam: IplTeamCode | null = null;
  const sharedIplHint = new Set<IplTeamCode>();
  let confirmedRole: PlayerRole | null = null;
  let confirmedHand: BattingHand | null = null;
  let exactAge: number | null = null;
  let minAge: number | null = null;
  let maxAge: number | null = null;
  const excludedCountries = new Set<CountryCode>();
  const excludedRoles = new Set<PlayerRole>();

  for (const ev of evaluations) {
    if (ev.country === 'exact') {
      confirmedCountry = ev.player.country;
    } else {
      excludedCountries.add(ev.player.country);
    }

    if (ev.iplTeam === 'exact') {
      confirmedIplTeam = ev.player.iplTeam;
    } else if (ev.iplTeam === 'close') {
      ev.player.iplTeams.forEach((t) => {
        if (t !== 'None') sharedIplHint.add(t);
      });
    }

    if (ev.role === 'exact') {
      confirmedRole = ev.player.role;
    } else {
      excludedRoles.add(ev.player.role);
    }

    if (ev.battingHand === 'exact') {
      confirmedHand = ev.player.battingHand;
    }

    if (ev.age.direction === 'equal') {
      exactAge = ev.age.value;
    } else if (ev.age.direction === 'older') {
      const bound = ev.age.value + 1;
      minAge = minAge === null ? bound : Math.max(minAge, bound);
    } else {
      const bound = ev.age.value - 1;
      maxAge = maxAge === null ? bound : Math.min(maxAge, bound);
    }
  }

  return {
    confirmedCountry,
    confirmedIplTeam,
    sharedIplHint: Array.from(sharedIplHint),
    confirmedRole,
    confirmedHand,
    exactAge,
    minAge,
    maxAge,
    excludedCountries: Array.from(excludedCountries),
    excludedRoles: Array.from(excludedRoles),
  };
}

export function getCareerStatus(player: Cricketer): CareerStatus {
  if (player.careerStatus) return player.careerStatus;
  if (player.deceasedYear) return 'retired';
  if (/\b(former|retired|was a|was an)\b/i.test(player.fact)) return 'retired';
  return player.birthYear <= 1985 ? 'retired' : 'active';
}

export function getCareerStatusClueText(player: Cricketer): string {
  const status = getCareerStatus(player);
  if (status === 'active') return 'Active cricketer';
  if (status === 'retired_intl') return 'Retired from internationals (plays T20 leagues)';
  return player.deceasedYear ? 'Retired legend (historical era)' : 'Retired cricketer';
}

export function getCareerStatusShortLabel(player: Cricketer): string {
  const status = getCareerStatus(player);
  if (status === 'active') return 'Active';
  if (status === 'retired_intl') return 'Retired (Intl)';
  return 'Retired';
}

export function generateBonusClue(target: Cricketer, evaluations: GuessEvaluation[]): string {
  const summary = computeDeductionSummary(evaluations);
  const parts: string[] = [];

  if (!summary.confirmedCountry) {
    parts.push(`Country: ${COUNTRY_META[target.country].name}`);
  }
  if (!summary.confirmedRole) {
    parts.push(`Role: ${target.role}`);
  }
  if (parts.length < 2) {
    parts.push(`Status: ${getCareerStatusClueText(target)}`);
  }
  if (!summary.confirmedIplTeam && parts.length < 2) {
    parts.push(
      target.iplTeam === 'None'
        ? 'Never played in the IPL'
        : `Primary IPL: ${IPL_TEAM_NAMES[target.iplTeam]} (${target.iplTeam})`,
    );
  }
  if (summary.exactAge === null && parts.length < 2) {
    const age = getPlayerAge(target);
    const low = Math.max(17, age - 2);
    const high = age + 2;
    parts.push(`Age is between ${low} and ${high}`);
  }
  if (parts.length < 2) {
    const initials = target.name
      .split(/\s+/)
      .map((w) => `${w[0]}.`)
      .join(' ');
    parts.push(`Name initials: ${initials}`);
  }

  return parts.slice(0, 2).join(' · ');
}

/**
 * Returns a clean, verified bowling style ONLY for Bowlers and All-Rounders.
 * Prevents contradictory part-time bowling styles from appearing for pure Batsmen or Wicketkeepers.
 */
export function getCleanBowlingStyleForRole(player: Cricketer): string | null {
  if (player.role !== 'Bowler' && player.role !== 'All-Rounder') return null;
  const raw = player.bowlingStyle?.trim();
  if (!raw || raw.includes('|') || /role\s*=/i.test(raw)) return null;
  return raw;
}

/**
 * Generates a non-redundant, role-relevant optional career clue (1-use lifeline per round)
 * combining Active/Retired career status with a secondary hint aligned to the cricketer's role.
 */
export function generateCareerLifelineClue(
  target: Cricketer,
  evaluations: GuessEvaluation[],
): string {
  const summary = computeDeductionSummary(evaluations);
  const statusClue = getCareerStatusClueText(target);
  const decade = Math.floor(target.birthYear / 10) * 10;
  const iplTeamsClean = target.iplTeams.filter((t) => t !== 'None');
  const otherIplTeams = iplTeamsClean.filter(
    (t) => t !== target.iplTeam && !summary.sharedIplHint.includes(t),
  );
  const nonIplLeagues = (target.leagues ?? []).filter((l) => l !== 'IPL');

  let extraClue: string | null = null;

  // 1. Bowlers & All-Rounders: Bowling style is their signature career clue
  const roleBowlingStyle = getCleanBowlingStyleForRole(target);
  if (roleBowlingStyle) {
    extraClue = `Bowling: ${roleBowlingStyle}`;
  }

  // 2. Former / other IPL franchise not yet revealed on the board
  if (!extraClue && otherIplTeams.length > 0) {
    const team = otherIplTeams[0];
    extraClue = `Also played for ${IPL_TEAM_NAMES[team]} (${team})`;
  }

  // 3. Non-IPL global T20 league appearances
  if (!extraClue && nonIplLeagues.length > 0) {
    extraClue = `Featured in ${nonIplLeagues.slice(0, 2).join(' & ')}`;
  }

  // 4. Role-aligned career profile (never contradicts Batsman/Wicketkeeper roles)
  if (!extraClue) {
    if (target.role === 'Wicketkeeper') {
      if (iplTeamsClean.length >= 2) {
        extraClue = `Gloveman · Represented ${iplTeamsClean.length} IPL franchises`;
      } else if (iplTeamsClean.length === 1) {
        extraClue = `One-franchise IPL keeper · Born in the ${decade}s`;
      } else {
        extraClue = `International gloveman · Born in the ${decade}s`;
      }
    } else if (target.role === 'Batsman') {
      if (iplTeamsClean.length >= 3) {
        extraClue = `Represented ${iplTeamsClean.length} IPL franchises · Born in the ${decade}s`;
      } else if (iplTeamsClean.length === 1) {
        extraClue = `One-franchise IPL batter · Born in the ${decade}s`;
      } else if (/\b(opener|opening)\b/i.test(target.fact)) {
        extraClue = `Top-order specialist · Born in the ${decade}s`;
      } else if (/\b(captain|captained|led)\b/i.test(target.fact)) {
        extraClue = `Team leader & specialist batter · Born in the ${decade}s`;
      } else if (/\b(test|tests)\b/i.test(target.fact) && !target.modes.includes('ipl')) {
        extraClue = `Red-ball international batter · Born in the ${decade}s`;
      } else {
        extraClue = `Born in the ${decade}s · ${target.modes.includes('t20') ? 'White-ball & intl batter' : 'Classic-era batter'}`;
      }
    } else if (iplTeamsClean.length >= 2) {
      extraClue = `Played for ${iplTeamsClean.length} IPL franchises · Born in the ${decade}s`;
    } else {
      extraClue = `Born in the ${decade}s`;
    }
  }

  return `${statusClue} · ${extraClue}`;
}

export function buildShareText(params: {
  cricketMode: CricketModeId;
  mode: 'daily' | 'endless';
  dateKey: string;
  difficulty: Difficulty;
  won: boolean;
  bonusUsed: boolean;
  usedLifeline?: boolean;
  evaluations: GuessEvaluation[];
}): string {
  const {cricketMode, mode, dateKey, difficulty, won, bonusUsed, usedLifeline, evaluations} =
    params;
  const maxAttempts = bonusUsed ? BONUS_MAX_GUESSES : BASE_MAX_GUESSES;
  const scoreLabel = won ? `${evaluations.length}/${maxAttempts}` : `X/${maxAttempts}`;
  const diffLabel = DIFFICULTY_META[difficulty].label;
  const modeLabel = CRICKET_MODES[cricketMode].shortLabel;
  const clueSuffix = usedLifeline ? ' · 1 clue' : '';
  const header =
    mode === 'daily'
      ? `Cricket Wordle · ${modeLabel} #${getPuzzleNumber(dateKey)} (${diffLabel}) ${scoreLabel}${clueSuffix}`
      : `Cricket Wordle · ${modeLabel} Endless (${diffLabel}) ${scoreLabel}${clueSuffix}`;

  const cellEmoji = (state: 'exact' | 'close' | 'miss') =>
    state === 'exact' ? '🟩' : state === 'close' ? '🟨' : '⬜';

  const rows = evaluations.map((ev) => {
    const arrow =
      ev.age.direction === 'older' ? '⬆️' : ev.age.direction === 'younger' ? '⬇️' : '';
    return `${cellEmoji(ev.country)}${cellEmoji(ev.iplTeam)}${cellEmoji(ev.role)}${cellEmoji(ev.battingHand)}${cellEmoji(ev.age.state)}${arrow}`;
  });

  return [header, ...rows].join('\n');
}

/**
 * Formats the current match summary card (live in-progress or completed) as
 * clean, spoiler-free shareable text for one-click clipboard copy.
 */
export function buildMatchSummaryText(params: {
  cricketMode: CricketModeId;
  mode: 'daily' | 'endless';
  dateKey: string;
  isArchive?: boolean;
  difficulty: Difficulty;
  status: 'playing' | 'needs_bonus_decision' | 'won' | 'lost';
  bonusUsed: boolean;
  usedLifeline?: boolean;
  streakCount?: number;
  evaluations: GuessEvaluation[];
}): string {
  const {
    cricketMode,
    mode,
    dateKey,
    isArchive = false,
    difficulty,
    status,
    bonusUsed,
    usedLifeline = false,
    streakCount = 0,
    evaluations,
  } = params;

  if (status === 'won' || status === 'lost') {
    const base = buildShareText({
      cricketMode,
      mode,
      dateKey,
      difficulty,
      won: status === 'won',
      bonusUsed,
      usedLifeline,
      evaluations,
    });
    return streakCount > 0 ? `${base}\nStreak: ${streakCount}` : base;
  }

  const maxAttempts = bonusUsed ? BONUS_MAX_GUESSES : BASE_MAX_GUESSES;
  const diffLabel = DIFFICULTY_META[difficulty].label;
  const modeLabel = CRICKET_MODES[cricketMode].shortLabel;
  const clueSuffix = usedLifeline ? ' · 1 clue' : '';
  const matchTag =
    mode === 'daily'
      ? `${isArchive ? 'Archive ' : ''}#${getPuzzleNumber(dateKey)}`
      : 'Endless';
  const header = `Cricket Wordle · ${modeLabel} ${matchTag} (${diffLabel}) · ${evaluations.length}/${maxAttempts}${clueSuffix}`;

  const cellEmoji = (state: 'exact' | 'close' | 'miss') =>
    state === 'exact' ? '🟩' : state === 'close' ? '🟨' : '⬜';

  const rows = evaluations.map((ev) => {
    const arrow =
      ev.age.direction === 'older' ? '⬆️' : ev.age.direction === 'younger' ? '⬇️' : '';
    return `${cellEmoji(ev.country)}${cellEmoji(ev.iplTeam)}${cellEmoji(ev.role)}${cellEmoji(ev.battingHand)}${cellEmoji(ev.age.state)}${arrow}`;
  });

  const summary = computeDeductionSummary(evaluations);
  const knownParts: string[] = [];
  if (summary.confirmedCountry) knownParts.push(COUNTRY_META[summary.confirmedCountry].name);
  if (summary.confirmedIplTeam) {
    knownParts.push(
      summary.confirmedIplTeam === 'None' ? 'No IPL team' : summary.confirmedIplTeam,
    );
  } else if (summary.sharedIplHint.length > 0) {
    knownParts.push(`Ex-${summary.sharedIplHint[0]}`);
  }
  if (summary.confirmedRole) knownParts.push(summary.confirmedRole);
  if (summary.confirmedHand) knownParts.push(`${summary.confirmedHand}-hand`);
  if (summary.exactAge !== null) {
    knownParts.push(`Age ${summary.exactAge}`);
  } else if (summary.minAge !== null && summary.maxAge !== null) {
    knownParts.push(`Age ${summary.minAge}–${summary.maxAge}`);
  } else if (summary.minAge !== null) {
    knownParts.push(`Age > ${summary.minAge - 1}`);
  } else if (summary.maxAge !== null) {
    knownParts.push(`Age < ${summary.maxAge + 1}`);
  }

  const lines = [header, ...rows];
  if (knownParts.length > 0) {
    lines.push(`Clues: ${knownParts.join(' · ')}`);
  } else if (evaluations.length === 0) {
    lines.push('Can you guess this cricketer in 6 tries?');
  }
  if (streakCount > 0) {
    lines.push(`Streak: ${streakCount}`);
  }
  return lines.join('\n');
}

export function createInitialStats(): PlayerStats {
  return {
    dailyPlayed: 0,
    dailyWon: 0,
    currentDailyStreak: 0,
    maxDailyStreak: 0,
    lastDailyWinDate: null,
    guessDistribution: {'1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0},
    endlessPlayed: 0,
    endlessWon: 0,
    endlessCurrentStreak: 0,
    endlessBestStreak: 0,
    totalWinGuesses: 0,
  };
}

export function getAverageAttempts(stats: PlayerStats): string {
  const totalWins = stats.dailyWon + stats.endlessWon;
  if (totalWins <= 0) return '—';
  // Prefer tracked totalWinGuesses, or derive from daily guess distribution for legacy saves
  const distTotal = (['1', '2', '3', '4', '5', '6', '7'] as const).reduce(
    (sum, k) => sum + Number(k) * (stats.guessDistribution[k] ?? 0),
    0,
  );
  const numerator = stats.totalWinGuesses && stats.totalWinGuesses > 0 ? stats.totalWinGuesses : distTotal;
  const denom = stats.totalWinGuesses && stats.totalWinGuesses > 0 ? totalWins : stats.dailyWon;
  if (denom <= 0 || numerator <= 0) return '—';
  return (numerator / denom).toFixed(1);
}

export function computeOverallStats(statsByMode: ModeStatsMap): PlayerStats {
  const overall = createInitialStats();
  for (const m of CRICKET_MODE_ORDER) {
    const s = statsByMode[m];
    if (!s) continue;
    overall.dailyPlayed += s.dailyPlayed;
    overall.dailyWon += s.dailyWon;
    overall.currentDailyStreak = Math.max(overall.currentDailyStreak, s.currentDailyStreak);
    overall.maxDailyStreak = Math.max(overall.maxDailyStreak, s.maxDailyStreak);
    overall.endlessPlayed += s.endlessPlayed;
    overall.endlessWon += s.endlessWon;
    overall.endlessCurrentStreak = Math.max(overall.endlessCurrentStreak, s.endlessCurrentStreak);
    overall.endlessBestStreak = Math.max(overall.endlessBestStreak, s.endlessBestStreak);
    overall.totalWinGuesses = (overall.totalWinGuesses ?? 0) + (s.totalWinGuesses ?? 0);
    for (const k of ['1', '2', '3', '4', '5', '6', '7'] as const) {
      overall.guessDistribution[k] += s.guessDistribution[k] ?? 0;
    }
  }
  return overall;
}

function mapLegacyDifficulty(raw: unknown): Difficulty {
  if (raw === 'starter' || raw === 'mid' || raw === 'watcher' || raw === 'knower') return raw;
  if (raw === 'hard') return 'knower';
  return 'starter';
}

export function createInitialPersistedData(): PersistedGameData {
  return {
    version: 3,
    activeCricketMode: 'ipl',
    difficulty: 'starter',
    dailyByMode: {
      ipl: {starter: null, mid: null, watcher: null, knower: null},
      t20: {starter: null, mid: null, watcher: null, knower: null},
      india: {starter: null, mid: null, watcher: null, knower: null},
      international: {starter: null, mid: null, watcher: null, knower: null},
    },
    statsByMode: {
      ipl: createInitialStats(),
      t20: createInitialStats(),
      india: createInitialStats(),
      international: createInitialStats(),
    },
  };
}

/**
 * Safely hydrates v3 saves OR migrates legacy v1/v2 saves without losing existing player statistics.
 */
export function normalizePersistedData(
  raw: unknown,
  allPlayers: Cricketer[],
  todayIst: string,
): PersistedGameData {
  const base = createInitialPersistedData();
  const playerMap = new Map(allPlayers.map((p) => [p.id, p]));

  const validSlot = (
    slot: unknown,
    mode: CricketModeId,
    diff: Difficulty,
  ) => {
    if (
      slot &&
      typeof slot === 'object' &&
      (slot as {dateKey?: string}).dateKey === todayIst &&
      typeof (slot as {targetId?: string}).targetId === 'string'
    ) {
      const target = playerMap.get((slot as {targetId: string}).targetId);
      if (target && isPlayerEligibleForMode(target, mode) && target.difficulty === diff) {
        return slot as PersistedGameData['dailyByMode'][CricketModeId][Difficulty];
      }
    }
    const target = getDailyTarget(allPlayers, todayIst, diff, mode);
    return {
      dateKey: todayIst,
      targetId: target.id,
      guessIds: [],
      status: 'playing' as const,
      bonusUsed: false,
      bonusClue: null,
      lifelineClue: null,
    };
  };

  const normalizeStats = (incoming?: Partial<PlayerStats>): PlayerStats => {
    const empty = createInitialStats();
    if (!incoming) return empty;
    return {
      ...empty,
      ...incoming,
      guessDistribution: {
        ...empty.guessDistribution,
        ...(incoming.guessDistribution ?? {}),
      },
    };
  };

  if (raw && typeof raw === 'object') {
    const obj = raw as
      | Partial<PersistedGameData>
      | Partial<LegacyPersistedGameDataV2>
      | Partial<LegacyPersistedGameDataV1>;

    if (obj.version === 3) {
      const v3 = obj as Partial<PersistedGameData>;
      base.activeCricketMode =
        v3.activeCricketMode && CRICKET_MODE_ORDER.includes(v3.activeCricketMode)
          ? v3.activeCricketMode
          : 'ipl';
      base.difficulty =
        v3.difficulty && DIFFICULTY_ORDER.includes(v3.difficulty) ? v3.difficulty : 'starter';
      for (const m of CRICKET_MODE_ORDER) {
        base.dailyByMode[m] = {
          starter: validSlot(v3.dailyByMode?.[m]?.starter, m, 'starter'),
          mid: validSlot(v3.dailyByMode?.[m]?.mid, m, 'mid'),
          watcher: validSlot(v3.dailyByMode?.[m]?.watcher, m, 'watcher'),
          knower: validSlot(v3.dailyByMode?.[m]?.knower, m, 'knower'),
        };
        base.statsByMode[m] = normalizeStats(v3.statsByMode?.[m]);
      }
      if (v3.progression && typeof v3.progression === 'object') {
        base.progression = v3.progression;
      }
      return base;
    }

    if (obj.version === 2) {
      const v2 = obj as Partial<LegacyPersistedGameDataV2>;
      base.activeCricketMode =
        v2.activeCricketMode && CRICKET_MODE_ORDER.includes(v2.activeCricketMode)
          ? v2.activeCricketMode
          : 'ipl';
      base.difficulty = mapLegacyDifficulty(v2.difficulty as LegacyDifficulty);
      for (const m of CRICKET_MODE_ORDER) {
        base.dailyByMode[m] = {
          starter: validSlot(v2.dailyByMode?.[m]?.easy, m, 'starter'),
          mid: validSlot(null, m, 'mid'),
          watcher: validSlot(null, m, 'watcher'),
          knower: validSlot(v2.dailyByMode?.[m]?.hard, m, 'knower'),
        };
        base.statsByMode[m] = normalizeStats(v2.statsByMode?.[m]);
      }
      return base;
    }

    if (obj.version === 1) {
      const v1 = obj as Partial<LegacyPersistedGameDataV1>;
      base.difficulty = mapLegacyDifficulty(v1.difficulty as LegacyDifficulty);
      base.statsByMode.ipl = normalizeStats(v1.stats);
      for (const m of CRICKET_MODE_ORDER) {
        base.dailyByMode[m] = {
          starter: validSlot(m === 'ipl' ? v1.daily?.easy : null, m, 'starter'),
          mid: validSlot(null, m, 'mid'),
          watcher: validSlot(null, m, 'watcher'),
          knower: validSlot(m === 'ipl' ? v1.daily?.hard : null, m, 'knower'),
        };
      }
      return base;
    }
  }

  for (const m of CRICKET_MODE_ORDER) {
    base.dailyByMode[m] = {
      starter: validSlot(null, m, 'starter'),
      mid: validSlot(null, m, 'mid'),
      watcher: validSlot(null, m, 'watcher'),
      knower: validSlot(null, m, 'knower'),
    };
  }
  return base;
}
