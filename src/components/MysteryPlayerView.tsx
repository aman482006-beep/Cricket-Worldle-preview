import {useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Eye,
  Flame,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type {Cricketer} from '../types/cricket';
import {
  getCareerStatusShortLabel,
  getPlayerAge,
  getPuzzleNumber,
} from '../engine/cricketEngine';
import {haptics} from '../engine/haptics';
import {COUNTRY_META, IPL_TEAM_NAMES} from '../engine/metadata';
import {buildMysteryClues, getDailyMysteryChallenge} from '../engine/mysteryEngine';
import type {MysteryDailySlot, MysteryStats} from '../engine/progressionStore';
import {soundEngine} from '../engine/sound';
import {PlayerAvatar} from './PlayerAvatar';
import {PlayerSearchInput} from './PlayerSearchInput';

interface MysteryPlayerViewProps {
  allPlayers: Cricketer[];
  playerMap: Map<string, Cricketer>;
  dateKey: string;
  istCountdown: string;
  mysteryDaily: MysteryDailySlot | null;
  mysteryStats: MysteryStats;
  onUpdateMysterySlot: (slot: MysteryDailySlot) => void;
  onCompleteMystery: (result: {
    won: boolean;
    targetId: string;
    attempts: number;
    cluesUsed: number;
    elapsedSeconds: number;
  }) => void;
  onQuickPointPop?: (points: number, title: string) => void;
  onCopyText: (text: string, toastMsg?: string) => Promise<boolean>;
  onBackToModes: () => void;
}

const MAX_MYSTERY_ATTEMPTS = 5;

export function MysteryPlayerView({
  allPlayers,
  playerMap,
  dateKey,
  istCountdown,
  mysteryDaily,
  mysteryStats,
  onUpdateMysterySlot,
  onCompleteMystery,
  onQuickPointPop,
  onCopyText,
  onBackToModes,
}: MysteryPlayerViewProps) {
  const [copied, setCopied] = useState(false);
  const startTimeRef = useRef<number>(Date.now());

  const challenge = useMemo(
    () => getDailyMysteryChallenge(allPlayers, dateKey),
    [allPlayers, dateKey],
  );

  const clues = useMemo(
    () => buildMysteryClues(challenge.target, challenge.theme),
    [challenge.target, challenge.theme],
  );

  const slot: MysteryDailySlot = useMemo(() => {
    if (
      mysteryDaily &&
      mysteryDaily.dateKey === dateKey &&
      mysteryDaily.targetId === challenge.target.id
    ) {
      return mysteryDaily;
    }
    return {
      dateKey,
      themeId: challenge.theme.id,
      targetId: challenge.target.id,
      guessIds: [],
      cluesRevealed: 1,
      status: 'playing',
    };
  }, [challenge.target.id, challenge.theme.id, dateKey, mysteryDaily]);

  // Search pool: all famous easy players + matched theme pool (guaranteed to include target)
  const searchPool = useMemo(() => {
    const map = new Map<string, Cricketer>();
    for (const p of allPlayers) {
      if (p.difficulty === 'starter' || p.easy) {
        map.set(p.id, p);
      }
    }
    for (const p of challenge.pool) {
      map.set(p.id, p);
    }
    map.set(challenge.target.id, challenge.target);
    return Array.from(map.values());
  }, [allPlayers, challenge.pool, challenge.target]);

  const excludedIds = useMemo(() => new Set(slot.guessIds), [slot.guessIds]);

  const guessedPlayers = useMemo(
    () =>
      slot.guessIds
        .map((id) => playerMap.get(id))
        .filter((p): p is Cricketer => Boolean(p)),
    [playerMap, slot.guessIds],
  );

  const puzzleNum = getPuzzleNumber(dateKey);
  const isFinished = slot.status === 'won' || slot.status === 'lost';
  const visibleCluesCount = isFinished ? clues.length : Math.min(clues.length, slot.cluesRevealed);

  function handleRevealNextClue() {
    if (isFinished || slot.cluesRevealed >= clues.length) return;
    haptics.clue();
    soundEngine.playSelect();
    onUpdateMysterySlot({
      ...slot,
      cluesRevealed: Math.min(clues.length, slot.cluesRevealed + 1),
    });
  }

  function handleSelectGuess(guessed: Cricketer) {
    if (isFinished || slot.guessIds.includes(guessed.id)) return;
    haptics.tap();
    soundEngine.playSelect();

    const nextGuessIds = [...slot.guessIds, guessed.id];
    const isWin = guessed.id === challenge.target.id;
    const isLoss = !isWin && nextGuessIds.length >= MAX_MYSTERY_ATTEMPTS;
    const nextStatus: MysteryDailySlot['status'] = isWin ? 'won' : isLoss ? 'lost' : 'playing';
    const nextCluesRevealed = isWin || isLoss
      ? clues.length
      : Math.min(clues.length, Math.max(slot.cluesRevealed + 1, nextGuessIds.length + 1));

    const updated: MysteryDailySlot = {
      ...slot,
      guessIds: nextGuessIds,
      cluesRevealed: nextCluesRevealed,
      status: nextStatus,
    };

    onUpdateMysterySlot(updated);
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

    if (isWin) {
      haptics.win();
      soundEngine.playWin();
      onCompleteMystery({
        won: true,
        targetId: challenge.target.id,
        attempts: nextGuessIds.length,
        cluesUsed: slot.cluesRevealed,
        elapsedSeconds,
      });
    } else if (isLoss) {
      haptics.loss();
      soundEngine.playLoss();
      onCompleteMystery({
        won: false,
        targetId: challenge.target.id,
        attempts: nextGuessIds.length,
        cluesUsed: slot.cluesRevealed,
        elapsedSeconds,
      });
    } else {
      onQuickPointPop?.(15, 'Mystery Clue Guess');
    }
  }

  async function handleShare() {
    const boxes = Array.from({length: MAX_MYSTERY_ATTEMPTS}, (_, idx) => {
      if (idx < slot.guessIds.length) {
        return slot.guessIds[idx] === challenge.target.id ? '🟩' : '🟥';
      }
      return '⬜';
    }).join('');
    const score =
      slot.status === 'won'
        ? `${slot.guessIds.length}/${MAX_MYSTERY_ATTEMPTS}`
        : `X/${MAX_MYSTERY_ATTEMPTS}`;
    const text = `🕵️ Cricket Wordle · Daily Mystery #${puzzleNum}\nTheme: ${challenge.theme.title}\nScore: ${score} · Clues: ${slot.cluesRevealed}/5\n${boxes}`;
    const ok = await onCopyText(text, 'Daily Mystery result copied!');
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <section aria-label="Daily Mystery Player" className="flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToModes}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#27203A] pop-btn text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Modes</span>
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C4B5FD] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>Daily Mystery #{puzzleNum}</span>
        </div>
      </div>

      {/* Themed Hero Banner */}
      <div className="hero-stadium-banner pop-card rounded-2xl p-5 sm:p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 border-[#14121D] font-extrabold ${challenge.theme.badgeColor}`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Today&apos;s Theme: {challenge.theme.title}</span>
          </span>
          <span className="text-[#FFF2B2] font-bold tabular-nums">
            Next Mystery (IST): {istCountdown}
          </span>
        </div>

        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] leading-tight">
          Who Is Today&apos;s Mystery Cricketer?
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-white/90 leading-relaxed">
          {challenge.theme.subtitle}. Crack the identity in {MAX_MYSTERY_ATTEMPTS} guesses using
          progressive themed clues!
        </p>

        {/* Attempt & Streak Strip */}
        <div className="mt-4 pt-3 border-t-2 border-white/20 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-white/80 font-semibold">Attempts:</span>
            {Array.from({length: MAX_MYSTERY_ATTEMPTS}, (_, idx) => {
              const id = slot.guessIds[idx];
              const isCorrect = id === challenge.target.id;
              const isWrong = Boolean(id) && !isCorrect;
              return (
                <span
                  key={idx}
                  className={`w-6 h-6 rounded-lg border-2 border-[#14121D] flex items-center justify-center text-[11px] font-extrabold ${
                    isCorrect
                      ? 'bg-[#3BE09A] text-[#14121D]'
                      : isWrong
                        ? 'bg-[#FF76B8] text-[#14121D]'
                        : 'bg-white/20 text-white'
                  }`}
                >
                  {isCorrect ? '✓' : isWrong ? '✕' : idx + 1}
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-3 font-bold text-[#FFE44D] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              <span>Streak: {mysteryStats.currentStreak}</span>
            </span>
            <span>Solved: {mysteryStats.won}</span>
          </div>
        </div>
      </div>

      {/* 5 Progressive Clue Cards */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
            Mystery Clues ({visibleCluesCount}/5 Unlocked)
          </h2>
          {!isFinished && slot.cluesRevealed < clues.length && (
            <button
              type="button"
              onClick={handleRevealNextClue}
              className="min-h-[34px] px-3 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] text-xs font-extrabold inline-flex items-center gap-1.5 pop-btn"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Reveal Clue #{slot.cluesRevealed + 1}</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {clues.map((clue) => {
            const unlocked = clue.level <= visibleCluesCount;
            return (
              <div
                key={clue.level}
                className={`p-3 rounded-xl border-2 transition-colors ${
                  unlocked
                    ? 'bg-[#FFF7CC] dark:bg-[#1F1930] border-[#14121D] dark:border-[#463A66]'
                    : 'bg-[#FAF6E8]/70 dark:bg-[#1B1528]/60 border-dashed border-[#14121D]/25 dark:border-[#463A66]/60'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <span
                    className={`w-6 h-6 rounded-full border-2 border-[#14121D] flex items-center justify-center shrink-0 ${
                      unlocked ? 'bg-[#3BE09A] text-[#14121D]' : 'bg-white/70 text-[#6A647E]'
                    }`}
                  >
                    {unlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  </span>
                  <span className="text-[#14121D] dark:text-[#FFE44D]">
                    Clue {clue.level} · {clue.label}
                  </span>
                </div>
                <p
                  className={`mt-1.5 text-xs sm:text-sm leading-relaxed pl-8 ${
                    unlocked
                      ? 'font-semibold text-[#14121D] dark:text-[#F8F4E6]'
                      : 'italic text-[#6A647E] dark:text-[#9D93B8]'
                  }`}
                >
                  {unlocked
                    ? clue.text
                    : 'Locked — unlocks on your next guess or via "Reveal Clue".'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Guess Input (while playing) */}
      {!isFinished && (
        <PlayerSearchInput
          cricketMode="ipl"
          players={searchPool}
          excludedIds={excludedIds}
          disabled={isFinished}
          guessNumber={Math.min(MAX_MYSTERY_ATTEMPTS, slot.guessIds.length + 1)}
          maxGuesses={MAX_MYSTERY_ATTEMPTS}
          showStarterHints={false}
          roundKey={`mystery-${dateKey}`}
          onSelectPlayer={handleSelectGuess}
        />
      )}

      {/* Previous Wrong Guesses */}
      {guessedPlayers.length > 0 && !isFinished && (
        <div className="bg-white dark:bg-[#27203A] pop-card-sm rounded-2xl p-3.5">
          <div className="text-xs font-extrabold text-[#4B465E] dark:text-[#C5BCD9] mb-2">
            Previous Guesses
          </div>
          <div className="flex flex-wrap gap-2">
            {guessedPlayers.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FFEBF5] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-bold text-[#14121D] dark:text-[#FF76B8]"
              >
                <span>✕</span>
                <span>{p.name}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Finished Reveal Card */}
      {isFinished && (
        <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden">
          <div
            className={`px-5 py-4 border-b-2 border-[#14121D] ${
              slot.status === 'won'
                ? 'bg-[#3BE09A] text-[#14121D]'
                : 'bg-[#2553E8] text-white'
            }`}
          >
            <div className="text-xs font-extrabold uppercase tracking-wide opacity-85">
              Daily Mystery #{puzzleNum} · {challenge.theme.title}
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold mt-0.5">
              {slot.status === 'won'
                ? `Cracked in ${slot.guessIds.length} of ${MAX_MYSTERY_ATTEMPTS}!`
                : 'Mystery Revealed'}
            </h2>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <div className="flex items-start gap-4">
              <PlayerAvatar player={challenge.target} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-none">
                  {challenge.target.name}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                  {COUNTRY_META[challenge.target.country].name} · {challenge.target.role} ·{' '}
                  {challenge.target.iplTeam === 'None'
                    ? 'No IPL team'
                    : IPL_TEAM_NAMES[challenge.target.iplTeam]}{' '}
                  · Age {getPlayerAge(challenge.target)} ·{' '}
                  {getCareerStatusShortLabel(challenge.target)}
                </p>
                <p className="mt-2.5 p-3 rounded-xl bg-[#FFF7CC] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66] text-xs sm:text-sm font-medium text-[#14121D] dark:text-[#F8F4E6] leading-relaxed">
                  {challenge.target.fact}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleShare()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Result Copied!' : 'Share Mystery Result'}</span>
              </button>
              <button
                type="button"
                onClick={onBackToModes}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                <span>Back to Modes</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
