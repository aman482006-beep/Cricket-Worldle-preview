import {CheckCircle2, Flame, Shield, Snowflake, Sparkles, X, Zap} from 'lucide-react';
import type {Cricketer} from '../types/cricket';
import {
  getCombinedPointsMultiplier,
  getLoginStreakMultiplier,
  isPowerplayActive,
  LOGIN_STREAK_LADDER,
  MAX_STREAK_FREEZES,
  POWERPLAY_THRESHOLD,
} from '../engine/engagementEngine';
import {getCurrencyLabel} from '../engine/fanPoints';
import type {LoginStreakState} from '../engine/progressionStore';
import {FlameEmbers, IgnitedFlameIcon} from './FlameIgnition';

interface LoginStreakModalProps {
  isOpen: boolean;
  loginStreak: LoginStreakState;
  powerplayStreak: number;
  favoritePlayer: Cricketer | null;
  todayDateKey: string;
  onClose: () => void;
}

export function LoginStreakModal({
  isOpen,
  loginStreak,
  powerplayStreak,
  favoritePlayer,
  todayDateKey,
  onClose,
}: LoginStreakModalProps) {
  if (!isOpen) return null;

  const activeDays = Math.max(1, loginStreak.current);
  const loginMult = getLoginStreakMultiplier(activeDays);
  const powerplayOn = isPowerplayActive(powerplayStreak);
  const isStreakIgnited = loginStreak.current >= 3;
  const isPowerplayIgnited = powerplayOn || isStreakIgnited;
  const {totalMult} = getCombinedPointsMultiplier(activeDays, powerplayStreak);
  const currencyShort = getCurrencyLabel(favoritePlayer, true);
  const freezeSavedToday = loginStreak.lastFreezeUsedDate === todayDateKey;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-streak-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14121D]/70 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-lg bg-white dark:bg-[#27203A] rounded-t-2xl sm:rounded-2xl pop-card overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative overflow-hidden px-5 py-4 bg-[#2553E8] text-white border-b-2 border-[#14121D] shrink-0">
          <FlameEmbers active={isStreakIgnited} />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold text-[#FFE44D] uppercase tracking-wide inline-flex items-center gap-1.5">
                {isStreakIgnited ? (
                  <IgnitedFlameIcon ignited size="xs" />
                ) : (
                  <Flame className="w-3.5 h-3.5 fill-current" />
                )}
                <span>
                  {isStreakIgnited ? 'Flame Streak Ignited · Daily Multiplier' : 'Daily Login Multiplier'}
                </span>
              </div>
              <h2
                id="login-streak-title"
                className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] leading-tight mt-0.5 tabular-nums"
              >
                Day {activeDays} · {loginMult}x Points
              </h2>
              <p className="text-xs font-semibold text-white/90 mt-0.5">
                Play daily to climb up to <strong className="text-[#FFE44D]">2.0x</strong> on all{' '}
                {currencyShort} earned.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close daily streak"
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border-2 border-white/40 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Live Combined Multiplier Summary */}
          <div className="mt-3.5 p-3 rounded-xl bg-white/12 border-2 border-white/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#FFE44D] fill-current shrink-0" />
              <div>
                <div className="font-extrabold text-white">Active Boost Right Now</div>
                <div className="text-[11px] text-white/85">
                  Login {loginMult}x {powerplayOn ? '× Powerplay 2x' : '(Win 3 in a row for 2x Powerplay)'}
                </div>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] font-[family-name:var(--font-display)] text-base font-extrabold tabular-nums shrink-0">
              {totalMult}x
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {freezeSavedToday && (
            <div className="p-3 rounded-xl bg-[#E5F6FF] dark:bg-[#1D2D44] border-2 border-[#2553E8] text-xs font-bold text-[#14121D] dark:text-[#E5F6FF] flex items-center gap-2.5">
              <Snowflake className="w-5 h-5 text-[#2553E8] dark:text-[#7BD7FF] shrink-0" />
              <span>
                Streak Freeze activated! Your login streak was saved automatically after missing yesterday.
              </span>
            </div>
          )}

          {/* 7-Day Multiplier Ladder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                7-Day Multiplier Ladder
              </h3>
              <span className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums">
                Best: {loginStreak.best}d · Total Check-ins: {loginStreak.totalCheckIns}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {LOGIN_STREAK_LADDER.map((step) => {
                const isCurrent =
                  step.day === 7 ? activeDays >= 7 : activeDays === step.day;
                const isReached = activeDays >= step.day;

                return (
                  <div
                    key={step.day}
                    className={`rounded-xl border-2 p-2 flex flex-col items-center justify-between text-center transition-all ${
                      isCurrent
                        ? 'bg-[#FFE44D] text-[#14121D] border-[#14121D] shadow-[2px_2px_0_#14121D]'
                        : isReached
                          ? 'bg-[#E6FAF0] dark:bg-[#1C332B] text-[#14121D] dark:text-[#3BE09A] border-[#14121D] dark:border-[#3BE09A]'
                          : 'bg-[#FAF6E8] dark:bg-[#1F1930] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/20 dark:border-[#463A66]'
                    }`}
                  >
                    <span className="text-[10px] font-extrabold leading-none">
                      D{step.day === 7 ? '7+' : step.day}
                    </span>
                    <span className="font-[family-name:var(--font-display)] text-xs sm:text-sm font-extrabold tabular-nums my-1 leading-none">
                      {step.multiplier}x
                    </span>
                    <span className="text-[9px] font-bold leading-none tabular-nums">
                      {step.grantsFreeze ? '+❄️' : isReached ? '✓' : `+${step.bonusPoints}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Streak Freeze Vault */}
          <div className="p-3.5 rounded-2xl bg-[#E5F6FF] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-[#7BD7FF] text-[#14121D] border-2 border-[#14121D] flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                    Streak Freezes
                  </div>
                  <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                    Auto-protects your streak if you miss 1 day
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {Array.from({length: MAX_STREAK_FREEZES}).map((_, idx) => {
                  const filled = idx < loginStreak.freezes;
                  return (
                    <span
                      key={idx}
                      className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center ${
                        filled
                          ? 'bg-[#2553E8] text-white border-[#14121D]'
                          : 'bg-white/60 dark:bg-[#27203A] text-[#6A647E] border-[#14121D]/25 dark:border-[#463A66]'
                      }`}
                    >
                      <Snowflake className="w-3.5 h-3.5" />
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-[#14121D]/15 dark:border-white/10 text-[11px] font-semibold text-[#322E42] dark:text-[#DDD6EC] flex items-center justify-between gap-2">
              <span>Earn +1 Freeze every 5 login days &amp; on every Fan Rank Up!</span>
              <span className="font-extrabold text-[#2553E8] dark:text-[#7BD7FF] tabular-nums shrink-0">
                {loginStreak.freezes}/{MAX_STREAK_FREEZES} Ready
              </span>
            </div>
          </div>

          {/* Powerplay Over Fever Progress */}
          <div
            className={`relative overflow-hidden p-3.5 rounded-2xl border-2 border-[#14121D] ${
              powerplayOn
                ? 'animate-powerplay-glow animate-flame-card-ignite bg-gradient-to-r from-[#FFE44D] via-[#FFD84D] to-[#FFB84D] text-[#14121D] shadow-[3px_3px_0_#14121D]'
                : isPowerplayIgnited
                  ? 'animate-flame-card-ignite bg-gradient-to-r from-[#FFF7CC] to-[#FFE0B5] dark:from-[#362519] dark:to-[#27203A] text-[#14121D] dark:text-[#FFF3C4] dark:border-[#FF8A00]'
                  : 'bg-[#FFF7CC] dark:bg-[#1F1930] text-[#14121D] dark:text-[#FFF3C4] dark:border-[#463A66]'
            }`}
          >
            <FlameEmbers active={isPowerplayIgnited} />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isPowerplayIgnited ? (
                  <IgnitedFlameIcon ignited size="sm" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" />
                )}
                <span className="text-xs sm:text-sm font-extrabold">
                  {powerplayOn
                    ? `POWERPLAY OVER ACTIVE (${powerplayStreak}W Streak!)`
                    : 'Hot-Streak Powerplay Over (2x Points)'}
                </span>
              </div>
              <span className="text-xs font-extrabold tabular-nums">
                {powerplayOn ? '2X ON' : `${powerplayStreak}/${POWERPLAY_THRESHOLD} Wins`}
              </span>
            </div>
            <p className="relative z-10 mt-1 text-[11px] font-semibold opacity-85">
              {powerplayOn
                ? 'Every guess and victory earns DOUBLE Fan Points until your win streak ends!'
                : `Win ${POWERPLAY_THRESHOLD - powerplayStreak} more ${POWERPLAY_THRESHOLD - powerplayStreak === 1 ? 'round' : 'rounds'} in a row to ignite 2x Powerplay Over!`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3BE09A] hover:bg-[#2AD489] text-[#14121D] font-extrabold text-sm inline-flex items-center justify-center gap-2 pop-btn"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Back to Pitch</span>
          </button>
        </div>
      </div>
    </div>
  );
}
