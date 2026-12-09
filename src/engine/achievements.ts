import type {Cricketer, ModeStatsMap} from '../types/cricket';
import {computeOverallStats} from './cricketEngine';
import type {ProgressionData} from './progressionStore';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: 'milestone' | 'modes' | 'knowledge' | 'collection';
  accentBg: string;
  cardBg: string;
  target: number;
  getProgress: (ctx: AchievementContext) => number;
}

export interface AchievementContext {
  statsByMode: ModeStatsMap;
  progression: ProgressionData;
  collectedPlayers: Cricketer[];
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first-blood',
    title: 'First Wicket',
    description: 'Solve your first cricketer in any mode',
    category: 'milestone',
    accentBg: 'bg-[#3BE09A]',
    cardBg: 'bg-[#E6FAF0] dark:bg-[#27203A]',
    target: 1,
    getProgress: ({statsByMode, progression}) => {
      const ov = computeOverallStats(statsByMode);
      return (
        ov.dailyWon +
        ov.endlessWon +
        progression.speedStats.totalSolved +
        progression.mysteryStats.won +
        progression.legendStats.won +
        progression.h2hStats.won
      );
    },
  },
  {
    id: 'one-ball-wonder',
    title: 'Golden Duck Buster',
    description: 'Guess the exact cricketer on your very first attempt',
    category: 'milestone',
    accentBg: 'bg-[#FFE44D]',
    cardBg: 'bg-[#FFF7CC] dark:bg-[#27203A]',
    target: 1,
    getProgress: ({statsByMode, progression}) => {
      const ov = computeOverallStats(statsByMode);
      return Math.max(progression.oneGuessWins, ov.guessDistribution['1'] ?? 0);
    },
  },
  {
    id: 'hat-trick-streak',
    title: 'Hat-Trick Streak',
    description: 'Reach a 3-day daily winning streak in any mode',
    category: 'milestone',
    accentBg: 'bg-[#FF76B8]',
    cardBg: 'bg-[#FFEBF5] dark:bg-[#27203A]',
    target: 3,
    getProgress: ({statsByMode}) => computeOverallStats(statsByMode).maxDailyStreak,
  },
  {
    id: 'all-format-sweep',
    title: 'All-Format Sweep',
    description: 'Complete all 4 classic daily modes in a single day',
    category: 'milestone',
    accentBg: 'bg-[#7BD7FF]',
    cardBg: 'bg-[#E5F6FF] dark:bg-[#27203A]',
    target: 1,
    getProgress: ({progression}) => progression.fourModeDailySweeps,
  },
  {
    id: 'ipl-aficionado',
    title: 'IPL Aficionado',
    description: 'Solve 5 cricketers in IPL Mode',
    category: 'knowledge',
    accentBg: 'bg-[#FFE44D]',
    cardBg: 'bg-[#FFF7CC] dark:bg-[#27203A]',
    target: 5,
    getProgress: ({statsByMode}) => statsByMode.ipl.dailyWon + statsByMode.ipl.endlessWon,
  },
  {
    id: 't20-globetrotter',
    title: 'T20 Globetrotter',
    description: 'Solve 5 cricketers in T20 Mode',
    category: 'knowledge',
    accentBg: 'bg-[#3BE09A]',
    cardBg: 'bg-[#E6FAF0] dark:bg-[#27203A]',
    target: 5,
    getProgress: ({statsByMode}) => statsByMode.t20.dailyWon + statsByMode.t20.endlessWon,
  },
  {
    id: 'team-india-loyal',
    title: 'Blue Brigade',
    description: 'Solve 5 cricketers in India Mode',
    category: 'knowledge',
    accentBg: 'bg-[#7BD7FF]',
    cardBg: 'bg-[#E5F6FF] dark:bg-[#27203A]',
    target: 5,
    getProgress: ({statsByMode}) => statsByMode.india.dailyWon + statsByMode.india.endlessWon,
  },
  {
    id: 'world-xi-scholar',
    title: 'World XI Scholar',
    description: 'Solve 5 cricketers in International Mode',
    category: 'knowledge',
    accentBg: 'bg-[#FF76B8]',
    cardBg: 'bg-[#FFEBF5] dark:bg-[#27203A]',
    target: 5,
    getProgress: ({statsByMode}) =>
      statsByMode.international.dailyWon + statsByMode.international.endlessWon,
  },
  {
    id: 'speed-demon',
    title: 'Powerplay Blitz',
    description: 'Solve 5 cricketers in a single 60-second Speed Round',
    category: 'modes',
    accentBg: 'bg-[#FFE44D]',
    cardBg: 'bg-[#FFF7CC] dark:bg-[#27203A]',
    target: 5,
    getProgress: ({progression}) => progression.speedStats.bestScore,
  },
  {
    id: 'mystery-detective',
    title: 'Pitch Detective',
    description: 'Solve a Daily Themed Mystery Player challenge',
    category: 'modes',
    accentBg: 'bg-[#C4B5FD]',
    cardBg: 'bg-[#F3ECFF] dark:bg-[#27203A]',
    target: 1,
    getProgress: ({progression}) => progression.mysteryStats.won,
  },
  {
    id: 'legend-slayer',
    title: 'Hall of Fame Knower',
    description: 'Win a round in Legend Mode (5 attempts, strict hints)',
    category: 'modes',
    accentBg: 'bg-[#FFB478]',
    cardBg: 'bg-[#FFF0E3] dark:bg-[#27203A]',
    target: 1,
    getProgress: ({progression}) => progression.legendStats.won,
  },
  {
    id: 'rival-crusher',
    title: 'Rival Crusher',
    description: 'Complete or create a Head-to-Head friend challenge',
    category: 'modes',
    accentBg: 'bg-[#FF76B8]',
    cardBg: 'bg-[#FFEBF5] dark:bg-[#27203A]',
    target: 1,
    getProgress: ({progression}) =>
      progression.h2hStats.played + progression.h2hStats.created,
  },
  {
    id: 'card-collector-10',
    title: 'Starter Binder',
    description: 'Collect 10 unique cricketer cards across any modes',
    category: 'collection',
    accentBg: 'bg-[#3BE09A]',
    cardBg: 'bg-[#E6FAF0] dark:bg-[#27203A]',
    target: 10,
    getProgress: ({progression}) => progression.collectedIds.length,
  },
  {
    id: 'card-collector-25',
    title: 'Squad Builder',
    description: 'Collect 25 unique cricketer cards',
    category: 'collection',
    accentBg: 'bg-[#7BD7FF]',
    cardBg: 'bg-[#E5F6FF] dark:bg-[#27203A]',
    target: 25,
    getProgress: ({progression}) => progression.collectedIds.length,
  },
  {
    id: 'globe-collector',
    title: 'Global Scout',
    description: 'Collect cricketers from 5 different cricket nations',
    category: 'collection',
    accentBg: 'bg-[#FFE44D]',
    cardBg: 'bg-[#FFF7CC] dark:bg-[#27203A]',
    target: 5,
    getProgress: ({collectedPlayers}) => new Set(collectedPlayers.map((p) => p.country)).size,
  },
  {
    id: 'all-roles-collector',
    title: 'Balanced XI',
    description: 'Collect at least 1 Batsman, Bowler, All-Rounder & Wicketkeeper',
    category: 'collection',
    accentBg: 'bg-[#FFB478]',
    cardBg: 'bg-[#FFF0E3] dark:bg-[#27203A]',
    target: 4,
    getProgress: ({collectedPlayers}) => new Set(collectedPlayers.map((p) => p.role)).size,
  },
];

/**
 * Evaluates all achievements against current stats & progression.
 * Returns updated unlockedAchievements map + list of newly unlocked achievement definitions.
 */
export function evaluateAchievements(
  ctx: AchievementContext,
  dateKey: string,
): {
  nextUnlocked: Record<string, string>;
  newlyUnlocked: AchievementDefinition[];
} {
  const nextUnlocked = {...ctx.progression.unlockedAchievements};
  const newlyUnlocked: AchievementDefinition[] = [];

  for (const def of ACHIEVEMENTS) {
    if (nextUnlocked[def.id]) continue;
    if (def.getProgress(ctx) >= def.target) {
      nextUnlocked[def.id] = dateKey;
      newlyUnlocked.push(def);
    }
  }

  return {nextUnlocked, newlyUnlocked};
}
