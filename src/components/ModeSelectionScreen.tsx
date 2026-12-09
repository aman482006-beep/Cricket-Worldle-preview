import {
  Award,
  Calendar,
  CheckCircle2,
  Crown,
  Flame,
  Layers,
  Play,
  Snowflake,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import type {
  Cricketer,
  CricketModeId,
  DailyModeSlots,
  Difficulty,
  ModeStatsMap,
} from '../types/cricket';
import {ACHIEVEMENTS} from '../engine/achievements';
import {computeOverallStats, getPuzzleNumber} from '../engine/cricketEngine';
import {
  getLoginStreakMultiplier,
  isPowerplayActive,
  POWERPLAY_THRESHOLD,
} from '../engine/engagementEngine';
import {formatPoints, getCurrencyLabel, getFanRankProgress} from '../engine/fanPoints';
import {CRICKET_MODES, CRICKET_MODE_ORDER, DIFFICULTY_META, DIFFICULTY_ORDER} from '../engine/metadata';
import type {ProgressionData} from '../engine/progressionStore';
import {FlameEmbers, IgnitedFlameIcon} from './FlameIgnition';
import {PlayerAvatar} from './PlayerAvatar';

interface ModeSelectionScreenProps {
  dateKey: string;
  istCountdown: string;
  difficulty: Difficulty;
  poolCounts: Record<CricketModeId, number>;
  dailyByMode: DailyModeSlots;
  statsByMode: ModeStatsMap;
  progression: ProgressionData;
  favoritePlayer: Cricketer | null;
  totalPlayersCount: number;
  dailyMysteryThemeTitle: string;
  onSelectMode: (mode: CricketModeId) => void;
  onOpenSpecialMode: (mode: 'h2h' | 'speed' | 'mystery' | 'legend') => void;
  onOpenCollection: () => void;
  onOpenAchievements: () => void;
  onOpenFanRank: () => void;
  onOpenLoginStreak: () => void;
  onChangeDifficulty: (difficulty: Difficulty) => void;
  onOpenStats: () => void;
}

const MODE_BAR_FILL: Record<CricketModeId, string> = {
  ipl: 'bg-[#FFE44D]',
  t20: 'bg-[#3BE09A]',
  india: 'bg-[#2553E8]',
  international: 'bg-[#FF76B8]',
};

const MODE_BUTTON_CLASS: Record<CricketModeId, string> = {
  ipl: 'bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D]',
  t20: 'bg-[#3BE09A] hover:bg-[#2AD489] text-[#14121D]',
  india: 'bg-[#2553E8] hover:bg-[#1D46CC] text-white',
  international: 'bg-[#FF76B8] hover:bg-[#F55FA7] text-[#14121D]',
};

export function ModeSelectionScreen({
  dateKey,
  istCountdown,
  difficulty,
  poolCounts,
  dailyByMode,
  statsByMode,
  progression,
  favoritePlayer,
  totalPlayersCount,
  dailyMysteryThemeTitle,
  onSelectMode,
  onOpenSpecialMode,
  onOpenCollection,
  onOpenAchievements,
  onOpenFanRank,
  onOpenLoginStreak,
  onChangeDifficulty,
  onOpenStats,
}: ModeSelectionScreenProps) {
  const overall = computeOverallStats(statsByMode);
  const overallPlayed = overall.dailyPlayed + overall.endlessPlayed;
  const overallWon = overall.dailyWon + overall.endlessWon;
  const overallWinRate = overallPlayed > 0 ? Math.round((overallWon / overallPlayed) * 100) : 0;
  const fanRank = getFanRankProgress(progression.fanPoints);
  const currencyName = getCurrencyLabel(favoritePlayer, false);
  const loginDays = Math.max(1, progression.loginStreak.current);
  const loginMult = getLoginStreakMultiplier(loginDays);
  const powerplayOn = isPowerplayActive(progression.powerplayStreak);
  const isStreakIgnited = progression.loginStreak.current >= 3;
  const isPowerplayIgnited = powerplayOn || isStreakIgnited;

  const dailyCompletedToday = CRICKET_MODE_ORDER.filter((m) => {
    const slot = dailyByMode[m]?.[difficulty];
    return slot && slot.dateKey === dateKey && (slot.status === 'won' || slot.status === 'lost');
  }).length;

  const mysterySolvedToday =
    progression.mysteryDaily?.dateKey === dateKey && progression.mysteryDaily.status === 'won';
  const mysteryDoneToday =
    progression.mysteryDaily?.dateKey === dateKey &&
    (progression.mysteryDaily.status === 'won' || progression.mysteryDaily.status === 'lost');
  const unlockedBadgesCount = ACHIEVEMENTS.filter((a) =>
    Boolean(progression.unlockedAchievements[a.id]),
  ).length;

  return (
    <section aria-label="Choose a cricket game mode" className="flex flex-col gap-5">
      {/* Electric Cobalt Neo-Brutalist Hero Banner */}
      <div className="hero-stadium-banner pop-card rounded-2xl px-5 py-5 sm:px-7 sm:py-6 text-white relative overflow-hidden">
        {/* Crisp decorative 4-point star motif */}
        <svg
          viewBox="0 0 64 64"
          className="pointer-events-none select-none hidden sm:block absolute right-6 top-5 w-11 h-11"
          aria-hidden="true"
        >
          <path
            d="M32 4 C34 26 34 26 56 28 C34 30 34 30 32 52 C30 30 30 30 8 28 C30 26 30 26 32 4 Z"
            fill="#FFE44D"
            stroke="#14121D"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-white/90 pr-0 sm:pr-14">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFE44D] shrink-0" />
            <span>Daily Match #{getPuzzleNumber(dateKey)}</span>
          </span>
          <span className="tabular-nums font-semibold text-[#FFF2B2]">
            Next Daily (IST): {istCountdown}
          </span>
        </div>

        <h1 className="mt-2.5 text-2xl sm:text-[34px] font-extrabold tracking-tight leading-[1.1] text-[#FFF2B2]">
          Choose Your Cricket Mode
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-white/95 max-w-xl leading-relaxed">
          Each mode has its own <strong className="text-[#FFE44D] font-bold">verified player pool</strong>,
          independent daily puzzle, and separate streak tracking.
        </p>

        {/* Overall 4-Mode Snapshot */}
        <div className="mt-4 pt-3.5 border-t-2 border-white/20 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <div>
              <span className="text-white/80">Today&apos;s Dailies: </span>
              <strong className="font-bold text-[#FFE44D] tabular-nums">{dailyCompletedToday}/4</strong>
            </div>
            <div>
              <span className="text-white/80">Overall Win Rate: </span>
              <strong className="font-bold text-[#FFE44D] tabular-nums">{overallWinRate}%</strong>
            </div>
            <div>
              <span className="text-white/80">Best Streak: </span>
              <strong className="font-bold text-[#FFE44D] tabular-nums">{overall.maxDailyStreak}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenStats}
            className="text-xs font-bold text-[#FFF2B2] underline underline-offset-4 hover:text-[#FFE44D] whitespace-nowrap"
          >
            All mode stats
          </button>
        </div>
      </div>

      {/* Clickable Favorite Cricketer Fan Points & Rank Ladder Strip */}
      <button
        type="button"
        onClick={onOpenFanRank}
        className="w-full bg-[#FFF7CC] dark:bg-[#27203A] pop-card rounded-2xl p-3.5 sm:p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-transform hover:-translate-y-0.5"
      >
        <div className="flex items-center gap-3 min-w-0">
          {favoritePlayer ? (
            <PlayerAvatar player={favoritePlayer} size="sm" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 fill-current" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-[family-name:var(--font-display)] text-base sm:text-lg font-extrabold text-[#14121D] dark:text-[#FFE44D] tabular-nums leading-none">
                {formatPoints(progression.fanPoints)} {currencyName}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-[10px] font-extrabold">
                {fanRank.currentTier.title}
              </span>
            </div>
            <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] truncate mt-1">
              {fanRank.currentTier.getMessage(favoritePlayer?.name ?? null)}
            </div>
          </div>
        </div>

        <div className="sm:w-44 shrink-0">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9] mb-1">
            <span>{fanRank.nextTier ? `Next: ${fanRank.nextTier.title}` : 'ELITE MAX'}</span>
            <span className="text-[#2553E8] dark:text-[#FFE44D]">View Ranks →</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white dark:bg-[#1B1528] border-2 border-[#14121D] overflow-hidden">
            <div
              style={{width: `${Math.max(5, fanRank.progressPct)}%`}}
              className="h-full bg-[#2553E8] dark:bg-[#FFE44D] transition-all"
            />
          </div>
        </div>
      </button>

      {/* Daily Login Multiplier + Hot-Streak Powerplay Over Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenLoginStreak}
          className={`relative overflow-hidden pop-card-sm rounded-2xl p-3.5 text-left flex items-center justify-between gap-3 transition-transform hover:-translate-y-0.5 ${
            isStreakIgnited
              ? 'animate-flame-card-ignite bg-gradient-to-r from-[#FFF3C4] via-[#FFE6A3] to-[#FFD89B] dark:from-[#362319] dark:via-[#3B261C] dark:to-[#2D1F34]'
              : 'bg-white dark:bg-[#27203A]'
          }`}
        >
          <FlameEmbers active={isStreakIgnited} />
          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-full border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0 ${
                isStreakIgnited ? 'bg-[#FFF3C4]' : 'bg-[#FFE44D] text-[#14121D]'
              }`}
            >
              {isStreakIgnited ? (
                <IgnitedFlameIcon ignited size="sm" />
              ) : (
                <Flame className="w-4 h-4 fill-current" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate tabular-nums">
                Day {loginDays} Streak · {loginMult}x Points
              </div>
              <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#E5DEF2] inline-flex items-center gap-1.5 mt-0.5">
                <Snowflake className="w-3 h-3 text-[#2553E8] dark:text-[#7BD7FF] shrink-0" />
                <span className="tabular-nums">
                  {isStreakIgnited
                    ? `Ignited · ${progression.loginStreak.freezes} ${progression.loginStreak.freezes === 1 ? 'Freeze' : 'Freezes'}`
                    : `${progression.loginStreak.freezes} Streak ${progression.loginStreak.freezes === 1 ? 'Freeze' : 'Freezes'} ready`}
                </span>
              </div>
            </div>
          </div>
          <span
            className={`relative z-10 text-xs font-extrabold shrink-0 ${
              isStreakIgnited ? 'text-[#C23B00] dark:text-[#FFE44D]' : 'text-[#2553E8] dark:text-[#FFE44D]'
            }`}
          >
            Ladder →
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenLoginStreak}
          className={`relative overflow-hidden pop-card-sm rounded-2xl p-3.5 text-left flex items-center justify-between gap-3 transition-transform hover:-translate-y-0.5 ${
            powerplayOn
              ? 'animate-powerplay-glow animate-flame-card-ignite bg-gradient-to-r from-[#FFE44D] via-[#FFD84D] to-[#FFB84D] text-[#14121D]'
              : isPowerplayIgnited
                ? 'animate-flame-card-ignite bg-gradient-to-r from-[#FFF7CC] via-[#FFEBC2] to-[#FFE0B5] dark:from-[#362519] dark:via-[#32222C] dark:to-[#27203A] text-[#14121D] dark:text-[#FFF3C4]'
                : 'bg-white dark:bg-[#27203A] text-[#14121D] dark:text-[#FFF3C4]'
          }`}
        >
          <FlameEmbers active={isPowerplayIgnited} />
          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-full border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0 ${
                powerplayOn
                  ? 'bg-[#2553E8] text-[#FFE44D]'
                  : isPowerplayIgnited
                    ? 'bg-[#FFE44D] text-[#14121D]'
                    : 'bg-[#E6FAF0] text-[#14121D]'
              }`}
            >
              {isPowerplayIgnited ? (
                <IgnitedFlameIcon ignited size="sm" />
              ) : (
                <Zap className="w-4 h-4 fill-current" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold truncate">
                {powerplayOn ? 'POWERPLAY OVER · 2X ON!' : 'Powerplay Fever (2x Pts)'}
              </div>
              <div
                className={`text-[11px] font-semibold truncate mt-0.5 tabular-nums ${
                  powerplayOn
                    ? 'text-[#14121D]/85'
                    : isPowerplayIgnited
                      ? 'text-[#322E42] dark:text-[#E5DEF2]'
                      : 'text-[#4B465E] dark:text-[#C5BCD9]'
                }`}
              >
                {powerplayOn
                  ? `${progression.powerplayStreak} wins in a row — double points active!`
                  : `${progression.powerplayStreak}/${POWERPLAY_THRESHOLD} consecutive wins to ignite`}
              </div>
            </div>
          </div>
          <span
            className={`relative z-10 px-2 py-0.5 rounded-lg border-2 border-[#14121D] text-[11px] font-extrabold tabular-nums shrink-0 ${
              powerplayOn
                ? 'bg-[#3BE09A] text-[#14121D]'
                : isPowerplayIgnited
                  ? 'bg-[#FF5A1F] text-white'
                  : 'bg-[#FAF6E8] dark:bg-[#1B1528] text-[#14121D] dark:text-[#FFE44D]'
            }`}
          >
            {powerplayOn ? '2X' : `${progression.powerplayStreak}/${POWERPLAY_THRESHOLD}`}
          </span>
        </button>
      </div>

      {/* 4-Tier Difficulty Selector: Starter / Mid / Watcher / Ball Knower */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
            Difficulty · {DIFFICULTY_META[difficulty].label}
          </div>
          <p className="text-xs text-[#4B465E] dark:text-[#C5BCD9] mt-0.5 truncate">
            {DIFFICULTY_META[difficulty].description}
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Difficulty level"
          className="grid grid-cols-4 gap-1 p-1 bg-[#FFF3C4] dark:bg-[#1B1528] rounded-xl border-2 border-[#14121D] dark:border-[#463A66] shrink-0"
        >
          {DIFFICULTY_ORDER.map((tier) => {
            const active = difficulty === tier;
            return (
              <button
                key={tier}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeDifficulty(tier)}
                className={`min-h-[34px] px-2 sm:px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2553E8] text-white border-2 border-[#14121D]'
                    : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
                }`}
              >
                <span className="sm:hidden">{DIFFICULTY_META[tier].shortLabel}</span>
                <span className="hidden sm:inline">{DIFFICULTY_META[tier].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Four Distinct Pop-Pastel Cricket Mode Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CRICKET_MODE_ORDER.map((modeId) => {
          const meta = CRICKET_MODES[modeId];
          const stats = statsByMode[modeId];
          const totalPlayed = stats.dailyPlayed + stats.endlessPlayed;
          const totalWon = stats.dailyWon + stats.endlessWon;
          const winRate = totalPlayed > 0 ? Math.round((totalWon / totalPlayed) * 100) : 0;

          const todaySlot = dailyByMode[modeId]?.[difficulty];
          const isTodayDone =
            todaySlot &&
            todaySlot.dateKey === dateKey &&
            (todaySlot.status === 'won' || todaySlot.status === 'lost');
          const isTodayWon = todaySlot?.dateKey === dateKey && todaySlot.status === 'won';
          const isTodayInProgress =
            todaySlot &&
            todaySlot.dateKey === dateKey &&
            todaySlot.status === 'playing' &&
            todaySlot.guessIds.length > 0;

          return (
            <article
              key={modeId}
              className={`${meta.cardBg} pop-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-transform duration-150 hover:-translate-y-0.5`}
            >
              <div>
                {/* Card Top Header: Circular Ink-Outlined Icon + Mode Title + Daily Status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-full border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0 ${meta.badgeBg}`}
                    >
                      <img
                        src={meta.iconSrc}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 object-contain mix-blend-multiply select-none pointer-events-none"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight truncate">
                        {meta.title}
                      </h2>
                      <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5 tabular-nums">
                        {poolCounts[modeId]}{' '}
                        {difficulty === 'starter'
                          ? 'iconic stars'
                          : difficulty === 'mid'
                            ? 'regular stars'
                            : difficulty === 'watcher'
                              ? 'watcher pool'
                              : 'verified players'}
                      </div>
                    </div>
                  </div>

                  {/* Clean typographic daily status */}
                  <div className="shrink-0 text-xs font-bold pt-0.5">
                    {isTodayWon ? (
                      <span className="inline-flex items-center gap-1 text-[#0E7A4B] dark:text-[#3BE09A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Solved</span>
                      </span>
                    ) : isTodayDone ? (
                      <span className="text-[#4B465E] dark:text-[#C5BCD9]">Done</span>
                    ) : isTodayInProgress ? (
                      <span className="text-[#2553E8] dark:text-[#FFE44D] tabular-nums">
                        {todaySlot.guessIds.length}/6 used
                      </span>
                    ) : (
                      <span className="text-[#14121D]/70 dark:text-[#C5BCD9]">Daily ready</span>
                    )}
                  </div>
                </div>

                {/* Short Description */}
                <p className="mt-3 text-xs sm:text-sm text-[#322E42] dark:text-[#DDD6EC] leading-relaxed">
                  {meta.description}
                </p>

                {/* Mode Progress & Win Rate */}
                <div className="mt-4 pt-3 border-t-2 border-[#14121D]/12 dark:border-white/10">
                  <div className="flex items-center justify-between text-xs text-[#4B465E] dark:text-[#C5BCD9] mb-2">
                    <span>
                      Win rate:{' '}
                      <strong className="text-[#14121D] dark:text-white font-bold tabular-nums">
                        {totalPlayed > 0 ? `${winRate}%` : '—'}
                      </strong>
                      {totalPlayed > 0 && (
                        <span className="tabular-nums">
                          {' '}
                          ({totalWon}/{totalPlayed})
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Flame className="w-3.5 h-3.5 text-[#E85D04] dark:text-[#FFE44D]" />
                      <strong className="text-[#14121D] dark:text-white font-bold">
                        {stats.currentDailyStreak}
                      </strong>
                      <span>streak</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] overflow-hidden">
                    <div
                      style={{width: `${totalPlayed > 0 ? Math.max(8, winRate) : 0}%`}}
                      className={`h-full transition-all ${MODE_BAR_FILL[modeId]}`}
                    />
                  </div>
                </div>
              </div>

              {/* Tactile Pop Play Button */}
              <button
                type="button"
                onClick={() => onSelectMode(modeId)}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 pop-btn ${MODE_BUTTON_CLASS[modeId]}`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isTodayInProgress ? `Continue ${meta.shortLabel}` : `Play ${meta.title}`}</span>
              </button>
            </article>
          );
        })}
      </div>

      {/* Special Challenges Section (Speed Round, Daily Mystery, Legend Mode, Head-to-Head) */}
      <div className="flex flex-col gap-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#14121D] dark:text-[#FFF3C4] tracking-tight">
            Special Challenges
          </h2>
          <span className="text-xs font-bold text-[#4B465E] dark:text-[#C5BCD9]">
            4 Bonus Game Modes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* 1. Speed Round (60s) */}
          <article className="bg-[#FFF7CC] dark:bg-[#27203A] pop-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight">
                      Speed Round
                    </h3>
                    <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                      60-Second Blitz
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-[#2553E8] dark:text-[#FFE44D] tabular-nums">
                  Best: {progression.speedStats.bestScore}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#322E42] dark:text-[#DDD6EC] leading-relaxed">
                Guess as many cricketers as possible within 60 seconds with +4s time bonuses per solve.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSpecialMode('speed')}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 pop-btn"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Start 60s Blitz</span>
            </button>
          </article>

          {/* 2. Daily Mystery Player */}
          <article className="bg-[#F3ECFF] dark:bg-[#27203A] pop-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#C4B5FD] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight">
                      Mystery Player
                    </h3>
                    <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9] truncate max-w-[160px]">
                      Theme: {dailyMysteryThemeTitle}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold shrink-0">
                  {mysterySolvedToday ? (
                    <span className="text-[#0E7A4B] dark:text-[#3BE09A]">Solved</span>
                  ) : mysteryDoneToday ? (
                    <span className="text-[#4B465E] dark:text-[#C5BCD9]">Done</span>
                  ) : (
                    <span className="text-[#2553E8] dark:text-[#C4B5FD]">Daily Ready</span>
                  )}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#322E42] dark:text-[#DDD6EC] leading-relaxed">
                Daily themed challenge with 5 progressive career clues — crack it in 5 tries.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSpecialMode('mystery')}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#C4B5FD] hover:bg-[#B29FF8] text-[#14121D] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 pop-btn"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{mysteryDoneToday ? 'View Today’s Mystery' : 'Play Daily Mystery'}</span>
            </button>
          </article>

          {/* 3. Legend Mode */}
          <article className="bg-[#FFF0E3] dark:bg-[#27203A] pop-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#FFB478] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight">
                      Legend Mode
                    </h3>
                    <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                      5 Tries · Strict Hints
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-[#14121D] dark:text-[#FFB478] tabular-nums">
                  Best: {progression.legendStats.bestStreak}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#322E42] dark:text-[#DDD6EC] leading-relaxed">
                Test your Hall of Fame knowledge on retired cricket greats with fewer hints &amp; no lifelines.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSpecialMode('legend')}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FFB478] hover:bg-[#FFA259] text-[#14121D] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 pop-btn"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Enter Legend Mode</span>
            </button>
          </article>

          {/* 4. Head-to-Head */}
          <article className="bg-[#FFEBF5] dark:bg-[#27203A] pop-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#FF76B8] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
                    <Swords className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight">
                      Head-to-Head
                    </h3>
                    <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                      Challenge Friends
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-[#A61B60] dark:text-[#FF76B8] tabular-nums">
                  {progression.h2hStats.won}W · {progression.h2hStats.created} Sent
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#322E42] dark:text-[#DDD6EC] leading-relaxed">
                Share an encrypted link or code and race friends to solve the exact same mystery cricketer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSpecialMode('h2h')}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FF76B8] hover:bg-[#F55FA7] text-[#14121D] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 pop-btn"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Challenge a Friend</span>
            </button>
          </article>
        </div>
      </div>

      {/* Cricketer Collection & Achievements Quick Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenCollection}
          className="bg-white dark:bg-[#27203A] pop-card-sm rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate">
                Cricketer Collection
              </div>
              <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums">
                {progression.collectedIds.length} / {totalPlayersCount} cards collected
              </div>
            </div>
          </div>
          <span className="text-xs font-extrabold text-[#2553E8] dark:text-[#3BE09A] shrink-0">
            Open →
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAchievements}
          className="bg-white dark:bg-[#27203A] pop-card-sm rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-transform hover:-translate-y-0.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#7BD7FF] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate">
                Achievement Badges
              </div>
              <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums">
                {unlockedBadgesCount} / {ACHIEVEMENTS.length} badges unlocked
              </div>
            </div>
          </div>
          <span className="text-xs font-extrabold text-[#2553E8] dark:text-[#7BD7FF] shrink-0">
            View →
          </span>
        </button>
      </div>
    </section>
  );
}

