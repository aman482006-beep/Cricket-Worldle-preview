import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  Play,
  Search,
  Share2,
  Shuffle,
  Swords,
  Trophy,
  UserCheck,
} from 'lucide-react';
import type {Cricketer, CricketModeId} from '../types/cricket';
import {
  BASE_MAX_GUESSES,
  evaluateGuess,
  getCareerStatusShortLabel,
  getPlayerAge,
  searchCricketers,
} from '../engine/cricketEngine';
import {
  buildH2HShareUrl,
  decodeH2HChallenge,
  encodeH2HChallenge,
  type H2HChallengePayload,
} from '../engine/h2hCodec';
import {calculateGuessTilePoints} from '../engine/fanPoints';
import {haptics} from '../engine/haptics';
import {COUNTRY_META, CRICKET_MODES, CRICKET_MODE_ORDER, IPL_TEAM_NAMES} from '../engine/metadata';
import type {H2HStats} from '../engine/progressionStore';
import {soundEngine} from '../engine/sound';
import {GuessBoard} from './GuessBoard';
import {PlayerAvatar} from './PlayerAvatar';
import {PlayerSearchInput} from './PlayerSearchInput';

interface HeadToHeadViewProps {
  allPlayers: Cricketer[];
  playerMap: Map<string, Cricketer>;
  modePools: Record<CricketModeId, Cricketer[]>;
  h2hStats: H2HStats;
  initialChallenge: H2HChallengePayload | null;
  isYouTubePlayables: boolean;
  onClearInitialChallenge: () => void;
  onRecordH2HCreated: () => void;
  onRecordH2HResult: (result: {
    targetId: string;
    won: boolean;
    tied: boolean;
    attempts: number;
  }) => void;
  onQuickPointPop?: (points: number, title: string) => void;
  onCopyText: (text: string, toastMsg?: string) => Promise<boolean>;
  onBackToModes: () => void;
}

type H2HPhase = 'lobby' | 'playing' | 'created_ready' | 'verdict';

export function HeadToHeadView({
  allPlayers,
  playerMap,
  modePools,
  h2hStats,
  initialChallenge,
  isYouTubePlayables,
  onClearInitialChallenge,
  onRecordH2HCreated,
  onRecordH2HResult,
  onQuickPointPop,
  onCopyText,
  onBackToModes,
}: HeadToHeadViewProps) {
  const [phase, setPhase] = useState<H2HPhase>('lobby');
  const [challengerName, setChallengerName] = useState('');
  const [selectedMode, setSelectedMode] = useState<CricketModeId>('ipl');
  const [pickType, setPickType] = useState<'random' | 'custom'>('random');
  const [customQuery, setCustomQuery] = useState('');
  const [customTarget, setCustomTarget] = useState<Cricketer | null>(null);

  // Join challenge input
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  // Active duel state
  const [activeChallenge, setActiveChallenge] = useState<H2HChallengePayload | null>(null);
  const [isSettingOwnTarget, setIsSettingOwnTarget] = useState(false);
  const [guessIds, setGuessIds] = useState<string[]>([]);
  const [duelStatus, setDuelStatus] = useState<'playing' | 'won' | 'lost'>('playing');

  // Generated share data (when creating a challenge)
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [generatedUrl, setGeneratedUrl] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'url' | 'code' | 'result' | null>(null);

  // Auto-launch if opened from a ?h2h=... invite link
  useEffect(() => {
    if (!initialChallenge) return;
    const target = playerMap.get(initialChallenge.p);
    if (target) {
      setActiveChallenge(initialChallenge);
      setIsSettingOwnTarget(false);
      setGuessIds([]);
      setDuelStatus('playing');
      setPhase('playing');
    }
    onClearInitialChallenge();
  }, [initialChallenge, onClearInitialChallenge, playerMap]);

  const currentModePool = modePools[selectedMode];

  const customMatches = useMemo(() => {
    if (pickType !== 'custom' || !customQuery.trim()) return [];
    return searchCricketers(currentModePool, customQuery, new Set(), 6);
  }, [currentModePool, customQuery, pickType]);

  const activeTarget = useMemo(() => {
    if (!activeChallenge) return null;
    return playerMap.get(activeChallenge.p) ?? null;
  }, [activeChallenge, playerMap]);

  const activePool = useMemo(() => {
    if (!activeChallenge) return allPlayers;
    return modePools[activeChallenge.m] ?? allPlayers;
  }, [activeChallenge, allPlayers, modePools]);

  const evaluations = useMemo(() => {
    if (!activeTarget) return [];
    return guessIds
      .map((id) => playerMap.get(id))
      .filter((p): p is Cricketer => Boolean(p))
      .map((p) => evaluateGuess(p, activeTarget));
  }, [activeTarget, guessIds, playerMap]);

  const excludedIds = useMemo(() => new Set(guessIds), [guessIds]);

  function pickTargetForCreation(): Cricketer {
    if (pickType === 'custom' && customTarget) {
      return customTarget;
    }
    const famousPool = currentModePool.filter((p) => p.difficulty === 'starter' || Boolean(p.easy));
    const source = famousPool.length > 0 ? famousPool : currentModePool;
    return source[Math.floor(Math.random() * source.length)];
  }

  function handleCreateInstant() {
    haptics.tap();
    soundEngine.playSelect();
    const target = pickTargetForCreation();
    const payload: H2HChallengePayload = {
      p: target.id,
      m: selectedMode,
      n: challengerName.trim() || 'A Friend',
    };
    const code = encodeH2HChallenge(payload);
    setActiveChallenge(payload);
    setGeneratedCode(code);
    setGeneratedUrl(buildH2HShareUrl(code));
    onRecordH2HCreated();
    setPhase('created_ready');
  }

  function handlePlayFirstToSetScore() {
    haptics.tap();
    soundEngine.playSelect();
    const target = pickTargetForCreation();
    const payload: H2HChallengePayload = {
      p: target.id,
      m: selectedMode,
      n: challengerName.trim() || 'You',
    };
    setActiveChallenge(payload);
    setIsSettingOwnTarget(true);
    setGuessIds([]);
    setDuelStatus('playing');
    setPhase('playing');
  }

  function handleJoinChallenge() {
    setJoinError(null);
    const decoded = decodeH2HChallenge(joinInput);
    if (!decoded) {
      setJoinError('Invalid challenge link or code. Paste a CW-... code or invite URL.');
      return;
    }
    const target = playerMap.get(decoded.p);
    if (!target) {
      setJoinError('This challenge references an unknown cricketer.');
      return;
    }
    haptics.tap();
    soundEngine.playSelect();
    setActiveChallenge(decoded);
    setIsSettingOwnTarget(false);
    setGuessIds([]);
    setDuelStatus('playing');
    setJoinInput('');
    setPhase('playing');
  }

  function handleGuessPlayer(guessed: Cricketer) {
    if (!activeTarget || !activeChallenge || duelStatus !== 'playing') return;
    if (guessIds.includes(guessed.id)) return;

    haptics.tap();
    soundEngine.playSelect();
    const ev = evaluateGuess(guessed, activeTarget);
    const states = [ev.country, ev.iplTeam, ev.role, ev.battingHand, ev.age.state];
    haptics.reveal(states);
    soundEngine.playGuessReveal(states);

    const nextGuessIds = [...guessIds, guessed.id];
    setGuessIds(nextGuessIds);

    const won = ev.isWin;
    const lost = !won && nextGuessIds.length >= BASE_MAX_GUESSES;

    if (!won && !lost) {
      onQuickPointPop?.(calculateGuessTilePoints(ev), 'Duel Guess');
    }

    if (won || lost) {
      const nextStatus = won ? 'won' : 'lost';
      setDuelStatus(nextStatus);

      window.setTimeout(() => {
        if (won) {
          haptics.win();
          soundEngine.playWin();
        } else {
          haptics.loss();
          soundEngine.playLoss();
        }

        if (isSettingOwnTarget) {
          const payloadWithScore: H2HChallengePayload = {
            p: activeChallenge.p,
            m: activeChallenge.m,
            n: challengerName.trim() || 'A Friend',
            s: nextGuessIds.length,
            w: won,
          };
          const code = encodeH2HChallenge(payloadWithScore);
          setActiveChallenge(payloadWithScore);
          setGeneratedCode(code);
          setGeneratedUrl(buildH2HShareUrl(code));
          onRecordH2HCreated();
          if (won) {
            onRecordH2HResult({
              targetId: activeTarget.id,
              won: true,
              tied: false,
              attempts: nextGuessIds.length,
            });
          }
          setPhase('created_ready');
        } else {
          // Compare against challenger's benchmark if provided
          let beatFriend = won;
          let tiedFriend = false;
          if (typeof activeChallenge.w === 'boolean') {
            if (won && !activeChallenge.w) {
              beatFriend = true;
            } else if (!won && activeChallenge.w) {
              beatFriend = false;
            } else if (!won && !activeChallenge.w) {
              beatFriend = false;
              tiedFriend = true;
            } else if (won && activeChallenge.w && typeof activeChallenge.s === 'number') {
              if (nextGuessIds.length < activeChallenge.s) {
                beatFriend = true;
              } else if (nextGuessIds.length === activeChallenge.s) {
                beatFriend = false;
                tiedFriend = true;
              } else {
                beatFriend = false;
              }
            }
          }
          onRecordH2HResult({
            targetId: activeTarget.id,
            won: beatFriend,
            tied: tiedFriend,
            attempts: nextGuessIds.length,
          });
          setPhase('verdict');
        }
      }, 750);
    }
  }

  async function handleCopyWithFeedback(
    text: string,
    field: 'url' | 'code' | 'result',
    toastMsg: string,
  ) {
    haptics.tap();
    const ok = await onCopyText(text, toastMsg);
    if (ok) {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    }
  }

  function handleSendRematch() {
    if (!activeChallenge) return;
    setSelectedMode(activeChallenge.m);
    setPickType('random');
    setCustomTarget(null);
    const pool = modePools[activeChallenge.m];
    const famousPool = pool.filter((p) => p.difficulty === 'starter' || Boolean(p.easy));
    const source = famousPool.length > 0 ? famousPool : pool;
    const candidates = source.filter((p) => p.id !== activeChallenge.p);
    const nextTarget = (candidates.length > 0 ? candidates : source)[
      Math.floor(Math.random() * (candidates.length > 0 ? candidates.length : source.length))
    ];
    const payload: H2HChallengePayload = {
      p: nextTarget.id,
      m: activeChallenge.m,
      n: challengerName.trim() || 'Your Rival',
    };
    setActiveChallenge(payload);
    setIsSettingOwnTarget(true);
    setGuessIds([]);
    setDuelStatus('playing');
    setPhase('playing');
  }

  // Compute verdict banner info
  const verdictInfo = useMemo(() => {
    if (!activeChallenge || phase !== 'verdict') return null;
    const myWon = duelStatus === 'won';
    const myScore = myWon ? `${guessIds.length}/6` : 'X/6';
    const hasFriendScore = typeof activeChallenge.w === 'boolean';
    const friendScore = hasFriendScore
      ? activeChallenge.w
        ? `${activeChallenge.s ?? '?'}/6`
        : 'X/6'
      : null;

    if (!hasFriendScore) {
      return {
        headline: myWon ? `Solved in ${guessIds.length}/6!` : 'Out of Attempts',
        badgeBg: myWon ? 'bg-[#3BE09A] text-[#14121D]' : 'bg-[#2553E8] text-white',
        myScore,
        friendScore: null,
      };
    }

    if (myWon && !activeChallenge.w) {
      return {
        headline: `You Beat ${activeChallenge.n}!`,
        badgeBg: 'bg-[#3BE09A] text-[#14121D]',
        myScore,
        friendScore,
      };
    }
    if (!myWon && activeChallenge.w) {
      return {
        headline: `${activeChallenge.n} Takes the Win`,
        badgeBg: 'bg-[#FF76B8] text-[#14121D]',
        myScore,
        friendScore,
      };
    }
    if (!myWon && !activeChallenge.w) {
      return {
        headline: `Stumped! Draw vs ${activeChallenge.n}`,
        badgeBg: 'bg-[#FFE44D] text-[#14121D]',
        myScore,
        friendScore,
      };
    }
    if (typeof activeChallenge.s === 'number') {
      if (guessIds.length < activeChallenge.s) {
        return {
          headline: `You Beat ${activeChallenge.n}!`,
          badgeBg: 'bg-[#3BE09A] text-[#14121D]',
          myScore,
          friendScore,
        };
      }
      if (guessIds.length === activeChallenge.s) {
        return {
          headline: `Super Over Tie with ${activeChallenge.n}!`,
          badgeBg: 'bg-[#FFE44D] text-[#14121D]',
          myScore,
          friendScore,
        };
      }
    }
    return {
      headline: `${activeChallenge.n} Edges Ahead`,
      badgeBg: 'bg-[#FF76B8] text-[#14121D]',
      myScore,
      friendScore,
    };
  }, [activeChallenge, duelStatus, guessIds.length, phase]);

  return (
    <section aria-label="Head-to-Head Mode" className="flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (phase === 'lobby') {
              onBackToModes();
            } else {
              setPhase('lobby');
              setActiveChallenge(null);
            }
          }}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#27203A] pop-btn text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{phase === 'lobby' ? 'Modes' : 'H2H Lobby'}</span>
        </button>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFEBF5] dark:bg-[#27203A] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-extrabold text-[#14121D] dark:text-[#FF76B8]">
          <Swords className="w-4 h-4 shrink-0" />
          <span>Head-to-Head</span>
        </div>
      </div>

      {/* LOBBY PHASE */}
      {phase === 'lobby' && (
        <>
          <div className="hero-stadium-banner pop-card rounded-2xl p-5 sm:p-6 text-white">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#FFE44D]">
              <Swords className="w-4 h-4" />
              <span>FRIEND DUEL · SAME MYSTERY CRICKETER</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] leading-tight">
              Head-to-Head Challenge
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-white/90 max-w-xl leading-relaxed">
              Send an encrypted challenge link or code so friends guess the exact same cricketer —
              or play first to set a benchmark score for them to beat.
            </p>

            <div className="mt-4 pt-3 border-t-2 border-white/20 grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="font-[family-name:var(--font-display)] text-xl font-bold text-[#3BE09A] tabular-nums">
                  {h2hStats.won}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Wins</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-display)] text-xl font-bold text-[#FFE44D] tabular-nums">
                  {h2hStats.tied}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Ties</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-display)] text-xl font-bold text-white tabular-nums">
                  {h2hStats.played}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Duels</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-display)] text-xl font-bold text-[#7BD7FF] tabular-nums">
                  {h2hStats.created}
                </div>
                <div className="text-[11px] text-white/80 font-semibold">Sent</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Create Challenge Card */}
            <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                  Create a Friend Challenge
                </h2>
                <p className="text-xs text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
                  The answer is scrambled inside the code — zero spoilers.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#14121D] dark:text-[#E5DEF2] mb-1">
                  Your Name (optional)
                </label>
                <input
                  type="text"
                  maxLength={22}
                  value={challengerName}
                  onChange={(e) => setChallengerName(e.target.value)}
                  placeholder="e.g. Aarav, Captain..."
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-sm font-semibold text-[#14121D] dark:text-white placeholder:text-[#6A647E]"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[#14121D] dark:text-[#E5DEF2] mb-1.5">
                  Cricket Pool
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {CRICKET_MODE_ORDER.map((m) => {
                    const active = selectedMode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setSelectedMode(m);
                          setCustomTarget(null);
                          setCustomQuery('');
                        }}
                        className={`min-h-[36px] rounded-xl text-xs font-bold border-2 transition-colors ${
                          active
                            ? `${CRICKET_MODES[m].accentBg} border-[#14121D]`
                            : 'bg-[#FAF6E8] dark:bg-[#1B1528] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/20 dark:border-[#463A66]'
                        }`}
                      >
                        {CRICKET_MODES[m].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-[#14121D] dark:text-[#E5DEF2] mb-1.5">
                  Mystery Cricketer
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickType('random')}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-bold border-2 inline-flex items-center justify-center gap-1.5 ${
                      pickType === 'random'
                        ? 'bg-[#FFE44D] text-[#14121D] border-[#14121D]'
                        : 'bg-[#FAF6E8] dark:bg-[#1B1528] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/20 dark:border-[#463A66]'
                    }`}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Random Star</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickType('custom')}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-bold border-2 inline-flex items-center justify-center gap-1.5 ${
                      pickType === 'custom'
                        ? 'bg-[#FFE44D] text-[#14121D] border-[#14121D]'
                        : 'bg-[#FAF6E8] dark:bg-[#1B1528] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/20 dark:border-[#463A66]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Pick Player</span>
                  </button>
                </div>

                {pickType === 'custom' && (
                  <div className="mt-2.5">
                    {customTarget ? (
                      <div className="p-2.5 rounded-xl bg-[#E6FAF0] dark:bg-[#1F1930] border-2 border-[#14121D] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <PlayerAvatar player={customTarget} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#14121D] dark:text-white truncate">
                              {customTarget.name}
                            </div>
                            <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
                              {COUNTRY_META[customTarget.country].name} · {customTarget.role}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomTarget(null);
                            setCustomQuery('');
                          }}
                          className="text-xs font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline shrink-0"
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <div className="flex items-center gap-2 px-3 min-h-[40px] rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66]">
                          <Search className="w-4 h-4 text-[#4B465E] shrink-0" />
                          <input
                            type="text"
                            value={customQuery}
                            onChange={(e) => setCustomQuery(e.target.value)}
                            placeholder={`Search ${CRICKET_MODES[selectedMode].shortLabel} player...`}
                            className="w-full bg-transparent text-xs font-semibold text-[#14121D] dark:text-white focus:outline-none"
                          />
                        </div>
                        {customMatches.length > 0 && (
                          <div className="mt-1.5 rounded-xl bg-white dark:bg-[#1F1930] border-2 border-[#14121D] divide-y divide-[#14121D]/10 max-h-48 overflow-y-auto">
                            {customMatches.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setCustomTarget(p);
                                  setCustomQuery('');
                                }}
                                className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#FFF7CC] dark:hover:bg-[#312948]"
                              >
                                <span className="text-xs font-bold text-[#14121D] dark:text-white truncate">
                                  {p.name}
                                </span>
                                <span className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9] shrink-0">
                                  {p.country} · {p.iplTeam}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-auto pt-1 flex flex-col gap-2">
                {pickType === 'random' && (
                  <button
                    type="button"
                    onClick={handlePlayFirstToSetScore}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play First &amp; Set Score</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={pickType === 'custom' && !customTarget}
                  onClick={handleCreateInstant}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] disabled:opacity-50 text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
                >
                  <Share2 className="w-4 h-4" />
                  <span>
                    {pickType === 'custom'
                      ? 'Create Link for Selected Player'
                      : 'Create Instant Challenge Link'}
                  </span>
                </button>
              </div>
            </div>

            {/* Join Friend Challenge Card */}
            <div className="bg-[#FFF7CC] dark:bg-[#27203A] pop-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                  Join a Friend&apos;s Duel
                </h2>
                <p className="text-xs text-[#4B465E] dark:text-[#C5BCD9] mt-1 leading-relaxed">
                  Received a challenge link or a <strong className="font-bold">CW-...</strong> code?
                  Paste it below to face the exact same mystery cricketer in 6 tries.
                </p>

                <div className="mt-4">
                  <label className="block text-xs font-bold text-[#14121D] dark:text-[#E5DEF2] mb-1.5">
                    Challenge Link or Code
                  </label>
                  <textarea
                    rows={3}
                    value={joinInput}
                    onChange={(e) => {
                      setJoinInput(e.target.value);
                      setJoinError(null);
                    }}
                    placeholder="Paste https://...?h2h=CW-... or CW-..."
                    className="w-full p-3 rounded-xl bg-white dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66] text-xs font-mono font-semibold text-[#14121D] dark:text-white placeholder:text-[#6A647E] resize-none"
                  />
                  {joinError && (
                    <p className="mt-1.5 text-xs font-bold text-[#D90429] dark:text-[#FF76B8]">
                      {joinError}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleJoinChallenge}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3BE09A] hover:bg-[#2AD489] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                <Swords className="w-4 h-4" />
                <span>Accept Challenge</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* GENERATED CHALLENGE READY PHASE */}
      {phase === 'created_ready' && activeChallenge && (
        <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold">
                <Check className="w-3.5 h-3.5" />
                <span>Challenge Ready</span>
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                Send to Your Friend!
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#4B465E] dark:text-[#C5BCD9]">
                Mode: <strong className="font-bold">{CRICKET_MODES[activeChallenge.m].title}</strong>
                {typeof activeChallenge.w === 'boolean' && (
                  <>
                    {' '}
                    · Your score to beat:{' '}
                    <strong className="font-extrabold text-[#2553E8] dark:text-[#FFE44D]">
                      {activeChallenge.w ? `${activeChallenge.s}/6` : 'X/6'}
                    </strong>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Code Box */}
          <div className="p-3.5 rounded-xl bg-[#FAF6E8] dark:bg-[#1B1528] border-2 border-[#14121D] dark:border-[#463A66]">
            <div className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9] uppercase tracking-wide">
              Challenge Code (Answer Hidden)
            </div>
            <div className="mt-1 font-mono text-sm font-extrabold text-[#14121D] dark:text-[#FFE44D] break-all">
              {generatedCode}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {!isYouTubePlayables && (
              <button
                type="button"
                onClick={() =>
                  void handleCopyWithFeedback(
                    generatedUrl,
                    'url',
                    'Challenge link copied!',
                  )
                }
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                {copiedField === 'url' ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                <span>{copiedField === 'url' ? 'Link Copied!' : 'Copy Shareable Link'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                void handleCopyWithFeedback(
                  `🏏 Cricket Wordle Head-to-Head (${CRICKET_MODES[activeChallenge.m].shortLabel})\n${
                    typeof activeChallenge.w === 'boolean'
                      ? `${activeChallenge.n} scored ${activeChallenge.w ? `${activeChallenge.s}/6` : 'X/6'}! Can you beat it?\n`
                      : `${activeChallenge.n} challenged you to guess this mystery cricketer!\n`
                  }Code: ${generatedCode}${!isYouTubePlayables ? `\n${generatedUrl}` : ''}`,
                  'code',
                  'Challenge invite copied!',
                )
              }
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
            >
              {copiedField === 'code' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedField === 'code' ? 'Copied!' : 'Copy Invite Message'}</span>
            </button>
          </div>

          <div className="pt-2 border-t-2 border-[#14121D]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setPhase('lobby');
                setActiveChallenge(null);
              }}
              className="text-xs font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline"
            >
              Create another challenge
            </button>
            {!isSettingOwnTarget && (
              <button
                type="button"
                onClick={() => {
                  setIsSettingOwnTarget(true);
                  setGuessIds([]);
                  setDuelStatus('playing');
                  setPhase('playing');
                }}
                className="text-xs font-bold text-[#14121D] dark:text-[#3BE09A] hover:underline"
              >
                Play this puzzle yourself
              </button>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE DUEL PLAYING PHASE */}
      {phase === 'playing' && activeChallenge && activeTarget && (
        <>
          <div className="hero-stadium-banner pop-card rounded-2xl p-4 sm:p-5 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-[#FFE44D] flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" />
                <span>
                  {isSettingOwnTarget
                    ? `SETTING BENCHMARK · ${CRICKET_MODES[activeChallenge.m].title.toUpperCase()}`
                    : `DUEL VS ${activeChallenge.n.toUpperCase()} · ${CRICKET_MODES[activeChallenge.m].title.toUpperCase()}`}
                </span>
              </div>
              <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#FFF2B2]">
                {isSettingOwnTarget
                  ? 'Solve First to Set Target Score'
                  : typeof activeChallenge.w === 'boolean'
                    ? `${activeChallenge.n} scored ${activeChallenge.w ? `${activeChallenge.s}/6` : 'X/6'} — Can You Beat It?`
                    : `${activeChallenge.n} Challenged You!`}
              </h2>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] text-xs font-extrabold tabular-nums">
              Attempt {Math.min(BASE_MAX_GUESSES, guessIds.length + 1)} / {BASE_MAX_GUESSES}
            </div>
          </div>

          {duelStatus === 'playing' && (
            <PlayerSearchInput
              cricketMode={activeChallenge.m}
              players={activePool}
              excludedIds={excludedIds}
              disabled={duelStatus !== 'playing'}
              guessNumber={Math.min(BASE_MAX_GUESSES, guessIds.length + 1)}
              maxGuesses={BASE_MAX_GUESSES}
              showStarterHints={guessIds.length === 0}
              roundKey={`h2h-${activeChallenge.p}-${isSettingOwnTarget}`}
              onSelectPlayer={handleGuessPlayer}
            />
          )}

          <GuessBoard
            evaluations={evaluations}
            maxGuesses={BASE_MAX_GUESSES}
            roundKey={`h2h-${activeChallenge.p}-${isSettingOwnTarget}`}
          />
        </>
      )}

      {/* VERDICT PHASE */}
      {phase === 'verdict' && activeChallenge && activeTarget && verdictInfo && (
        <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden">
          <div className={`px-5 py-4 border-b-2 border-[#14121D] ${verdictInfo.badgeBg}`}>
            <div className="flex items-center gap-2 text-xs font-extrabold opacity-85">
              <Trophy className="w-4 h-4" />
              <span>HEAD-TO-HEAD VERDICT · {CRICKET_MODES[activeChallenge.m].shortLabel}</span>
            </div>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold">
              {verdictInfo.headline}
            </h2>
          </div>

          <div className="p-5 flex flex-col gap-4">
            {/* Score Comparison */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3.5 rounded-xl bg-[#E6FAF0] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
                <div className="text-xs font-bold text-[#4B465E] dark:text-[#C5BCD9]">Your Score</div>
                <div className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[#14121D] dark:text-[#3BE09A] tabular-nums mt-0.5">
                  {verdictInfo.myScore}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FFEBF5] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
                <div className="text-xs font-bold text-[#4B465E] dark:text-[#C5BCD9] truncate">
                  {activeChallenge.n}
                </div>
                <div className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[#14121D] dark:text-[#FF76B8] tabular-nums mt-0.5">
                  {verdictInfo.friendScore ?? 'Open'}
                </div>
              </div>
            </div>

            {/* Revealed Cricketer */}
            <div className="p-4 rounded-xl bg-[#FFF7CC] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66] flex items-start gap-3.5">
              <PlayerAvatar player={activeTarget} size="md" />
              <div className="min-w-0 flex-1">
                <div className="font-[family-name:var(--font-display)] text-xl font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight">
                  {activeTarget.name}
                </div>
                <div className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
                  {COUNTRY_META[activeTarget.country].name} · {activeTarget.role} ·{' '}
                  {activeTarget.iplTeam === 'None' ? 'No IPL' : IPL_TEAM_NAMES[activeTarget.iplTeam]} ·{' '}
                  Age {getPlayerAge(activeTarget)} · {getCareerStatusShortLabel(activeTarget)}
                </div>
                <p className="mt-2 text-xs text-[#14121D] dark:text-[#E5DEF2] leading-relaxed">
                  {activeTarget.fact}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  void handleCopyWithFeedback(
                    `⚔️ Cricket Wordle Head-to-Head (${CRICKET_MODES[activeChallenge.m].shortLabel})\n${verdictInfo.headline}\nMe: ${verdictInfo.myScore}${
                      verdictInfo.friendScore ? ` vs ${activeChallenge.n}: ${verdictInfo.friendScore}` : ''
                    }`,
                    'result',
                    'Duel result copied!',
                  )
                }
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                {copiedField === 'result' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedField === 'result' ? 'Result Copied' : 'Share Result'}</span>
              </button>

              <button
                type="button"
                onClick={handleSendRematch}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-sm flex items-center justify-center gap-2 pop-btn"
              >
                <Swords className="w-4 h-4" />
                <span>Play &amp; Send Rematch</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
