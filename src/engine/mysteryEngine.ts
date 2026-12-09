import type {Cricketer} from '../types/cricket';
import {
  getCareerStatus,
  getCareerStatusClueText,
  getCleanBowlingStyleForRole,
  getPlayerAge,
  getPuzzleNumber,
} from './cricketEngine';
import {COUNTRY_META, IPL_TEAM_NAMES} from './metadata';

export interface DailyMysteryTheme {
  id: string;
  title: string;
  subtitle: string;
  badgeColor: string;
  filter: (p: Cricketer) => boolean;
}

export const MYSTERY_THEMES: readonly DailyMysteryTheme[] = [
  {
    id: 'ipl-royalty',
    title: 'IPL Royalty',
    subtitle: 'Iconic Indian Premier League superstars',
    badgeColor: 'bg-[#FFE44D] text-[#14121D]',
    filter: (p) => p.difficulty === 'starter' && p.iplTeam !== 'None',
  },
  {
    id: 'pace-aces',
    title: 'Pace Aces',
    subtitle: 'Express quicks & seam bowling match-winners',
    badgeColor: 'bg-[#FF76B8] text-[#14121D]',
    filter: (p) =>
      Boolean(p.easy) &&
      p.role === 'Bowler' &&
      Boolean(p.bowlingStyle && /fast|medium/i.test(p.bowlingStyle)),
  },
  {
    id: 'spin-wizards',
    title: 'Spin Wizards',
    subtitle: 'Masters of turn, flight & mystery spin',
    badgeColor: 'bg-[#3BE09A] text-[#14121D]',
    filter: (p) =>
      Boolean(p.easy) &&
      (p.role === 'Bowler' || p.role === 'All-Rounder') &&
      Boolean(p.bowlingStyle && /spin|break|orthodox|googly|chinaman/i.test(p.bowlingStyle)),
  },
  {
    id: 'left-hand-maestros',
    title: 'Left-Handed Maestros',
    subtitle: 'Stylish southpaws who light up world cricket',
    badgeColor: 'bg-[#7BD7FF] text-[#14121D]',
    filter: (p) => p.difficulty === 'starter' && p.battingHand === 'Left',
  },
  {
    id: 'all-round-heroes',
    title: 'All-Round Icons',
    subtitle: 'Two-skill superstars who turn games with bat & ball',
    badgeColor: 'bg-[#FFB478] text-[#14121D]',
    filter: (p) => Boolean(p.easy) && p.role === 'All-Rounder',
  },
  {
    id: 'keeper-heroes',
    title: 'Glovework & Glory',
    subtitle: 'Famous wicketkeeper-batters behind the stumps',
    badgeColor: 'bg-[#C4B5FD] text-[#14121D]',
    filter: (p) => Boolean(p.easy) && p.role === 'Wicketkeeper',
  },
  {
    id: 'retired-greats',
    title: 'Hall of Legends',
    subtitle: 'Celebrated retired icons of world cricket',
    badgeColor: 'bg-[#FFE44D] text-[#14121D]',
    filter: (p) => p.difficulty === 'starter' && getCareerStatus(p) !== 'active',
  },
  {
    id: 'india-stars',
    title: 'Team India Heroes',
    subtitle: 'Men & women who wore the famous Indian blue',
    badgeColor: 'bg-[#7BD7FF] text-[#14121D]',
    filter: (p) => p.difficulty === 'starter' && p.country === 'IND',
  },
  {
    id: 'franchise-globetrotters',
    title: 'Franchise Globetrotters',
    subtitle: 'Stars who have lit up T20 leagues around the globe',
    badgeColor: 'bg-[#3BE09A] text-[#14121D]',
    filter: (p) => Boolean(p.easy) && (p.leagues?.length ?? 0) >= 3,
  },
  {
    id: 'modern-phenoms',
    title: 'Modern Superstars',
    subtitle: 'Active stars dominating international cricket today',
    badgeColor: 'bg-[#FF76B8] text-[#14121D]',
    filter: (p) =>
      p.difficulty === 'starter' && getCareerStatus(p) === 'active' && p.birthYear >= 1993,
  },
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyMysteryChallenge(
  players: Cricketer[],
  dateKey: string,
): {theme: DailyMysteryTheme; target: Cricketer; pool: Cricketer[]} {
  const dayNum = getPuzzleNumber(dateKey);
  const theme = MYSTERY_THEMES[(dayNum - 1) % MYSTERY_THEMES.length];
  const matched = players.filter(theme.filter);
  const pool = matched.length > 0 ? matched : players.filter((p) => p.difficulty === 'starter');
  const idx = hashString(`mystery-daily-${dateKey}-${theme.id}`) % pool.length;
  return {
    theme,
    target: pool[idx],
    pool,
  };
}

/**
 * Redacts the cricketer's name & aliases from their career trivia fact so Clue 4 is fun without spoiling.
 */
export function maskPlayerNameInFact(player: Cricketer): string {
  let text = player.fact;
  const tokens = new Set<string>();
  for (const part of player.name.split(/[\s-]+/)) {
    if (part.length >= 3) tokens.add(part);
  }
  for (const alias of player.aliases) {
    if (alias.length >= 3) tokens.add(alias);
  }
  // Sort longest first so multi-word aliases match before short parts
  const sorted = Array.from(tokens).sort((a, b) => b.length - a.length);
  for (const tok of sorted) {
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), 'This cricketer');
  }
  // Clean up doubled placeholders like "This cricketer This cricketer"
  text = text.replace(/(This cricketer\s+)+This cricketer/gi, 'This cricketer');
  return text;
}

export interface MysteryClueItem {
  level: number;
  label: string;
  text: string;
}

/**
 * Builds 5 progressive, interesting clues for the Daily Mystery Player challenge.
 */
export function buildMysteryClues(player: Cricketer, theme: DailyMysteryTheme): MysteryClueItem[] {
  const age = getPlayerAge(player);
  const countryName = COUNTRY_META[player.country].name;
  const statusText = getCareerStatusClueText(player);
  const decade = Math.floor(player.birthYear / 10) * 10;

  const franchiseSummary =
    player.iplTeam !== 'None'
      ? `Primary IPL team: ${IPL_TEAM_NAMES[player.iplTeam]} (${player.iplTeam})${
          player.iplTeams.length > 1 ? ` · Played for ${player.iplTeams.length} IPL franchises` : ''
        }`
      : player.leagues && player.leagues.length > 0
        ? `Never played IPL · Featured in ${player.leagues.slice(0, 3).join(', ')}`
        : 'Never played in the IPL';

  const roleBowlingStyle = getCleanBowlingStyleForRole(player);
  const bowlingText = roleBowlingStyle ? ` · Bowling: ${roleBowlingStyle}` : '';

  const nameParts = player.name.trim().split(/\s+/);
  const initials = nameParts.map((w) => `${w[0]}.`).join(' ');
  const maskedFact = maskPlayerNameInFact(player);

  return [
    {
      level: 1,
      label: 'Theme & Era',
      text: `${theme.title} · ${statusText} · Born in the ${decade}s`,
    },
    {
      level: 2,
      label: 'Profile & Style',
      text: `Represents ${countryName} · ${player.role} · ${player.battingHand}-hand batter${bowlingText}`,
    },
    {
      level: 3,
      label: 'Franchise & Leagues',
      text: franchiseSummary,
    },
    {
      level: 4,
      label: 'Career Spotlight',
      text: `Age ${age}${player.deceasedYear ? ' (late legend)' : ''} — ${maskedFact}`,
    },
    {
      level: 5,
      label: 'Final Hint',
      text: `Initials: ${initials} (${nameParts.length} words, ${player.name.replace(/\s+/g, '').length} letters)`,
    },
  ];
}

/**
 * Curated Legends pool for Legend Mode: retired icons & historical all-time greats.
 */
export function getLegendPool(players: Cricketer[]): Cricketer[] {
  return players.filter(
    (p) =>
      getCareerStatus(p) !== 'active' &&
      (p.difficulty === 'starter' ||
        p.difficulty === 'mid' ||
        p.difficulty === 'watcher' ||
        Boolean(p.deceasedYear)),
  );
}

export function getRandomLegendTarget(
  legends: Cricketer[],
  recentIds: string[] = [],
): Cricketer {
  // Prioritize iconic retired stars (starter + famous easy legends) as targets
  const iconic = legends.filter((p) => p.difficulty === 'starter' || Boolean(p.easy));
  const source = iconic.length > 0 ? iconic : legends;
  const recentSet = new Set(recentIds.slice(-Math.min(20, Math.max(1, source.length - 1))));
  const candidates = source.filter((p) => !recentSet.has(p.id));
  const pickFrom = candidates.length > 0 ? candidates : source;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}
