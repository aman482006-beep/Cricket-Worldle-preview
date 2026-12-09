import {ArrowDown, ArrowUp, Check, Copy, Download, Play, Share2, X} from 'lucide-react';
import {useState} from 'react';
import type {
  CellMatchState,
  Cricketer,
  CricketModeId,
  Difficulty,
  GameMode,
  GuessEvaluation,
  PlayerStats,
} from '../types/cricket';
import {
  BASE_MAX_GUESSES,
  BONUS_MAX_GUESSES,
  buildShareText,
  getCareerStatus,
  getCareerStatusShortLabel,
  getCleanBowlingStyleForRole,
  getPlayerAge,
  getPuzzleNumber,
} from '../engine/cricketEngine';
import {haptics} from '../engine/haptics';
import {COUNTRY_META, CRICKET_MODES, DIFFICULTY_META, IPL_TEAM_NAMES} from '../engine/metadata';
import {downloadOrShareCardPng} from '../engine/shareCardCanvas';
import {PlayerAvatar} from './PlayerAvatar';

interface RevealModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: Cricketer;
  won: boolean;
  bonusUsed: boolean;
  usedLifeline?: boolean;
  isYouTubePlayables?: boolean;
  cricketMode: CricketModeId;
  mode: GameMode;
  difficulty: Difficulty;
  dateKey: string;
  isArchive?: boolean;
  istCountdown: string;
  evaluations: GuessEvaluation[];
  stats: PlayerStats;
  onCopyShare: (text: string) => Promise<boolean>;
  onPlayNext: () => void;
  onSwitchDailyDifficulty: () => void;
}

const TILE_HEADERS = ['CTY', 'IPL', 'ROL', 'BAT', 'AGE'] as const;

function tileColor(state: CellMatchState): string {
  if (state === 'exact') return 'bg-[#3BE09A] border-[#14121D]';
  if (state === 'close') return 'bg-[#FFE44D] border-[#14121D]';
  return 'bg-[#FAF6E8] dark:bg-[#312948] border-[#14121D]/30 dark:border-[#5D5082]';
}

export function RevealModal({
  isOpen,
  onClose,
  target,
  won,
  bonusUsed,
  usedLifeline = false,
  isYouTubePlayables = false,
  cricketMode,
  mode,
  difficulty,
  dateKey,
  isArchive = false,
  istCountdown,
  evaluations,
  stats,
  onCopyShare,
  onPlayNext,
  onSwitchDailyDifficulty,
}: RevealModalProps) {
  const [copied, setCopied] = useState(false);
  const [cardSaveState, setCardSaveState] = useState<'idle' | 'saving' | 'done'>('idle');

  if (!isOpen) return null;

  const modeMeta = CRICKET_MODES[cricketMode];
  const maxAttempts = bonusUsed ? BONUS_MAX_GUESSES : BASE_MAX_GUESSES;
  const age = getPlayerAge(target);
  const scoreLabel = won ? `${evaluations.length}/${maxAttempts}` : `X/${maxAttempts}`;
  const activeStreak = mode === 'daily' ? stats.currentDailyStreak : stats.endlessCurrentStreak;
  const shareText = buildShareText({
    cricketMode,
    mode,
    dateKey,
    difficulty,
    won,
    bonusUsed,
    usedLifeline,
    evaluations,
  });

  const canNativeShare =
    !isYouTubePlayables &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function';

  async function handleCopy() {
    haptics.tap();
    const ok = await onCopyShare(shareText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  }

  async function handleSaveCardPng() {
    if (cardSaveState === 'saving') return;
    haptics.tap();
    setCardSaveState('saving');
    const result = await downloadOrShareCardPng(
      {
        cricketMode,
        mode,
        dateKey,
        difficulty,
        won,
        bonusUsed,
        usedLifeline,
        streakCount: activeStreak,
        evaluations,
      },
      isYouTubePlayables,
    );
    if (result !== 'failed') {
      setCardSaveState('done');
      setTimeout(() => setCardSaveState('idle'), 2200);
    } else {
      setCardSaveState('idle');
    }
  }

  async function handleNativeShare() {
    haptics.tap();
    if (!canNativeShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: `Cricket Wordle · ${modeMeta.shortLabel}`,
        text: shareText,
      });
    } catch {
      // User dismissed share sheet or iframe blocked native share -> fallback to copy
      await handleCopy();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14121D]/65 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-md bg-white dark:bg-[#27203A] rounded-t-2xl sm:rounded-2xl pop-card overflow-hidden max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Solid Pop Header Strip */}
        <div
          className={`px-5 py-4 flex items-center justify-between gap-3 border-b-2 border-[#14121D] ${
            won ? 'bg-[#3BE09A] text-[#14121D]' : 'bg-[#2553E8] text-white'
          }`}
        >
          <div>
            <h2
              id="reveal-title"
              className={`font-[family-name:var(--font-display)] text-2xl font-bold leading-none ${
                won ? 'text-[#14121D]' : 'text-[#FFF2B2]'
              }`}
            >
              {won ? `Solved in ${evaluations.length} of ${maxAttempts}` : 'Out of Attempts'}
            </h2>
            <p className={`text-xs font-semibold mt-1 ${won ? 'text-[#14121D]/80' : 'text-white/90'}`}>
              {modeMeta.title} ·{' '}
              {mode === 'daily'
                ? `${isArchive ? 'Archive' : 'Daily'} · ${DIFFICULTY_META[difficulty].label}`
                : `Endless · ${DIFFICULTY_META[difficulty].label}`}
              {usedLifeline ? ' · 1 clue used' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close result"
            className={`w-9 h-9 flex items-center justify-center rounded-xl border-2 border-[#14121D] transition-colors ${
              won
                ? 'bg-white/80 hover:bg-white text-[#14121D]'
                : 'bg-white/15 hover:bg-white/25 text-white border-white/40'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Player Profile Reveal */}
        <div className="p-5">
          <div className="flex items-start gap-4">
            <PlayerAvatar player={target} size="lg" />
            <div className="min-w-0 flex-1">
              <h3 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14121D] dark:text-[#FFF3C4] leading-none">
                {target.name}
              </h3>
              <p className="text-sm font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-1.5 leading-snug flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  {COUNTRY_META[target.country].name} · {target.role}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-extrabold border-2 border-[#14121D] ${
                    getCareerStatus(target) === 'active'
                      ? 'bg-[#3BE09A] text-[#14121D]'
                      : 'bg-[#FFE44D] text-[#14121D]'
                  }`}
                >
                  {getCareerStatusShortLabel(target)}
                </span>
              </p>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <div>
                  <dt className="text-[#4B465E] dark:text-[#B4ABC9]">IPL</dt>
                  <dd className="font-bold text-[#14121D] dark:text-[#F8F4E6] truncate">
                    {target.iplTeam === 'None' ? 'No IPL team' : IPL_TEAM_NAMES[target.iplTeam]}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Bat · Age</dt>
                  <dd className="font-bold text-[#14121D] dark:text-[#F8F4E6] tabular-nums">
                    {target.battingHand}-hand · {age}
                  </dd>
                </div>
                {getCleanBowlingStyleForRole(target) && (
                  <div className="col-span-2">
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">Bowling</dt>
                    <dd className="font-bold text-[#14121D] dark:text-[#F8F4E6] truncate">
                      {getCleanBowlingStyleForRole(target)}
                    </dd>
                  </div>
                )}
                {target.leagues && target.leagues.length > 0 && (
                  <div className="col-span-2">
                    <dt className="text-[#4B465E] dark:text-[#B4ABC9]">T20 Leagues</dt>
                    <dd className="font-bold text-[#14121D] dark:text-[#F8F4E6] truncate">
                      {target.leagues.join(' · ')}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Short Career Fact */}
          <div className="mt-4 p-4 rounded-xl bg-[#FFF7CC] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] text-sm font-medium text-[#14121D] dark:text-[#F8F4E6] leading-relaxed">
            {target.fact}
          </div>

          {/* Mode Streak Snapshot */}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#E5F6FF] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] py-3 px-2">
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2553E8] dark:text-[#7BD7FF] tabular-nums leading-none">
                {mode === 'daily' ? stats.currentDailyStreak : stats.endlessCurrentStreak}
              </div>
              <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-1">
                {mode === 'daily' ? `${modeMeta.shortLabel} streak` : 'Current run'}
              </div>
            </div>
            <div className="rounded-xl bg-[#E6FAF0] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] py-3 px-2">
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#14121D] dark:text-[#3BE09A] tabular-nums leading-none">
                {mode === 'daily' ? stats.maxDailyStreak : stats.endlessBestStreak}
              </div>
              <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-1">Best streak</div>
            </div>
            <div className="rounded-xl bg-[#FFEBF5] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] py-3 px-2">
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#14121D] dark:text-[#FF76B8] tabular-nums leading-none">
                {mode === 'daily'
                  ? stats.dailyPlayed > 0
                    ? `${Math.round((stats.dailyWon / stats.dailyPlayed) * 100)}%`
                    : '0%'
                  : stats.endlessWon}
              </div>
              <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-1">
                {mode === 'daily' ? 'Win rate' : 'Solved'}
              </div>
            </div>
          </div>

          {/* Visual Spoiler-Free Scorecard Preview Card */}
          <div className="mt-4 rounded-xl bg-[#FAF6E8] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66] p-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b-2 border-[#14121D]/12 dark:border-white/10 text-xs">
              <span className="font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate">
                Cricket Wordle · {modeMeta.shortLabel}{' '}
                {mode === 'daily' ? `#${getPuzzleNumber(dateKey)}` : 'Endless'}
              </span>
              <span className="font-extrabold text-[#2553E8] dark:text-[#FFE44D] tabular-nums shrink-0">
                {scoreLabel}
                {usedLifeline ? ' · 1 clue' : ''}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              {/* Mini Column Headers */}
              <div className="grid grid-cols-[repeat(5,26px)_18px] gap-1.5 text-[9px] font-bold text-[#4B465E] dark:text-[#C5BCD9] text-center">
                {TILE_HEADERS.map((col) => (
                  <span key={col}>{col}</span>
                ))}
                <span aria-hidden="true" />
              </div>

              {/* Visual Tile Rows */}
              {evaluations.map((ev, idx) => {
                const states: CellMatchState[] = [
                  ev.country,
                  ev.iplTeam,
                  ev.role,
                  ev.battingHand,
                  ev.age.state,
                ];
                return (
                  <div
                    key={`${ev.player.id}-${idx}`}
                    className="grid grid-cols-[repeat(5,26px)_18px] gap-1.5 items-center"
                  >
                    {states.map((st, cIdx) => (
                      <span
                        key={cIdx}
                        className={`w-[26px] h-[22px] rounded-[5px] border-2 ${tileColor(st)}`}
                      />
                    ))}
                    <span className="w-[18px] flex items-center justify-center text-[#14121D] dark:text-[#C5BCD9]">
                      {ev.age.direction === 'older' ? (
                        <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" aria-label="Older" />
                      ) : ev.age.direction === 'younger' ? (
                        <ArrowDown className="w-3.5 h-3.5 stroke-[2.5]" aria-label="Younger" />
                      ) : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-4 flex flex-col gap-3 pb-safe">
            <div className="grid grid-cols-2 gap-2.5">
              {canNativeShare ? (
                <div className="grid grid-cols-[1fr_44px] gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn whitespace-nowrap"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    aria-label={copied ? 'Scorecard copied' : 'Copy scorecard text'}
                    title="Copy scorecard"
                    className="min-h-[44px] w-11 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] flex items-center justify-center pop-btn"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn whitespace-nowrap"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied' : 'Copy scorecard'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onPlayNext}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{mode === 'daily' ? `Play ${modeMeta.shortLabel} Endless` : 'Next player'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleSaveCardPng()}
              disabled={cardSaveState === 'saving'}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#3BE09A] hover:bg-[#2AD489] disabled:opacity-60 text-[#14121D] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 pop-btn whitespace-nowrap"
            >
              {cardSaveState === 'done' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>
                {cardSaveState === 'saving'
                  ? 'Rendering spoiler-free card...'
                  : cardSaveState === 'done'
                    ? 'Result Card Saved!'
                    : 'Download Spoiler-Free Result Card (PNG)'}
              </span>
            </button>

            {mode === 'daily' && !isArchive && (
              <div className="flex items-center justify-between pt-1 text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9]">
                <span>
                  Next Daily (IST):{' '}
                  <strong className="font-extrabold text-[#14121D] dark:text-[#FFF3C4] tabular-nums">
                    {istCountdown}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={onSwitchDailyDifficulty}
                  className="font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline py-1 whitespace-nowrap"
                >
                  Try {DIFFICULTY_META[DIFFICULTY_META[difficulty].nextDifficulty].label} Daily
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
