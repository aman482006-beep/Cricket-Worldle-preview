import {Check, Lightbulb, Share2} from 'lucide-react';
import {useState} from 'react';
import type {
  Cricketer,
  CricketModeId,
  Difficulty,
  GameMode,
  GuessEvaluation,
} from '../types/cricket';
import {computeDeductionSummary, getPuzzleNumber} from '../engine/cricketEngine';
import {COUNTRY_META, CRICKET_MODES, DIFFICULTY_META} from '../engine/metadata';
import {PlayerAvatar} from './PlayerAvatar';

interface MysteryPlayerCardProps {
  cricketMode: CricketModeId;
  mode: GameMode;
  difficulty: Difficulty;
  dateKey: string;
  isArchive: boolean;
  evaluations: GuessEvaluation[];
  maxGuesses: number;
  status: 'playing' | 'needs_bonus_decision' | 'won' | 'lost';
  targetPlayer: Cricketer;
  bonusClue: string | null;
  lifelineClue?: string | null;
  canUseLifeline?: boolean;
  onUseLifeline?: () => void;
  onQuickShare?: () => Promise<boolean>;
  streakCount: number;
}

export function MysteryPlayerCard({
  cricketMode,
  mode,
  difficulty,
  dateKey,
  isArchive,
  evaluations,
  maxGuesses,
  status,
  targetPlayer,
  bonusClue,
  lifelineClue = null,
  canUseLifeline = false,
  onUseLifeline,
  onQuickShare,
  streakCount,
}: MysteryPlayerCardProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const modeMeta = CRICKET_MODES[cricketMode];

  async function handleQuickShareClick() {
    if (!onQuickShare) return;
    const ok = await onQuickShare();
    if (ok) {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    }
  }
  const summary = computeDeductionSummary(evaluations);
  const isRevealed = status === 'won' || status === 'lost';
  const ballsLeft = Math.max(0, maxGuesses - evaluations.length);

  const knownItems: string[] = [];
  if (summary.confirmedCountry) {
    knownItems.push(COUNTRY_META[summary.confirmedCountry].name);
  }
  if (summary.confirmedIplTeam) {
    knownItems.push(
      summary.confirmedIplTeam === 'None' ? 'No IPL team' : summary.confirmedIplTeam,
    );
  } else if (summary.sharedIplHint.length > 0) {
    knownItems.push(`Ex-${summary.sharedIplHint[0]}`);
  }
  if (summary.confirmedRole) {
    knownItems.push(summary.confirmedRole);
  }
  if (summary.confirmedHand) {
    knownItems.push(`${summary.confirmedHand}-hand`);
  }
  if (summary.exactAge !== null) {
    knownItems.push(`Age ${summary.exactAge}`);
  } else if (summary.minAge !== null && summary.maxAge !== null) {
    knownItems.push(`Age ${summary.minAge}–${summary.maxAge}`);
  } else if (summary.minAge !== null) {
    knownItems.push(`Age > ${summary.minAge - 1}`);
  } else if (summary.maxAge !== null) {
    knownItems.push(`Age < ${summary.maxAge + 1}`);
  }

  const diffLabel = DIFFICULTY_META[difficulty].label;
  const matchLabel =
    mode === 'daily'
      ? `${modeMeta.title} · ${isArchive ? 'Archive' : 'Daily'} #${getPuzzleNumber(dateKey)} · ${diffLabel}`
      : `${modeMeta.title} · Endless · ${diffLabel}`;

  return (
    <section
      aria-label="Current match banner"
      className="rounded-2xl overflow-hidden pop-card"
    >
      {/* Bold Pop-Ink Hero Banner tinted to active Cricket Mode */}
      <div
        style={{background: modeMeta.bannerGradient}}
        className="relative overflow-hidden text-white min-h-[164px] sm:min-h-[196px] md:min-h-[214px] px-4 py-4 sm:px-6 sm:py-5 md:px-7 md:py-6 flex flex-col justify-between"
      >
        {/* Custom comic-ink cricketer, stadium stands & twin floodlights artwork */}
        <img
          src="./assets/hero-cricketer.png"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute right-0 bottom-0 h-[68%] sm:h-[82%] md:h-[86%] w-auto max-w-[64%] sm:max-w-[54%] object-contain object-right-bottom opacity-40 sm:opacity-100"
        />

        {/* Mobile-only soft left scrim so text remains effortless to read over background art */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/35 via-black/15 to-transparent sm:hidden"
        />

        {/* Foreground Top Meta + Pill Quick-Share Row */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-bold text-white pt-0.5">
            <span className="inline-flex items-center gap-2">
              <span
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-[#14121D] shadow-[1.5px_1.5px_0_#14121D] inline-flex items-center justify-center shrink-0 ${modeMeta.badgeBg}`}
              >
                <img
                  src={modeMeta.iconSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain mix-blend-multiply select-none pointer-events-none"
                />
              </span>
              <span>{matchLabel}</span>
            </span>
            {streakCount > 0 && (
              <span className="text-[#FFE44D] font-bold tabular-nums">· {streakCount} streak</span>
            )}
          </div>

          {onQuickShare && (
            <button
              type="button"
              onClick={() => void handleQuickShareClick()}
              aria-label={copiedSummary ? 'Match summary copied' : 'Copy match summary as text'}
              title="Copy match summary"
              className={`min-h-[34px] sm:min-h-[38px] px-3.5 sm:px-4 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 pop-btn whitespace-nowrap shrink-0 ${
                copiedSummary
                  ? 'bg-[#3BE09A] text-[#14121D]'
                  : 'bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D]'
              }`}
            >
              {copiedSummary ? (
                <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.6] shrink-0" />
              ) : (
                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              )}
              <span>{copiedSummary ? 'Copied' : 'Share'}</span>
            </button>
          )}
        </div>

        {/* Foreground Main Headline & Description (kept cleanly left of stadium artwork) */}
        <div className="relative z-10 max-w-[88%] sm:max-w-[54%] md:max-w-[56%] pt-2 sm:pt-3">
          <div className="flex items-center gap-3">
            {isRevealed && (
              <PlayerAvatar player={targetPlayer} size="md" className="border-2 border-[#14121D]" />
            )}
            <div className="min-w-0">
              <h1
                className={`text-2xl sm:text-[34px] md:text-[40px] font-extrabold tracking-tight leading-[1.08] text-[#FFFDF2] ${
                  isRevealed ? '' : 'italic'
                }`}
              >
                {isRevealed ? (
                  targetPlayer.name
                ) : (
                  <>
                    Guess the{' '}
                    <span className="relative inline-block pr-1">
                      Cricketer
                      <svg
                        viewBox="0 0 210 16"
                        className="pointer-events-none select-none absolute left-0 -bottom-1.5 sm:-bottom-2 w-full h-2.5 sm:h-3"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M4 11 Q 105 2, 206 8"
                          fill="none"
                          stroke="#FFE44D"
                          strokeWidth="6.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </>
                )}
              </h1>
              <p className="mt-2.5 sm:mt-3 text-xs sm:text-sm md:text-[15px] font-semibold text-white/95 leading-snug">
                {status === 'won'
                  ? `Solved in ${evaluations.length} of ${maxGuesses} attempts · ${COUNTRY_META[targetPlayer.country].name}`
                  : status === 'lost'
                    ? `${COUNTRY_META[targetPlayer.country].name} · ${targetPlayer.role} · ${targetPlayer.battingHand}-hand`
                    : modeMeta.description}
              </p>
            </div>
          </div>

          {evaluations.length > 0 && !isRevealed && (
            <div
              className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#FFF2B2]"
              aria-label={`${ballsLeft} of ${maxGuesses} attempts remaining`}
            >
              <div className="flex items-center gap-1.5">
                {Array.from({length: maxGuesses}).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 rounded-full border border-[#14121D] ${
                      idx < evaluations.length ? 'bg-[#FFE44D]' : 'bg-white/30'
                    }`}
                  />
                ))}
              </div>
              <span className="tabular-nums">{ballsLeft} left</span>
            </div>
          )}
        </div>
      </div>

      {/* Confirmed Clues & Optional 1-Use Career Lifeline Footer Strip */}
      {!isRevealed && (knownItems.length > 0 || bonusClue || lifelineClue || canUseLifeline) && (
        <div className="px-4 py-3 sm:px-6 bg-white dark:bg-[#27203A] border-t-2 border-[#14121D] dark:border-[#463A66] flex flex-col gap-2 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {knownItems.length > 0 ? (
              <div className="flex items-baseline gap-2 text-[#14121D] dark:text-[#F8F4E6] min-w-0 flex-1">
                <span className="text-[#4B465E] dark:text-[#C5BCD9] font-bold shrink-0">
                  Known clues:
                </span>
                <span className="font-semibold leading-snug">{knownItems.join(' · ')}</span>
              </div>
            ) : (
              <span className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9]">
                Stuck? Reveal Active/Retired &amp; career clue
              </span>
            )}

            {canUseLifeline && !lifelineClue && onUseLifeline && (
              <button
                type="button"
                onClick={onUseLifeline}
                title="Reveal whether this cricketer is Active or Retired plus a career hint"
                className="min-h-[34px] px-3 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] text-xs font-bold inline-flex items-center gap-1.5 pop-btn whitespace-nowrap shrink-0"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Career clue (1 left)</span>
              </button>
            )}
          </div>

          {lifelineClue && (
            <div className="flex items-baseline gap-2 text-[#9A5B00] dark:text-[#FFE44D]">
              <span className="font-bold shrink-0 inline-flex items-center gap-1">
                <Lightbulb className="w-3.5 h-3.5 inline shrink-0" />
                <span>Career clue:</span>
              </span>
              <span className="font-semibold text-[#14121D] dark:text-white leading-snug">
                {lifelineClue}
              </span>
            </div>
          )}

          {bonusClue && (
            <div className="flex items-baseline gap-2 text-[#2553E8] dark:text-[#7BD7FF]">
              <span className="font-bold shrink-0">Bonus clue:</span>
              <span className="font-semibold text-[#14121D] dark:text-white leading-snug">
                {bonusClue}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
