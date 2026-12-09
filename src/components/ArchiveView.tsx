import {ArrowLeft, Calendar, Check, Play} from 'lucide-react';
import type {CricketModeId, Difficulty} from '../types/cricket';
import {getPreviousIstDateKey, getPuzzleNumber} from '../engine/cricketEngine';
import {
  CRICKET_MODES,
  CRICKET_MODE_ORDER,
  DIFFICULTY_META,
  DIFFICULTY_ORDER,
} from '../engine/metadata';

interface ArchiveViewProps {
  cricketMode: CricketModeId;
  todayDateKey: string;
  activeArchiveDate: string | null;
  difficulty: Difficulty;
  completedArchiveDates: Record<string, 'won' | 'lost'>;
  onChangeCricketMode: (mode: CricketModeId) => void;
  onChangeDifficulty: (difficulty: Difficulty) => void;
  onSelectDate: (dateKey: string) => void;
  onReturnToToday: () => void;
  onBackToPlay: () => void;
}

export function ArchiveView({
  cricketMode,
  todayDateKey,
  activeArchiveDate,
  difficulty,
  completedArchiveDates,
  onChangeCricketMode,
  onChangeDifficulty,
  onSelectDate,
  onReturnToToday,
  onBackToPlay,
}: ArchiveViewProps) {
  const modeMeta = CRICKET_MODES[cricketMode];
  const pastDates: string[] = [];
  let cursor = getPreviousIstDateKey(todayDateKey);
  for (let i = 0; i < 14; i++) {
    pastDates.push(cursor);
    cursor = getPreviousIstDateKey(cursor);
  }

  return (
    <section aria-labelledby="archive-page-title" className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="archive-page-title"
            className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#14121D] dark:text-[#FFF3C4]"
          >
            Daily Archive
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
            Replay any of the past 14 IST daily challenges across modes and tiers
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

      {/* Mode & Difficulty Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Archive cricket mode"
          className="grid grid-cols-4 gap-1 p-1 bg-white dark:bg-[#27203A] rounded-xl pop-card-sm"
        >
          {CRICKET_MODE_ORDER.map((m) => {
            const isActive = cricketMode === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangeCricketMode(m)}
                className={`min-h-[34px] px-2.5 sm:px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  isActive
                    ? `${CRICKET_MODES[m].accentBg} border-2 border-[#14121D]`
                    : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
                }`}
              >
                {CRICKET_MODES[m].shortLabel}
              </button>
            );
          })}
        </div>

        <div
          role="tablist"
          aria-label="Archive difficulty tier"
          className="grid grid-cols-4 gap-1 p-1 bg-white dark:bg-[#27203A] rounded-xl pop-card-sm"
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
                    ? 'bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D]'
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

      {/* Today's Challenge Return Card (Electric Cobalt Pop Banner) */}
      <button
        type="button"
        onClick={onReturnToToday}
        className="w-full px-4 py-3.5 rounded-2xl bg-[#2553E8] hover:bg-[#1D46CC] text-white text-left flex items-center justify-between gap-3 pop-btn"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Calendar className="w-5 h-5 text-[#FFE44D] shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#FFF2B2] truncate">
              Today&apos;s {modeMeta.shortLabel} Daily #{getPuzzleNumber(todayDateKey)} ·{' '}
              {DIFFICULTY_META[difficulty].label}
            </div>
            <div className="text-xs text-white/85 tabular-nums">
              {todayDateKey} (IST)
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFE44D] whitespace-nowrap shrink-0">
          <span>Play today</span>
          <Play className="w-3.5 h-3.5 fill-current" />
        </span>
      </button>

      {/* Past 14 Days Grid — Crisp white black-bordered rows inspired directly by reference FAQ rows */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
          <h2 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
            Past 14 {modeMeta.shortLabel} challenges ({DIFFICULTY_META[difficulty].label})
          </h2>
          <span className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums">
            14 puzzles
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pastDates.map((dKey) => {
            const num = getPuzzleNumber(dKey);
            const resultKey = `${cricketMode}:${dKey}:${difficulty}`;
            const result = completedArchiveDates[resultKey];
            const isSelected = activeArchiveDate === dKey;

            return (
              <button
                key={dKey}
                type="button"
                onClick={() => onSelectDate(dKey)}
                className={`w-full px-4 min-h-[58px] py-3 rounded-2xl flex items-center justify-between gap-3 text-left pop-btn ${
                  isSelected
                    ? 'bg-[#FFE44D] text-[#14121D]'
                    : 'bg-white dark:bg-[#27203A] hover:bg-[#FFF9DC] dark:hover:bg-[#312948] text-[#14121D] dark:text-[#F8F4E6]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold tabular-nums truncate">
                    {modeMeta.shortLabel} Daily #{num}
                  </div>
                  <div
                    className={`text-xs tabular-nums ${
                      isSelected ? 'text-[#14121D]/75 font-semibold' : 'text-[#4B465E] dark:text-[#C5BCD9]'
                    }`}
                  >
                    {dKey} (IST)
                  </div>
                </div>
                <div className="shrink-0 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap">
                  {result === 'won' ? (
                    <span className="inline-flex items-center gap-1 text-[#0E7A4B] dark:text-[#3BE09A]">
                      <Check className="w-4 h-4 stroke-[2.6]" />
                      <span>Solved</span>
                    </span>
                  ) : result === 'lost' ? (
                    <span className="text-[#4B465E] dark:text-[#C5BCD9]">Revealed</span>
                  ) : (
                    <span className={isSelected ? 'text-[#14121D]' : 'text-[#2553E8] dark:text-[#FFE44D]'}>
                      Play
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
