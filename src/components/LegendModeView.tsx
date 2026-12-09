import {useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Flame,
  Play,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import type {Cricketer, GuessEvaluation} from '../types/cricket';
import {
  evaluateGuess,
  getCareerStatusShortLabel,
  getPlayerAge,
} from '../engine/cricketEngine';
import {calculateGuessTilePoints} from '../engine/fanPoints';
import {haptics} from '../engine/haptics';
import {COUNTRY_META, IPL_TEAM_NAMES} from '../engine/metadata';
import {getLegendPool, getRandomLegendTarget} from '../engine/mysteryEngine';
import type {LegendStats} from '../engine/progressionStore';
import {soundEngine} from '../engine/sound';
import {GuessBoard} from './GuessBoard';
import {PlayerAvatar} from './PlayerAvatar';
import {PlayerSearchInput} from './PlayerSearchInput';

interface LegendModeViewProps {
  allPlayers: Cricketer[];
  playerMap: Map<string, Cricketer>;
  legendStats: LegendStats;
  onCompleteLegendRound: (result: {
    won: boolean;
    targetId: string;
    attempts: number;
    elapsedSeconds: number;
  }) => void;
  onQuickPointPop?: (points: number, title: string) => void;
  onCopyText: (text: string, toastMsg?: string) => Promise<boolean>;
  onBackToModes: () => void;
}

const LEGEND_MAX_GUESSES = 5;

/**
 * Strict Legend Mode evaluator: disables close (yellow) hints for Age and Ex-IPL teams,
 * leaving only exact matches and ↑/↓ age direction for an authentic Hall-of-Fame challenge.
 */
function evaluateStrictLegendGuess(guess: Cricketer, target: Cricketer): GuessEvaluation {
  const base = evaluateGuess(guess, target);
  return {
    ...base,
    iplTeam: base.iplTeam === 'exact' ? 'exact' : 'miss',
    age: {
      ...base.age,
      state: base.age.state === 'exact' ? 'exact' : 'miss',
    },
  };
}

export function LegendModeView({
  allPlayers,
  playerMap,
  legendStats,
  onCompleteLegendRound,
  onQuickPointPop,
  onCopyText,
  onBackToModes,
}: LegendModeViewProps) {
  const legendPool = useMemo(() => getLegendPool(allPlayers), [allPlayers]);
  const recentIdsRef = useRef<string[]>([]);
  const roundStartRef = useRef<number>(Date.now());

  const [target, setTarget] = useState<Cricketer>(() => getRandomLegendTarget(legendPool, []));
  const [guessIds, setGuessIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [copied, setCopied] = useState(false);

  const evaluations = useMemo(
    () =>
      guessIds
        .map((id) => playerMap.get(id))
        .filter((p): p is Cricketer => Boolean(p))
        .map((p) => evaluateStrictLegendGuess(p, target)),
    [guessIds, playerMap, target],
  );

  const excludedIds = useMemo(() => new Set(guessIds), [guessIds]);
  const isFinished = status === 'won' || status === 'lost';

  function handleSelectPlayer(guessed: Cricketer) {
    if (status !== 'playing' || guessIds.includes(guessed.id)) return;
    haptics.tap();
    soundEngine.playSelect();

    const ev = evaluateStrictLegendGuess(guessed, target);
    const states = [ev.country, ev.iplTeam, ev.role, ev.battingHand, ev.age.state];
    haptics.reveal(states);
    soundEngine.playGuessReveal(states);

    const nextGuessIds = [...guessIds, guessed.id];
    setGuessIds(nextGuessIds);
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - roundStartRef.current) / 1000));

    if (ev.isWin) {
      setStatus('won');
      window.setTimeout(() => {
        haptics.win();
        soundEngine.playWin();
        onCompleteLegendRound({
          won: true,
          targetId: target.id,
          attempts: nextGuessIds.length,
          elapsedSeconds,
        });
      }, 700);
    } else if (nextGuessIds.length >= LEGEND_MAX_GUESSES) {
      setStatus('lost');
      window.setTimeout(() => {
        haptics.loss();
        soundEngine.playLoss();
        onCompleteLegendRound({
          won: false,
          targetId: target.id,
          attempts: nextGuessIds.length,
          elapsedSeconds,
        });
      }, 700);
    } else {
      onQuickPointPop?.(calculateGuessTilePoints(ev), 'Legend Guess');
    }
  }

  function handleNextLegend() {
    haptics.tap();
    soundEngine.playSelect();
    recentIdsRef.current = [...recentIdsRef.current, target.id].slice(-25);
    roundStartRef.current = Date.now();
    setTarget(getRandomLegendTarget(legendPool, recentIdsRef.current));
    setGuessIds([]);
    setStatus('playing');
    setCopied(false);
  }

  async function handleShare() {
    const grid = evaluations
      .map((ev) => {
        const arrow =
          ev.age.direction === 'older' ? '⬆️' : ev.age.direction === 'younger' ? '⬇️' : '';
        const cells = [ev.country, ev.iplTeam, ev.role, ev.battingHand, ev.age.state]
          .map((st) => (st === 'exact' ? '🟩' : '⬜'))
          .join('');
        return `${cells}${arrow}`;
      })
      .join('\n');
    const score =
      status === 'won' ? `${guessIds.length}/${LEGEND_MAX_GUESSES}` : `X/${LEGEND_MAX_GUESSES}`;
    const text = `👑 Cricket Wordle · Legend Mode ${score}\nStrict Rules (5 Tries · No Close Hints)\n\n${grid}`;
    const ok = await onCopyText(text, 'Legend scorecard copied!');
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <section aria-label="Legend Mode" className="flex flex-col gap-4">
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

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFB478] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold">
          <Crown className="w-4 h-4 shrink-0" />
          <span>Legend Mode</span>
        </div>
      </div>

      {/* Gold / Obsidian Hall of Fame Hero Banner */}
      <div
        className="pop-card rounded-2xl p-5 sm:p-6 text-white relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #1E1730 0%, #3A255E 58%, #5D3316 100%)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] font-extrabold">
            <Crown className="w-3.5 h-3.5" />
            <span>HALL OF FAME CHALLENGE</span>
          </span>
          <span className="text-[#FFE44D] font-bold tabular-nums">
            {legendPool.length} Retired Legends
          </span>
        </div>

        <h1 className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] leading-tight">
          Legend Mode · Strict Rules
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-white/90 max-w-xl leading-relaxed">
          Guess retired icons and all-time greats in only{' '}
          <strong className="text-[#FFE44D]">5 attempts</strong>. No lifelines, no quick-open hints,
          and strict exact-only matching (no yellow ±3 yr or ex-team hints).
        </p>

        {/* Strict Rules Strip + Stats */}
        <div className="mt-4 pt-3 border-t-2 border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="inline-flex items-center gap-1.5 text-[#FFB478] font-bold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>5 Tries · Strict Hints · Retired Legends Only</span>
          </div>
          <div className="flex items-center gap-3.5 font-extrabold text-[#FFE44D] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              <span>Streak: {legendStats.currentStreak}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              <span>Best: {legendStats.bestStreak}</span>
            </span>
            <span>Won: {legendStats.won}</span>
          </div>
        </div>
      </div>

      {/* Search Input */}
      {!isFinished && (
        <PlayerSearchInput
          cricketMode="international"
          players={legendPool}
          excludedIds={excludedIds}
          disabled={isFinished}
          guessNumber={Math.min(LEGEND_MAX_GUESSES, guessIds.length + 1)}
          maxGuesses={LEGEND_MAX_GUESSES}
          showStarterHints={false}
          roundKey={`legend-${target.id}`}
          onSelectPlayer={handleSelectPlayer}
        />
      )}

      {/* Finished Legend Reveal Card */}
      {isFinished && (
        <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden">
          <div
            className={`px-5 py-4 border-b-2 border-[#14121D] ${
              status === 'won' ? 'bg-[#FFE44D] text-[#14121D]' : 'bg-[#1E1730] text-white'
            }`}
          >
            <div className="text-xs font-extrabold uppercase tracking-wide opacity-80">
              Hall of Fame · Legend Mode
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold mt-0.5">
              {status === 'won'
                ? `Legend Solved in ${guessIds.length}/${LEGEND_MAX_GUESSES}!`
                : 'Out of Attempts'}
            </h2>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <div className="flex items-start gap-4">
              <PlayerAvatar player={target} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-none">
                  {target.name}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                  {COUNTRY_META[target.country].name} · {target.role} ·{' '}
                  {target.iplTeam === 'None' ? 'No IPL' : IPL_TEAM_NAMES[target.iplTeam]} · Age{' '}
                  {getPlayerAge(target)} · {getCareerStatusShortLabel(target)}
                </p>
                <p className="mt-2.5 p-3 rounded-xl bg-[#FFF7CC] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66] text-xs sm:text-sm font-medium text-[#14121D] dark:text-[#F8F4E6] leading-relaxed">
                  {target.fact}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleNextLegend}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Next Legend</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Scorecard Copied!' : 'Share Legend Card'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5-Attempt Strict Guess Board */}
      <GuessBoard
        evaluations={evaluations}
        maxGuesses={LEGEND_MAX_GUESSES}
        roundKey={`legend-${target.id}`}
      />
    </section>
  );
}
