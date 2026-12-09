import {ArrowLeft, Play} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {CricketModeId, ModeStatsMap} from '../types/cricket';
import {CRICKET_MODES, CRICKET_MODE_ORDER} from '../engine/metadata';
import {computeOverallStats, getAverageAttempts} from '../engine/cricketEngine';

interface StatsViewProps {
  statsByMode: ModeStatsMap;
  initialTab: 'overall' | CricketModeId;
  istCountdown: string;
  onPlayMode: (mode: CricketModeId) => void;
  onBackToPlay: () => void;
}

const DIST_KEYS = ['1', '2', '3', '4', '5', '6', '7'] as const;

export function StatsView({
  statsByMode,
  initialTab,
  istCountdown,
  onPlayMode,
  onBackToPlay,
}: StatsViewProps) {
  const [selectedTab, setSelectedTab] = useState<'overall' | CricketModeId>(initialTab);

  useEffect(() => {
    setSelectedTab(initialTab);
  }, [initialTab]);

  const stats =
    selectedTab === 'overall' ? computeOverallStats(statsByMode) : statsByMode[selectedTab];

  const totalPlayed = stats.dailyPlayed + stats.endlessPlayed;
  const totalWon = stats.dailyWon + stats.endlessWon;
  const totalLost = Math.max(0, totalPlayed - totalWon);
  const winRate = totalPlayed > 0 ? Math.round((totalWon / totalPlayed) * 100) : 0;
  const avgAttempts = getAverageAttempts(stats);
  const maxBucket = Math.max(1, ...DIST_KEYS.map((k) => stats.guessDistribution[k] ?? 0));

  return (
    <section aria-labelledby="stats-page-title" className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="stats-page-title"
            className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#14121D] dark:text-[#FFF3C4]"
          >
            Statistics
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
            Track Daily streaks, Endless runs, and guess distribution across every mode
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToPlay}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#27203A] pop-btn text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to Play</span>
        </button>
      </div>

      {/* Mode Filter Tabs */}
      <div
        role="tablist"
        aria-label="Statistics mode filter"
        className="grid grid-cols-5 gap-1 p-1.5 rounded-2xl bg-white dark:bg-[#27203A] pop-card-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedTab === 'overall'}
          onClick={() => setSelectedTab('overall')}
          className={`min-h-[36px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
            selectedTab === 'overall'
              ? 'bg-[#2553E8] text-white border-2 border-[#14121D]'
              : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
          }`}
        >
          All
        </button>
        {CRICKET_MODE_ORDER.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={selectedTab === m}
            onClick={() => setSelectedTab(m)}
            className={`min-h-[36px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
              selectedTab === m
                ? `${CRICKET_MODES[m].accentBg} border-2 border-[#14121D]`
                : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
            }`}
          >
            {CRICKET_MODES[m].shortLabel}
          </button>
        ))}
      </div>

      {/* Primary KPI Overview Card */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center pb-5 border-b-2 border-[#14121D]/10 dark:border-white/10">
          <div>
            <div className="font-[family-name:var(--font-display)] text-4xl font-bold text-[#14121D] dark:text-white tabular-nums">
              {totalPlayed}
            </div>
            <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">Played</div>
          </div>
          <div>
            <div className="font-[family-name:var(--font-display)] text-4xl font-bold text-[#14121D] dark:text-white tabular-nums">
              {winRate}%
            </div>
            <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">Win rate</div>
          </div>
          <div>
            <div className="font-[family-name:var(--font-display)] text-4xl font-bold text-[#2553E8] dark:text-[#FFE44D] tabular-nums">
              {stats.currentDailyStreak}
            </div>
            <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
              {selectedTab === 'overall' ? 'Top active streak' : 'Daily streak'}
            </div>
          </div>
          <div>
            <div className="font-[family-name:var(--font-display)] text-4xl font-bold text-[#14121D] dark:text-white tabular-nums">
              {avgAttempts}
            </div>
            <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">Avg tries</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-[#E6FAF0] dark:bg-[#19332A] border-2 border-[#14121D] dark:border-[#3BE09A]/40 py-3 px-2">
            <div className="font-extrabold text-[#0E7A4B] dark:text-[#3BE09A] tabular-nums text-base">
              {totalWon}
            </div>
            <div className="text-xs font-semibold text-[#14121D]/75 dark:text-[#C5BCD9]">Wins</div>
          </div>
          <div className="rounded-xl bg-[#FFEBF5] dark:bg-[#3A1E30] border-2 border-[#14121D] dark:border-[#FF76B8]/40 py-3 px-2">
            <div className="font-extrabold text-[#14121D] dark:text-[#FF76B8] tabular-nums text-base">
              {totalLost}
            </div>
            <div className="text-xs font-semibold text-[#14121D]/75 dark:text-[#C5BCD9]">Losses</div>
          </div>
          <div className="rounded-xl bg-[#FFF7CC] dark:bg-[#3A3114] border-2 border-[#14121D] dark:border-[#FFE44D]/40 py-3 px-2">
            <div className="font-extrabold text-[#14121D] dark:text-[#FFE44D] tabular-nums text-base">
              {stats.maxDailyStreak}
            </div>
            <div className="text-xs font-semibold text-[#14121D]/75 dark:text-[#C5BCD9]">Best streak</div>
          </div>
        </div>
      </div>

      {/* Guess Distribution + Endless & Countdown */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
            Daily guess distribution
          </h2>
          {selectedTab !== 'overall' && (
            <button
              type="button"
              onClick={() => onPlayMode(selectedTab)}
              className="text-xs font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Play {CRICKET_MODES[selectedTab].shortLabel}</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          {DIST_KEYS.map((key) => {
            const count = stats.guessDistribution[key] ?? 0;
            const widthPct = count > 0 ? Math.max(12, Math.round((count / maxBucket) * 100)) : 8;
            return (
              <div key={key} className="flex items-center gap-3 text-xs sm:text-sm">
                <span className="w-6 font-bold text-[#14121D] dark:text-[#F8F4E6] tabular-nums text-right">
                  {key === '7' ? '7*' : key}
                </span>
                <div className="flex-1 bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D]/20 dark:border-[#463A66] rounded-xl h-8 overflow-hidden p-0.5">
                  <div
                    style={{width: `${widthPct}%`}}
                    className={`h-full rounded-lg flex items-center justify-end px-2.5 text-xs font-extrabold tabular-nums transition-[width] duration-300 ${
                      count > 0
                        ? 'bg-[#3BE09A] text-[#14121D] border border-[#14121D]'
                        : 'bg-[#ECE6D3] dark:bg-[#312948] text-[#6A647E] dark:text-[#B4ABC9]'
                    }`}
                  >
                    {count}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-2.5 text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9]">
          *7 indicates solved on Extra Ball
        </p>

        <div className="mt-5 pt-4 border-t-2 border-[#14121D]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <div className="font-extrabold text-[#14121D] dark:text-white">Endless mode</div>
            <div className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] tabular-nums mt-0.5">
              {stats.endlessWon} solved · Best run {stats.endlessBestStreak}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9]">Next Daily (IST)</div>
            <div className="font-extrabold text-[#2553E8] dark:text-[#FFE44D] tabular-nums mt-0.5">
              {istCountdown}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
