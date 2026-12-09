import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Eye,
  Flame,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Zap,
} from 'lucide-react';
import type {CellMatchState, Cricketer, CricketModeId, GuessEvaluation} from '../types/cricket';
import {
  evaluateGuess,
  getCareerStatusShortLabel,
  getPlayerAge,
} from '../engine/cricketEngine';
import {haptics} from '../engine/haptics';
import {COUNTRY_META, IPL_TEAM_NAMES} from '../engine/metadata';
import {maskPlayerNameInFact} from '../engine/mysteryEngine';
import type {SpeedRoundStats} from '../engine/progressionStore';
import {soundEngine} from '../engine/sound';
import {CLUE_ICONS} from './GuessBoard';
import {PlayerAvatar} from './PlayerAvatar';
import {PlayerSearchInput} from './PlayerSearchInput';

interface SpeedRoundViewProps {
  modePools: Record<CricketModeId, Cricketer[]>;
  easyPool: Cricketer[];
  speedStats: SpeedRoundStats;
  onCompleteSpeedRound: (result: {solvedIds: string[]; bestStreak: number}) => void;
  onQuickPointPop?: (points: number, title: string) => void;
  onCopyText: (text: string, toastMsg?: string) => Promise<boolean>;
  onBackToModes: () => void;
}

type SpeedPoolId = 'famous' | 'ipl' | 'india' | 'international';
type SpeedPhase = 'lobby' | 'playing' | 'summary';

const ROUND_DURATION_MS = 60_000;
const CORRECT_BONUS_MS = 4_000;
const EXTRA_CLUE_PENALTY_MS = 3_000;
const SKIP_PENALTY_MS = 4_000;

const POOL_OPTIONS: Array<{id: SpeedPoolId; label: string; modeForSearch: CricketModeId}> = [
  {id: 'famous', label: 'Famous 400', modeForSearch: 'ipl'},
  {id: 'ipl', label: 'IPL', modeForSearch: 'ipl'},
  {id: 'india', label: 'India', modeForSearch: 'india'},
  {id: 'international', label: 'World XI', modeForSearch: 'international'},
];

function miniStateClass(state: CellMatchState): string {
  if (state === 'exact') return 'bg-[#3BE09A] text-[#14121D] border-[#14121D]';
  if (state === 'close') return 'bg-[#FFE44D] text-[#14121D] border-[#14121D]';
  return 'bg-[#FAF6E8] dark:bg-[#312948] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/25 dark:border-[#5D5082]';
}

export function SpeedRoundView({
  modePools,
  easyPool,
  speedStats,
  onCompleteSpeedRound,
  onQuickPointPop,
  onCopyText,
  onBackToModes,
}: SpeedRoundViewProps) {
  const [phase, setPhase] = useState<SpeedPhase>('lobby');
  const [poolId, setPoolId] = useState<SpeedPoolId>('famous');
  const [remainingMs, setRemainingMs] = useState(ROUND_DURATION_MS);
  const [currentTarget, setCurrentTarget] = useState<Cricketer | null>(null);
  const [showExtraClues, setShowExtraClues] = useState(false);
  const [wrongEvals, setWrongEvals] = useState<GuessEvaluation[]>([]);
  const [solvedPlayers, setSolvedPlayers] = useState<Cricketer[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);
  const [totalGuesses, setTotalGuesses] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [flashMessage, setFlashMessage] = useState<{text: string; tone: 'win' | 'skip'} | null>(
    null,
  );
  const [isNewBest, setIsNewBest] = useState(false);
  const [copied, setCopied] = useState(false);

  const usedIdsRef = useRef<Set<string>>(new Set());
  const solvedRef = useRef<Cricketer[]>([]);
  const bestStreakRef = useRef(0);
  const completedOnceRef = useRef(false);

  const activePool = useMemo(() => {
    if (poolId === 'famous') return easyPool;
    const raw = modePools[poolId];
    const famous = raw.filter((p) => p.difficulty === 'starter' || Boolean(p.easy));
    return famous.length >= 25 ? famous : raw;
  }, [easyPool, modePools, poolId]);

  const searchMode: CricketModeId =
    POOL_OPTIONS.find((o) => o.id === poolId)?.modeForSearch ?? 'ipl';

  const pickNextPlayer = useCallback(
    (pool: Cricketer[]): Cricketer => {
      const unused = pool.filter((p) => !usedIdsRef.current.has(p.id));
      const source = unused.length > 0 ? unused : pool;
      if (unused.length === 0) {
        usedIdsRef.current.clear();
      }
      const next = source[Math.floor(Math.random() * source.length)];
      usedIdsRef.current.add(next.id);
      return next;
    },
    [],
  );

  const triggerFlash = useCallback((text: string, tone: 'win' | 'skip') => {
    setFlashMessage({text, tone});
    window.setTimeout(() => {
      setFlashMessage((prev) => (prev?.text === text ? null : prev));
    }, 1500);
  }, []);

  const startRound = useCallback(() => {
    haptics.tap();
    soundEngine.playSelect();
    usedIdsRef.current.clear();
    solvedRef.current = [];
    bestStreakRef.current = 0;
    completedOnceRef.current = false;

    setRemainingMs(ROUND_DURATION_MS);
    setSolvedPlayers([]);
    setSkippedCount(0);
    setTotalGuesses(0);
    setCurrentStreak(0);
    setBestStreak(0);
    setWrongEvals([]);
    setShowExtraClues(false);
    setFlashMessage(null);
    setIsNewBest(false);
    setCurrentTarget(pickNextPlayer(activePool));
    setPhase('playing');
  }, [activePool, pickNextPlayer]);

  const finishRound = useCallback(() => {
    if (completedOnceRef.current) return;
    completedOnceRef.current = true;
    const finalSolvedIds = solvedRef.current.map((p) => p.id);
    setIsNewBest(finalSolvedIds.length > speedStats.bestScore && finalSolvedIds.length > 0);
    if (finalSolvedIds.length > 0) {
      haptics.win();
      soundEngine.playWin();
    } else {
      haptics.loss();
      soundEngine.playLoss();
    }
    onCompleteSpeedRound({
      solvedIds: finalSolvedIds,
      bestStreak: bestStreakRef.current,
    });
    setPhase('summary');
  }, [onCompleteSpeedRound, speedStats.bestScore]);

  // Smooth 100ms countdown loop with final-10s tactile ticks
  useEffect(() => {
    if (phase !== 'playing') return;
    let lastTickSec = -1;
    const interval = window.setInterval(() => {
      setRemainingMs((prev) => {
        const next = Math.max(0, prev - 100);
        const secCeil = Math.ceil(next / 1000);
        if (secCeil <= 10 && secCeil >= 1 && secCeil !== lastTickSec) {
          lastTickSec = secCeil;
          soundEngine.playTick(true);
          haptics.tick();
        }
        if (next === 0) {
          window.clearInterval(interval);
          window.setTimeout(finishRound, 20);
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [finishRound, phase]);

  function handleGuess(guessed: Cricketer) {
    if (phase !== 'playing' || !currentTarget) return;
    setTotalGuesses((g) => g + 1);

    const ev = evaluateGuess(guessed, currentTarget);
    if (ev.isWin) {
      haptics.win();
      soundEngine.playWin();
      const nextSolved = [...solvedRef.current, currentTarget];
      solvedRef.current = nextSolved;
      setSolvedPlayers(nextSolved);

      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      if (nextStreak > bestStreakRef.current) {
        bestStreakRef.current = nextStreak;
        setBestStreak(nextStreak);
      }

      setRemainingMs((prev) => Math.min(ROUND_DURATION_MS, prev + CORRECT_BONUS_MS));
      onQuickPointPop?.(75, 'Speed Solve');
      triggerFlash(`✓ ${currentTarget.name} (+4s · +75 pts)`, 'win');
      setWrongEvals([]);
      setShowExtraClues(false);
      setCurrentTarget(pickNextPlayer(activePool));
    } else {
      haptics.tap();
      soundEngine.playSelect();
      setWrongEvals((prev) => [ev, ...prev].slice(0, 3));
    }
  }

  function handleRevealExtraClues() {
    if (showExtraClues || phase !== 'playing') return;
    haptics.tap();
    soundEngine.playSelect();
    setShowExtraClues(true);
    setRemainingMs((prev) => Math.max(500, prev - EXTRA_CLUE_PENALTY_MS));
  }

  function handleSkip() {
    if (!currentTarget || phase !== 'playing') return;
    haptics.tap();
    soundEngine.playSelect();
    triggerFlash(`Skipped · It was ${currentTarget.name} (-4s)`, 'skip');
    setSkippedCount((s) => s + 1);
    setCurrentStreak(0);
    setWrongEvals([]);
    setShowExtraClues(false);
    setRemainingMs((prev) => Math.max(200, prev - SKIP_PENALTY_MS));
    setCurrentTarget(pickNextPlayer(activePool));
  }

  const excludedIds = useMemo(
    () => new Set(wrongEvals.map((e) => e.player.id)),
    [wrongEvals],
  );

  const secondsDisplay = (remainingMs / 1000).toFixed(1);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / ROUND_DURATION_MS) * 100));
  const isUrgent = remainingMs <= 10_000;
  const accuracy =
    totalGuesses > 0 ? Math.round((solvedPlayers.length / totalGuesses) * 100) : 0;

  async function handleShareSummary() {
    const poolLabel = POOL_OPTIONS.find((o) => o.id === poolId)?.label ?? 'Famous 400';
    const text = `⚡ Cricket Wordle · 60s Speed Round (${poolLabel})\n🏏 Solved: ${solvedPlayers.length} cricketers\n🔥 Best Combo: ${bestStreak} · 🎯 Accuracy: ${accuracy}%`;
    const ok = await onCopyText(text, 'Speed Round score copied!');
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <section aria-label="60-Second Speed Round" className="flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (phase === 'playing') {
              finishRound();
            } else {
              onBackToModes();
            }
          }}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#27203A] pop-btn text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{phase === 'playing' ? 'End Round' : 'Modes'}</span>
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold">
          <Zap className="w-4 h-4 fill-current shrink-0" />
          <span>60s Speed Round</span>
        </div>
      </div>

      {/* LOBBY PHASE */}
      {phase === 'lobby' && (
        <div className="flex flex-col gap-4">
          <div className="hero-stadium-banner pop-card rounded-2xl p-5 sm:p-6 text-white">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#FFE44D]">
              <Timer className="w-4 h-4" />
              <span>60-SECOND POWERPLAY BLITZ</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] leading-tight">
              Guess as Many Cricketers as You Can!
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-white/90 max-w-xl leading-relaxed">
              Every cricketer starts with 3 instant clues. Score{' '}
              <strong className="text-[#3BE09A]">+4s bonus time</strong> per solve, unlock extra
              clues (-3s), or skip (-4s). Every solved star joins your Cricketer Collection!
            </p>

            <div className="mt-4 pt-3.5 border-t-2 border-white/20 grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#FFE44D] tabular-nums">
                  {speedStats.bestScore}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Best Score</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#3BE09A] tabular-nums">
                  {speedStats.bestStreak}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Best Combo</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#7BD7FF] tabular-nums">
                  {speedStats.totalSolved}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Total Solved</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-white tabular-nums">
                  {speedStats.roundsPlayed}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Rounds</div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                Select Player Pool
              </div>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {POOL_OPTIONS.map((opt) => {
                  const active = poolId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPoolId(opt.id)}
                      className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold border-2 transition-colors ${
                        active
                          ? 'bg-[#2553E8] text-white border-[#14121D] shadow-[2px_2px_0_#14121D]'
                          : 'bg-[#FAF6E8] dark:bg-[#1B1528] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/20 dark:border-[#463A66]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={startRound}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-base flex items-center justify-center gap-2 pop-btn"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start 60-Second Blitz</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING PHASE */}
      {phase === 'playing' && currentTarget && (
        <div className="flex flex-col gap-3.5">
          {/* Live Timer + Score HUD */}
          <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`px-3 py-1.5 rounded-xl border-2 border-[#14121D] font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold tabular-nums inline-flex items-center gap-1.5 ${
                    isUrgent
                      ? 'bg-[#FF76B8] text-[#14121D] animate-pulse'
                      : 'bg-[#FFE44D] text-[#14121D]'
                  }`}
                >
                  <Timer className="w-5 h-5 shrink-0" />
                  <span>{secondsDisplay}s</span>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                    Solved
                  </div>
                  <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-[#3BE09A] leading-none tabular-nums">
                    {solvedPlayers.length}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {currentStreak >= 2 && (
                  <span className="px-2.5 py-1 rounded-full bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" />
                    <span>{currentStreak}x</span>
                  </span>
                )}
                <button
                  type="button"
                  disabled={showExtraClues}
                  onClick={handleRevealExtraClues}
                  className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-[#E5F6FF] hover:bg-[#CDEEFF] disabled:opacity-45 text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold inline-flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Clues (-3s)</span>
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-[#FFEBF5] hover:bg-[#FFD6EA] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold inline-flex items-center gap-1"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip (-4s)</span>
                </button>
              </div>
            </div>

            {/* Smooth Timer Progress Bar */}
            <div className="mt-3 h-3 w-full rounded-full bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] overflow-hidden">
              <div
                style={{width: `${progressPct}%`}}
                className={`h-full transition-all duration-100 ${
                  isUrgent ? 'bg-[#FF76B8]' : 'bg-[#3BE09A]'
                }`}
              />
            </div>
          </div>

          {/* Instant Win / Skip Flash Banner */}
          {flashMessage && (
            <div
              className={`px-4 py-2 rounded-xl border-2 border-[#14121D] text-xs sm:text-sm font-extrabold text-[#14121D] text-center ${
                flashMessage.tone === 'win' ? 'bg-[#3BE09A]' : 'bg-[#FFE44D]'
              }`}
            >
              {flashMessage.text}
            </div>
          )}

          {/* Mystery Cricketer Clue Cards */}
          <div className="hero-stadium-banner pop-card rounded-2xl p-4 sm:p-5 text-white">
            <div className="text-[11px] font-extrabold text-[#FFE44D] uppercase tracking-wide mb-2.5">
              Who Is This Cricketer?
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 sm:p-3 rounded-xl bg-[#FFF7CC] text-[#14121D] border-2 border-[#14121D] flex flex-col items-center text-center">
                <img
                  src={CLUE_ICONS.Country}
                  alt=""
                  className="w-6 h-6 object-contain mix-blend-multiply"
                />
                <span className="text-[10px] font-bold text-[#4B465E] mt-1">Country</span>
                <span className="text-xs sm:text-sm font-extrabold leading-tight mt-0.5">
                  {COUNTRY_META[currentTarget.country].name}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-[#E6FAF0] text-[#14121D] border-2 border-[#14121D] flex flex-col items-center text-center">
                <img
                  src={CLUE_ICONS.IPL}
                  alt=""
                  className="w-6 h-6 object-contain mix-blend-multiply"
                />
                <span className="text-[10px] font-bold text-[#4B465E] mt-1">IPL Team</span>
                <span className="text-xs sm:text-sm font-extrabold leading-tight mt-0.5">
                  {currentTarget.iplTeam === 'None' ? 'No IPL' : currentTarget.iplTeam}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-[#E5F6FF] text-[#14121D] border-2 border-[#14121D] flex flex-col items-center text-center">
                <img
                  src={CLUE_ICONS.Role}
                  alt=""
                  className="w-6 h-6 object-contain mix-blend-multiply"
                />
                <span className="text-[10px] font-bold text-[#4B465E] mt-1">Role</span>
                <span className="text-xs sm:text-sm font-extrabold leading-tight mt-0.5">
                  {currentTarget.role}
                </span>
              </div>
            </div>

            {showExtraClues && (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-bold">
                  <span className="text-[#FFE44D]">Bat &amp; Age: </span>
                  {currentTarget.battingHand}-hand · {getPlayerAge(currentTarget)} yrs ·{' '}
                  {getCareerStatusShortLabel(currentTarget)}
                </div>
                <div className="sm:col-span-2 px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold leading-snug">
                  <span className="text-[#3BE09A] font-bold">Spotlight: </span>
                  {maskPlayerNameInFact(currentTarget)}
                </div>
              </div>
            )}
          </div>

          {/* Search Input */}
          <PlayerSearchInput
            cricketMode={searchMode}
            players={activePool}
            excludedIds={excludedIds}
            disabled={phase !== 'playing'}
            guessNumber={wrongEvals.length + 1}
            maxGuesses={99}
            showStarterHints={false}
            roundKey={`speed-${currentTarget.id}`}
            onSelectPlayer={handleGuess}
          />

          {/* Compact Instant Attribute Feedback for Wrong Guesses */}
          {wrongEvals.length > 0 && (
            <div className="bg-white dark:bg-[#27203A] pop-card-sm rounded-2xl p-3 flex flex-col gap-2">
              <div className="text-[11px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9] uppercase tracking-wide">
                Recent Guesses (Quick Hints)
              </div>
              {wrongEvals.map((ev) => (
                <div
                  key={ev.player.id}
                  className="flex items-center justify-between gap-2 flex-wrap text-xs"
                >
                  <span className="font-extrabold text-[#14121D] dark:text-white truncate max-w-[140px]">
                    {ev.player.name}
                  </span>
                  <div className="grid grid-cols-5 gap-1">
                    <span
                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${miniStateClass(ev.country)}`}
                    >
                      {ev.player.country}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${miniStateClass(ev.iplTeam)}`}
                    >
                      {ev.player.iplTeam}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${miniStateClass(ev.role)}`}
                    >
                      {ev.player.role === 'Wicketkeeper'
                        ? 'WK'
                        : ev.player.role === 'All-Rounder'
                          ? 'AR'
                          : ev.player.role.slice(0, 3)}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${miniStateClass(ev.battingHand)}`}
                    >
                      {ev.player.battingHand[0]}HB
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold inline-flex items-center gap-0.5 ${miniStateClass(ev.age.state)}`}
                    >
                      {ev.age.value}
                      {ev.age.direction === 'older' && <ArrowUp className="w-2.5 h-2.5" />}
                      {ev.age.direction === 'younger' && <ArrowDown className="w-2.5 h-2.5" />}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TIME'S UP SUMMARY PHASE */}
      {phase === 'summary' && (
        <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 bg-[#FFE44D] text-[#14121D] border-b-2 border-[#14121D] flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide opacity-80">
                Time&apos;s Up · 60s Blitz Complete
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold leading-tight">
                {solvedPlayers.length}{' '}
                {solvedPlayers.length === 1 ? 'Cricketer' : 'Cricketers'} Solved!
              </h2>
            </div>
            {isNewBest && (
              <span className="px-3 py-1 rounded-full bg-[#3BE09A] border-2 border-[#14121D] text-xs font-extrabold shrink-0">
                New Best!
              </span>
            )}
          </div>

          <div className="p-5 flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-[#E6FAF0] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
                <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-[#3BE09A] tabular-nums">
                  {bestStreak}
                </div>
                <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                  Best Combo
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#E5F6FF] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
                <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#2553E8] dark:text-[#7BD7FF] tabular-nums">
                  {accuracy}%
                </div>
                <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                  Accuracy
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FFEBF5] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
                <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-[#FF76B8] tabular-nums">
                  {skippedCount}
                </div>
                <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                  Skipped
                </div>
              </div>
            </div>

            {solvedPlayers.length > 0 ? (
              <div>
                <div className="text-xs font-extrabold text-[#14121D] dark:text-[#FFF3C4] mb-2">
                  Solved Cricketers (Added to Your Collection Binder)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {solvedPlayers.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-[#FAF6E8] dark:bg-[#1F1930] border-2 border-[#14121D]/20 dark:border-[#463A66] flex items-center gap-2.5"
                    >
                      <PlayerAvatar player={p} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#14121D] dark:text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9] truncate">
                          {COUNTRY_META[p.country].name} ·{' '}
                          {p.iplTeam === 'None' ? p.role : IPL_TEAM_NAMES[p.iplTeam]}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#FAF6E8] dark:bg-[#1F1930] border-2 border-[#14121D]/20 text-center text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                Tough over! Tip: Start with the Famous 400 pool and use Country + IPL Team to rapid-fire solve.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={startRound}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShareSummary()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Score Copied!' : 'Share Speed Score'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
