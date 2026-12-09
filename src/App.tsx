import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  HelpCircle,
  Layers,
  LayoutGrid,
  Moon,
  Play,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import rawPlayers from './data/players.generated.json';
import type {
  Cricketer,
  CricketModeId,
  DailySlotState,
  Difficulty,
  GameMode,
  PersistedGameData,
} from './types/cricket';
import {
  BASE_MAX_GUESSES,
  BONUS_MAX_GUESSES,
  buildMatchSummaryText,
  evaluateGuess,
  generateBonusClue,
  generateCareerLifelineClue,
  getDailyTarget,
  getIstDateKey,
  getPlayersForMode,
  getPreviousIstDateKey,
  getRandomEndlessTarget,
  getSearchPoolForModeAndDifficulty,
  getTimeUntilMidnightIst,
  isPlayerEligibleForMode,
  normalizePersistedData,
} from './engine/cricketEngine';
import {
  CRICKET_MODES,
  CRICKET_MODE_ORDER,
  DIFFICULTY_META,
  DIFFICULTY_ORDER,
} from './engine/metadata';
import {evaluateAchievements} from './engine/achievements';
import {
  getCombinedPointsMultiplier,
  getLoginStreakMultiplier,
  isPowerplayActive,
  MAX_STREAK_FREEZES,
  POWERPLAY_THRESHOLD,
  processDailyCheckIn,
} from './engine/engagementEngine';
import {
  calculateClassicRoundPoints,
  calculateGuessTilePoints,
  calculateH2HPoints,
  calculateLegendRoundPoints,
  calculateMysteryRoundPoints,
  formatPoints,
  getCurrencyLabel,
  getFanRankProgress,
  type PointAwardEvent,
  type PointBreakdownItem,
} from './engine/fanPoints';
import {decodeH2HChallenge, type H2HChallengePayload} from './engine/h2hCodec';
import {haptics} from './engine/haptics';
import {getDailyMysteryChallenge} from './engine/mysteryEngine';
import {
  addCollectedCricketers,
  loadProgression,
  normalizeProgression,
  saveProgression,
  type CardFrameId,
  type MysteryDailySlot,
  type PitchThemeId,
  type ProgressionData,
} from './engine/progressionStore';
import {soundEngine} from './engine/sound';
import {getPlatformAdapter, toggleWebAudio} from './platform/adapter';
import {ModeSelectionScreen} from './components/ModeSelectionScreen';
import {MysteryPlayerCard} from './components/MysteryPlayerCard';
import {GuessBoard} from './components/GuessBoard';
import {PlayerSearchInput} from './components/PlayerSearchInput';
import {RevealModal} from './components/RevealModal';
import {StatsView} from './components/StatsView';
import {RulesModal} from './components/RulesModal';
import {ArchiveView} from './components/ArchiveView';
import {RecordsView} from './components/RecordsView';
import {CollectionView} from './components/CollectionView';
import {HeadToHeadView} from './components/HeadToHeadView';
import {SpeedRoundView} from './components/SpeedRoundView';
import {MysteryPlayerView} from './components/MysteryPlayerView';
import {LegendModeView} from './components/LegendModeView';
import {FavoritePlayerModal} from './components/FavoritePlayerModal';
import {FanRankModal} from './components/FanRankModal';
import {FlameEmbers, IgnitedFlameIcon} from './components/FlameIgnition';
import {LoginStreakModal} from './components/LoginStreakModal';
import {PointsBurstOverlay} from './components/PointsBurstOverlay';

const ALL_PLAYERS = rawPlayers as Cricketer[];
const EASY_ALL_PLAYERS = ALL_PLAYERS.filter((p) => Boolean(p.easy));
const PLAYER_MAP = new Map<string, Cricketer>(ALL_PLAYERS.map((p) => [p.id, p]));
const MODE_POOLS: Record<CricketModeId, Cricketer[]> = {
  ipl: getPlayersForMode(ALL_PLAYERS, 'ipl'),
  t20: getPlayersForMode(ALL_PLAYERS, 't20'),
  india: getPlayersForMode(ALL_PLAYERS, 'india'),
  international: getPlayersForMode(ALL_PLAYERS, 'international'),
};
const MODE_POOLS_BY_DIFF: Record<Difficulty, Record<CricketModeId, Cricketer[]>> = {
  starter: {
    ipl: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'ipl', 'starter'),
    t20: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 't20', 'starter'),
    india: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'india', 'starter'),
    international: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'international', 'starter'),
  },
  mid: {
    ipl: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'ipl', 'mid'),
    t20: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 't20', 'mid'),
    india: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'india', 'mid'),
    international: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'international', 'mid'),
  },
  watcher: {
    ipl: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'ipl', 'watcher'),
    t20: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 't20', 'watcher'),
    india: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'india', 'watcher'),
    international: getSearchPoolForModeAndDifficulty(ALL_PLAYERS, 'international', 'watcher'),
  },
  knower: MODE_POOLS,
};
const POOL_COUNTS_BY_DIFF: Record<Difficulty, Record<CricketModeId, number>> = {
  starter: {
    ipl: MODE_POOLS_BY_DIFF.starter.ipl.length,
    t20: MODE_POOLS_BY_DIFF.starter.t20.length,
    india: MODE_POOLS_BY_DIFF.starter.india.length,
    international: MODE_POOLS_BY_DIFF.starter.international.length,
  },
  mid: {
    ipl: MODE_POOLS_BY_DIFF.mid.ipl.length,
    t20: MODE_POOLS_BY_DIFF.mid.t20.length,
    india: MODE_POOLS_BY_DIFF.mid.india.length,
    international: MODE_POOLS_BY_DIFF.mid.international.length,
  },
  watcher: {
    ipl: MODE_POOLS_BY_DIFF.watcher.ipl.length,
    t20: MODE_POOLS_BY_DIFF.watcher.t20.length,
    india: MODE_POOLS_BY_DIFF.watcher.india.length,
    international: MODE_POOLS_BY_DIFF.watcher.international.length,
  },
  knower: {
    ipl: MODE_POOLS.ipl.length,
    t20: MODE_POOLS.t20.length,
    india: MODE_POOLS.india.length,
    international: MODE_POOLS.international.length,
  },
};

const THEME_STORAGE_KEY = 'cricket-wordle-theme';

interface ActiveRoundState {
  targetId: string;
  guessIds: string[];
  status: 'playing' | 'needs_bonus_decision' | 'won' | 'lost';
  bonusUsed: boolean;
  bonusClue: string | null;
  lifelineClue?: string | null;
}

type EndlessRoundsByMode = Record<CricketModeId, Record<Difficulty, ActiveRoundState>>;

function createDailyRound(
  dateKey: string,
  difficulty: Difficulty,
  cricketMode: CricketModeId,
): DailySlotState {
  const target = getDailyTarget(ALL_PLAYERS, dateKey, difficulty, cricketMode);
  return {
    dateKey,
    targetId: target.id,
    guessIds: [],
    status: 'playing',
    bonusUsed: false,
    bonusClue: null,
    lifelineClue: null,
  };
}

function createEndlessRound(
  difficulty: Difficulty,
  cricketMode: CricketModeId,
  recentIds: string[],
): ActiveRoundState {
  const target = getRandomEndlessTarget(ALL_PLAYERS, difficulty, recentIds, cricketMode);
  return {
    targetId: target.id,
    guessIds: [],
    status: 'playing',
    bonusUsed: false,
    bonusClue: null,
    lifelineClue: null,
  };
}

function createAllEndlessRounds(): EndlessRoundsByMode {
  return {
    ipl: {
      starter: createEndlessRound('starter', 'ipl', []),
      mid: createEndlessRound('mid', 'ipl', []),
      watcher: createEndlessRound('watcher', 'ipl', []),
      knower: createEndlessRound('knower', 'ipl', []),
    },
    t20: {
      starter: createEndlessRound('starter', 't20', []),
      mid: createEndlessRound('mid', 't20', []),
      watcher: createEndlessRound('watcher', 't20', []),
      knower: createEndlessRound('knower', 't20', []),
    },
    india: {
      starter: createEndlessRound('starter', 'india', []),
      mid: createEndlessRound('mid', 'india', []),
      watcher: createEndlessRound('watcher', 'india', []),
      knower: createEndlessRound('knower', 'india', []),
    },
    international: {
      starter: createEndlessRound('starter', 'international', []),
      mid: createEndlessRound('mid', 'international', []),
      watcher: createEndlessRound('watcher', 'international', []),
      knower: createEndlessRound('knower', 'international', []),
    },
  };
}

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors inside restricted sandboxes
  }
  return 'light';
}

export default function App() {
  const adapter = useMemo(() => getPlatformAdapter(), []);
  const [dateKey, setDateKey] = useState<string>(() => getIstDateKey());
  const [istCountdown, setIstCountdown] = useState<string>(
    () => getTimeUntilMidnightIst().formatted,
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);

  // Dedicated full-page sections (no pop-ups for top-level navigation)
  const [screen, setScreen] = useState<
    'modes' | 'play' | 'cards' | 'stats' | 'archive' | 'records' | 'h2h' | 'speed' | 'mystery' | 'legend'
  >('modes');
  const [mode, setMode] = useState<GameMode>('daily');
  const [archiveDateKey, setArchiveDateKey] = useState<string | null>(null);
  const [archiveRounds, setArchiveRounds] = useState<Record<string, ActiveRoundState>>({});
  const [completedArchiveDates, setCompletedArchiveDates] = useState<
    Record<string, 'won' | 'lost'>
  >({});

  const [persisted, setPersisted] = useState<PersistedGameData>(() =>
    normalizePersistedData(null, ALL_PLAYERS, getIstDateKey()),
  );
  const [progression, setProgression] = useState<ProgressionData>(() => loadProgression());
  const [pendingH2H, setPendingH2H] = useState<H2HChallengePayload | null>(null);

  const [endlessRounds, setEndlessRounds] = useState<EndlessRoundsByMode>(createAllEndlessRounds);
  const recentEndlessByMode = useRef<Record<CricketModeId, string[]>>({
    ipl: [],
    t20: [],
    india: [],
    international: [],
  });

  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => adapter.isAudioEnabled());
  const [showReveal, setShowReveal] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showFanRank, setShowFanRank] = useState(false);
  const [showLoginStreak, setShowLoginStreak] = useState(false);
  const [showFavoritePicker, setShowFavoritePicker] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [pointEvents, setPointEvents] = useState<PointAwardEvent[]>([]);
  const [pointsBumpKey, setPointsBumpKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [isRequestingBonus, setIsRequestingBonus] = useState(false);

  const persistedRef = useRef(persisted);
  persistedRef.current = persisted;
  const progressionRef = useRef(progression);
  progressionRef.current = progression;
  const pointEventIdRef = useRef(1);
  const classicRoundStartRef = useRef<number>(Date.now());

  const favoritePlayer = useMemo(
    () => (progression.favoritePlayerId ? PLAYER_MAP.get(progression.favoritePlayerId) ?? null : null),
    [progression.favoritePlayerId],
  );

  // Persist progression locally AND sync to YouTube Playables cloud save (ytgame.game.saveData)
  useEffect(() => {
    saveProgression(progression);
    if (cloudLoaded) {
      void adapter.saveGameData({
        ...persistedRef.current,
        progression: progression as unknown as Record<string, unknown>,
      });
    }
  }, [adapter, cloudLoaded, progression]);

  // Show Favorite Cricketer onboarding modal once initial cloud/local load finishes
  useEffect(() => {
    if (cloudLoaded && !progression.hasChosenFavorite && !pendingH2H) {
      setShowFavoritePicker(true);
    }
  }, [cloudLoaded, pendingH2H, progression.hasChosenFavorite]);

  // Detect ?h2h=... Head-to-Head challenge URL on initial load
  useEffect(() => {
    try {
      const search = window.location.search;
      if (search && search.includes('h2h=')) {
        const decoded = decodeH2HChallenge(search);
        if (decoded && PLAYER_MAP.has(decoded.p)) {
          setPendingH2H(decoded);
          setScreen('h2h');
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('h2h');
          window.history.replaceState({}, '', cleanUrl.toString());
        }
      }
    } catch {
      // Ignore restricted history/location inside sandboxed iframes
    }
  }, []);

  // Backfill any already-won daily cricketers into the Cricketer Collection binder
  useEffect(() => {
    const wonIds: string[] = [];
    for (const m of CRICKET_MODE_ORDER) {
      for (const tier of DIFFICULTY_ORDER) {
        const slot = persisted.dailyByMode[m]?.[tier];
        if (slot && slot.status === 'won') {
          wonIds.push(slot.targetId);
        }
      }
    }
    if (wonIds.length > 0) {
      setProgression((prev) => addCollectedCricketers(prev, wonIds, dateKey));
    }
  }, [dateKey, persisted.dailyByMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors inside restricted sandboxes
    }
  }, [theme]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const awardPoints = useCallback(
    (params: {
      total: number;
      title: string;
      breakdown?: PointBreakdownItem[];
      size?: 'mini' | 'major';
      skipMultipliers?: boolean;
    }) => {
      const baseAmount = Math.max(0, Math.floor(params.total));
      if (baseAmount <= 0) return;

      const curProg = progressionRef.current;
      const {loginMult, powerplayMult, totalMult} = params.skipMultipliers
        ? {loginMult: 1, powerplayMult: 1, totalMult: 1}
        : getCombinedPointsMultiplier(curProg.loginStreak.current, curProg.powerplayStreak);

      const finalAmount = Math.max(baseAmount, Math.round(baseAmount * totalMult));
      const multiplierBonus = finalAmount - baseAmount;

      const multiplierBadges: string[] = [];
      if (powerplayMult > 1) multiplierBadges.push('⚡ 2X POWERPLAY');
      if (loginMult > 1) multiplierBadges.push(`🔥 ${loginMult}X STREAK`);

      const nextBreakdown = [...(params.breakdown ?? [])];
      if (multiplierBonus > 0) {
        nextBreakdown.push({
          label: `${totalMult}x Boost`,
          points: multiplierBonus,
        });
      }

      const prevPoints = curProg.fanPoints;
      const nextPoints = prevPoints + finalAmount;
      const prevTier = getFanRankProgress(prevPoints).currentTier;
      const nextTier = getFanRankProgress(nextPoints).currentTier;
      const rankedUp = nextTier.id !== prevTier.id ? nextTier : null;

      setProgression((prev) => ({
        ...prev,
        fanPoints: prev.fanPoints + finalAmount,
        // Grant +1 Streak Freeze (up to max 3) on every Fan Rank Up!
        loginStreak: rankedUp
          ? {
              ...prev.loginStreak,
              freezes: Math.min(MAX_STREAK_FREEZES, prev.loginStreak.freezes + 1),
            }
          : prev.loginStreak,
      }));
      setPointsBumpKey((k) => k + 1);
      adapter.sendScore(nextPoints);

      const size: 'mini' | 'major' = rankedUp ? 'major' : (params.size ?? 'mini');
      if (rankedUp) {
        soundEngine.playRankUp();
        haptics.rankUp();
      } else {
        soundEngine.playPointsPop(size === 'major');
        haptics.pointsPop();
      }

      const id = pointEventIdRef.current++;
      const event: PointAwardEvent = {
        id,
        totalPoints: finalAmount,
        title: params.title,
        breakdown: nextBreakdown,
        size,
        rankUpTier: rankedUp,
        multiplierBadges: multiplierBadges.length > 0 ? multiplierBadges : undefined,
      };
      setPointEvents((prev) => [...prev.slice(-2), event]);
      window.setTimeout(() => {
        setPointEvents((prev) => prev.filter((e) => e.id !== id));
      }, size === 'major' ? 2850 : 1500);
    },
    [adapter],
  );

  // Automatic once-per-IST-day Login Check-In, Streak Freeze rescue, & Check-In bonus points
  useEffect(() => {
    if (!cloudLoaded) return;
    const outcome = processDailyCheckIn(progressionRef.current.loginStreak, dateKey);
    if (!outcome.checkedInNow) return;

    setProgression((prev) => ({
      ...prev,
      loginStreak: outcome.nextLoginStreak,
    }));

    const dayNum = outcome.nextLoginStreak.current;
    const mult = getLoginStreakMultiplier(dayNum);
    soundEngine.playCheckIn();

    if (outcome.freezeSaved) {
      showToast(`Streak Freeze saved your streak! Day ${dayNum} (${mult}x) active`);
    } else if (outcome.earnedFreeze) {
      showToast(`Day ${dayNum} Check-In (${mult}x) + 1 Streak Freeze earned!`);
    } else if (dayNum > 1) {
      showToast(`Day ${dayNum} Login Streak · ${mult}x Points Multiplier active!`);
    }

    if (outcome.bonusPoints > 0) {
      awardPoints({
        total: outcome.bonusPoints,
        title: outcome.freezeSaved
          ? `Streak Saved · Day ${dayNum}`
          : `Day ${dayNum} Check-In Bonus`,
        breakdown: [
          {label: `Day ${dayNum} (${mult}x)`, points: outcome.bonusPoints},
        ],
        size: dayNum >= 5 || outcome.freezeSaved ? 'major' : 'mini',
        skipMultipliers: true,
      });
    }
  }, [awardPoints, cloudLoaded, dateKey, showToast]);

  const recordWinOutcome = useCallback(
    (won: boolean) => {
      const prevStreak = progressionRef.current.powerplayStreak;
      if (won) {
        const nextStreak = prevStreak + 1;
        setProgression((prev) => ({
          ...prev,
          powerplayStreak: nextStreak,
          bestPowerplayStreak: Math.max(prev.bestPowerplayStreak, nextStreak),
        }));
        if (nextStreak === POWERPLAY_THRESHOLD) {
          soundEngine.playPowerplayActivate();
          haptics.powerplay();
          showToast('POWERPLAY OVER! 2x Fan Points activated!');
        }
      } else {
        if (prevStreak > 0) {
          setProgression((prev) => ({...prev, powerplayStreak: 0}));
          if (isPowerplayActive(prevStreak)) {
            showToast('Powerplay Over ended — win 3 in a row to reignite!');
          }
        }
      }
    },
    [showToast],
  );

  const handleEquipTheme = useCallback(
    (themeId: PitchThemeId) => {
      setProgression((prev) => ({...prev, equippedThemeId: themeId}));
      showToast('Stadium Pitch Theme equipped');
    },
    [showToast],
  );

  const handleEquipFrame = useCallback(
    (frameId: CardFrameId) => {
      setProgression((prev) => ({...prev, equippedFrameId: frameId}));
      showToast('Fan Card Frame equipped');
    },
    [showToast],
  );

  // Automatically evaluate achievements whenever stats or progression update
  useEffect(() => {
    const collectedPlayers = progression.collectedIds
      .map((id) => PLAYER_MAP.get(id))
      .filter((p): p is Cricketer => Boolean(p));
    const {nextUnlocked, newlyUnlocked} = evaluateAchievements(
      {statsByMode: persisted.statsByMode, progression, collectedPlayers},
      dateKey,
    );
    if (newlyUnlocked.length > 0) {
      const badgeBonus = newlyUnlocked.length * 250;
      setProgression((prev) => ({
        ...prev,
        unlockedAchievements: nextUnlocked,
      }));
      awardPoints({
        total: badgeBonus,
        title:
          newlyUnlocked.length === 1
            ? `Badge Unlocked: ${newlyUnlocked[0].title}`
            : `${newlyUnlocked.length} Badges Unlocked!`,
        breakdown: newlyUnlocked.map((b) => ({label: b.title, points: 250})),
        size: 'major',
      });
    }
  }, [awardPoints, dateKey, persisted.statsByMode, progression]);

  // Desktop keyboard shortcut: Esc closes open dialogs
  useEffect(() => {
    if (!showReveal && !showRules && !showFanRank && !showLoginStreak && !showFavoritePicker) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (showReveal) setShowReveal(false);
        if (showRules) setShowRules(false);
        if (showFanRank) setShowFanRank(false);
        if (showLoginStreak) setShowLoginStreak(false);
        if (showFavoritePicker && progressionRef.current.hasChosenFavorite) {
          setShowFavoritePicker(false);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showReveal, showRules, showFanRank, showLoginStreak, showFavoritePicker]);

  // YouTube Playables SDK lifecycle:
  // firstFrameReady() -> await loadData() -> gameReady()
  useEffect(() => {
    let mounted = true;
    adapter.signalFirstFrameReady();
    soundEngine.setEnabled(adapter.isAudioEnabled());

    const unsubAudio = adapter.onAudioChange((enabled) => {
      if (!mounted) return;
      setAudioEnabled(enabled);
      soundEngine.setEnabled(enabled);
    });

    const unsubPause = adapter.onPause(() => {
      soundEngine.pause();
      void adapter.saveGameData({
        ...persistedRef.current,
        progression: progressionRef.current as unknown as Record<string, unknown>,
      });
    });

    const unsubResume = adapter.onResume(() => {
      soundEngine.resume();
    });

    void (async () => {
      const loaded = await adapter.loadSaveData();
      if (!mounted) return;

      const todayIst = getIstDateKey();
      if (loaded) {
        const normalized = normalizePersistedData(loaded, ALL_PLAYERS, todayIst);
        setPersisted(normalized);
        if (normalized.progression) {
          const cloudProg = normalizeProgression(
            normalized.progression as Partial<ProgressionData>,
          );
          setProgression((local) => ({
            ...local,
            ...cloudProg,
            favoritePlayerId: cloudProg.favoritePlayerId ?? local.favoritePlayerId,
            hasChosenFavorite: cloudProg.hasChosenFavorite || local.hasChosenFavorite,
            fanPoints: Math.max(local.fanPoints, cloudProg.fanPoints),
            loginStreak:
              cloudProg.loginStreak.totalCheckIns >= local.loginStreak.totalCheckIns
                ? cloudProg.loginStreak
                : local.loginStreak,
            powerplayStreak: Math.max(local.powerplayStreak, cloudProg.powerplayStreak),
            bestPowerplayStreak: Math.max(local.bestPowerplayStreak, cloudProg.bestPowerplayStreak),
            equippedThemeId:
              cloudProg.equippedThemeId !== 'buttercream'
                ? cloudProg.equippedThemeId
                : local.equippedThemeId,
            equippedFrameId:
              cloudProg.equippedFrameId !== 'rookie'
                ? cloudProg.equippedFrameId
                : local.equippedFrameId,
            collectedIds: Array.from(new Set([...local.collectedIds, ...cloudProg.collectedIds])),
            collectedAt: {...local.collectedAt, ...cloudProg.collectedAt},
            unlockedAchievements: {
              ...local.unlockedAchievements,
              ...cloudProg.unlockedAchievements,
            },
          }));
        }
      }

      setCloudLoaded(true);
      adapter.signalGameReady();
    })();

    return () => {
      mounted = false;
      unsubAudio();
      unsubPause();
      unsubResume();
    };
  }, [adapter]);

  // Live IST midnight countdown & automatic daily rollover across all 4 modes
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setIstCountdown(getTimeUntilMidnightIst(now).formatted);
      const nextKey = getIstDateKey(now);
      if (nextKey !== dateKey) {
        setDateKey(nextKey);
        setPersisted((prev) => {
          const nextDaily = {...prev.dailyByMode};
          for (const m of CRICKET_MODE_ORDER) {
            nextDaily[m] = {
              starter: createDailyRound(nextKey, 'starter', m),
              mid: createDailyRound(nextKey, 'mid', m),
              watcher: createDailyRound(nextKey, 'watcher', m),
              knower: createDailyRound(nextKey, 'knower', m),
            };
          }
          return {...prev, dailyByMode: nextDaily};
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dateKey]);

  const activeCricketMode = persisted.activeCricketMode;
  const difficulty = persisted.difficulty;
  const activeModePool = MODE_POOLS_BY_DIFF[difficulty][activeCricketMode];
  const activePoolCounts = POOL_COUNTS_BY_DIFF[difficulty];
  const activeModeStats = persisted.statsByMode[activeCricketMode];

  const isPlayingArchive = mode === 'daily' && archiveDateKey !== null;
  const activeDateKey = isPlayingArchive && archiveDateKey ? archiveDateKey : dateKey;
  const archiveSlotKey = archiveDateKey
    ? `${activeCricketMode}:${archiveDateKey}:${difficulty}`
    : null;

  const activeRound: ActiveRoundState = useMemo(() => {
    if (mode === 'daily') {
      if (archiveDateKey && archiveSlotKey) {
        return (
          archiveRounds[archiveSlotKey] ??
          createDailyRound(archiveDateKey, difficulty, activeCricketMode)
        );
      }
      return (
        persisted.dailyByMode[activeCricketMode]?.[difficulty] ??
        createDailyRound(dateKey, difficulty, activeCricketMode)
      );
    }
    return endlessRounds[activeCricketMode][difficulty];
  }, [
    mode,
    archiveDateKey,
    archiveSlotKey,
    archiveRounds,
    persisted.dailyByMode,
    activeCricketMode,
    difficulty,
    dateKey,
    endlessRounds,
  ]);

  const targetPlayer = useMemo(() => {
    const found = PLAYER_MAP.get(activeRound.targetId);
    if (found && isPlayerEligibleForMode(found, activeCricketMode)) {
      return found;
    }
    return activeModePool[0] ?? ALL_PLAYERS[0];
  }, [activeRound.targetId, activeCricketMode, activeModePool]);

  const evaluations = useMemo(() => {
    return activeRound.guessIds
      .map((id) => PLAYER_MAP.get(id))
      .filter((p): p is Cricketer => Boolean(p && isPlayerEligibleForMode(p, activeCricketMode)))
      .map((player) => evaluateGuess(player, targetPlayer));
  }, [activeRound.guessIds, activeCricketMode, targetPlayer]);

  const excludedIds = useMemo(() => new Set(activeRound.guessIds), [activeRound.guessIds]);
  const maxGuesses = activeRound.bonusUsed ? BONUS_MAX_GUESSES : BASE_MAX_GUESSES;

  // Reset speed timer whenever a new classic puzzle starts
  useEffect(() => {
    if (activeRound.guessIds.length === 0) {
      classicRoundStartRef.current = Date.now();
    }
  }, [activeCricketMode, activeRound.targetId, activeRound.guessIds.length, difficulty, mode]);

  const persistAndSave = useCallback(
    (updater: (prev: PersistedGameData) => PersistedGameData) => {
      setPersisted((prev) => {
        const next = updater(prev);
        void adapter.saveGameData({
          ...next,
          progression: progressionRef.current as unknown as Record<string, unknown>,
        });
        return next;
      });
    },
    [adapter],
  );

  const finalizeRoundStats = useCallback(
    (
      prev: PersistedGameData,
      cricketMode: CricketModeId,
      roundMode: GameMode,
      won: boolean,
      guessCount: number,
    ): PersistedGameData => {
      const prevModeStats = prev.statsByMode[cricketMode];
      const stats = {
        ...prevModeStats,
        guessDistribution: {...prevModeStats.guessDistribution},
      };

      if (roundMode === 'daily') {
        stats.dailyPlayed += 1;
        if (won) {
          stats.dailyWon += 1;
          stats.totalWinGuesses = (stats.totalWinGuesses ?? 0) + guessCount;
          const bucket = String(Math.min(7, Math.max(1, guessCount))) as
            | '1'
            | '2'
            | '3'
            | '4'
            | '5'
            | '6'
            | '7';
          stats.guessDistribution[bucket] = (stats.guessDistribution[bucket] ?? 0) + 1;

          if (stats.lastDailyWinDate !== dateKey) {
            const yesterday = getPreviousIstDateKey(dateKey);
            stats.currentDailyStreak =
              stats.lastDailyWinDate === yesterday ? stats.currentDailyStreak + 1 : 1;
            stats.maxDailyStreak = Math.max(stats.maxDailyStreak, stats.currentDailyStreak);
            stats.lastDailyWinDate = dateKey;
          }
          adapter.sendScore(stats.currentDailyStreak * 100 + (8 - guessCount) * 10);
        } else {
          if (stats.lastDailyWinDate !== dateKey) {
            stats.currentDailyStreak = 0;
          }
        }
      } else {
        stats.endlessPlayed += 1;
        if (won) {
          stats.endlessWon += 1;
          stats.totalWinGuesses = (stats.totalWinGuesses ?? 0) + guessCount;
          stats.endlessCurrentStreak += 1;
          stats.endlessBestStreak = Math.max(stats.endlessBestStreak, stats.endlessCurrentStreak);
          adapter.sendScore(stats.endlessBestStreak * 50);
        } else {
          stats.endlessCurrentStreak = 0;
        }
      }

      return {
        ...prev,
        statsByMode: {
          ...prev.statsByMode,
          [cricketMode]: stats,
        },
      };
    },
    [adapter, dateKey],
  );

  const handleSelectPlayer = useCallback(
    (guessed: Cricketer) => {
      if (activeRound.status !== 'playing') return;
      // Strict mode eligibility guard — never accept guesses outside the active mode's pool
      if (!isPlayerEligibleForMode(guessed, activeCricketMode)) {
        showToast(`Only ${CRICKET_MODES[activeCricketMode].shortLabel} players allowed`);
        return;
      }
      if (activeRound.guessIds.includes(guessed.id)) {
        showToast('Already guessed this player');
        return;
      }

      haptics.tap();
      soundEngine.playSelect();
      const ev = evaluateGuess(guessed, targetPlayer);
      const cellStates = [
        ev.country,
        ev.iplTeam,
        ev.role,
        ev.battingHand,
        ev.age.state,
      ];
      haptics.reveal(cellStates);
      soundEngine.playGuessReveal(cellStates);

      const nextGuessIds = [...activeRound.guessIds, guessed.id];
      const limit = activeRound.bonusUsed ? BONUS_MAX_GUESSES : BASE_MAX_GUESSES;

      let nextStatus: ActiveRoundState['status'] = 'playing';
      if (ev.isWin) {
        nextStatus = 'won';
      } else if (nextGuessIds.length >= limit) {
        nextStatus = activeRound.bonusUsed ? 'lost' : 'needs_bonus_decision';
      }

      if (mode === 'daily' && archiveSlotKey) {
        setArchiveRounds((prev) => ({
          ...prev,
          [archiveSlotKey]: {
            targetId: activeRound.targetId,
            guessIds: nextGuessIds,
            status: nextStatus,
            bonusUsed: activeRound.bonusUsed,
            bonusClue: activeRound.bonusClue,
            lifelineClue: activeRound.lifelineClue ?? null,
          },
        }));
        if (nextStatus === 'won' || nextStatus === 'lost') {
          setCompletedArchiveDates((prev) => ({...prev, [archiveSlotKey]: nextStatus}));
        }
      } else if (mode === 'daily') {
        persistAndSave((prev) => {
          const updatedSlot: DailySlotState = {
            dateKey,
            targetId: activeRound.targetId,
            guessIds: nextGuessIds,
            status: nextStatus,
            bonusUsed: activeRound.bonusUsed,
            bonusClue: activeRound.bonusClue,
            lifelineClue: activeRound.lifelineClue ?? null,
          };
          let nextState: PersistedGameData = {
            ...prev,
            dailyByMode: {
              ...prev.dailyByMode,
              [activeCricketMode]: {
                ...prev.dailyByMode[activeCricketMode],
                [difficulty]: updatedSlot,
              },
            },
          };
          if (nextStatus === 'won' || nextStatus === 'lost') {
            nextState = finalizeRoundStats(
              nextState,
              activeCricketMode,
              'daily',
              nextStatus === 'won',
              nextGuessIds.length,
            );
          }
          return nextState;
        });
      } else {
        setEndlessRounds((prev) => ({
          ...prev,
          [activeCricketMode]: {
            ...prev[activeCricketMode],
            [difficulty]: {
              ...prev[activeCricketMode][difficulty],
              guessIds: nextGuessIds,
              status: nextStatus,
            },
          },
        }));
        if (nextStatus === 'won' || nextStatus === 'lost') {
          persistAndSave((prev) =>
            finalizeRoundStats(
              prev,
              activeCricketMode,
              'endless',
              nextStatus === 'won',
              nextGuessIds.length,
            ),
          );
        }
      }

      if (nextStatus === 'won') {
        const isNewCard = !progressionRef.current.collectedIds.includes(targetPlayer.id);
        const elapsedSeconds = Math.max(
          1,
          Math.round((Date.now() - classicRoundStartRef.current) / 1000),
        );
        const currentModeStreak =
          mode === 'daily'
            ? persistedRef.current.statsByMode[activeCricketMode].currentDailyStreak + 1
            : persistedRef.current.statsByMode[activeCricketMode].endlessCurrentStreak + 1;
        const scoreAward = calculateClassicRoundPoints({
          difficulty,
          mode,
          won: true,
          attempts: nextGuessIds.length,
          elapsedSeconds,
          streakCount: currentModeStreak,
          usedLifeline: Boolean(activeRound.lifelineClue),
        });
        if (isNewCard) {
          scoreAward.breakdown.push({label: 'New Card Collected', points: 50});
          scoreAward.total += 50;
        }

        // Add solved cricketer to Collection Binder + check 1-guess & 4-mode daily sweep milestones
        setProgression((prev) => {
          let next = addCollectedCricketers(prev, [targetPlayer.id], dateKey);
          if (nextGuessIds.length === 1) {
            next = {...next, oneGuessWins: next.oneGuessWins + 1};
          }
          if (mode === 'daily' && !archiveSlotKey) {
            const sweptAllFour = CRICKET_MODE_ORDER.every((m) => {
              if (m === activeCricketMode) return true;
              const s = persistedRef.current.dailyByMode[m]?.[difficulty];
              return s && s.dateKey === dateKey && s.status === 'won';
            });
            if (sweptAllFour && next.fourModeDailySweeps === 0) {
              next = {...next, fourModeDailySweeps: next.fourModeDailySweeps + 1};
            }
          }
          return next;
        });

        recordWinOutcome(true);
        awardPoints({
          total: scoreAward.total,
          title: `${CRICKET_MODES[activeCricketMode].shortLabel} Match Won!`,
          breakdown: scoreAward.breakdown,
          size: 'major',
        });

        window.setTimeout(() => {
          haptics.win();
          soundEngine.playWin();
          setShowReveal(true);
        }, 900);
      } else if (nextStatus === 'lost') {
        recordWinOutcome(false);
        const lossAward = calculateClassicRoundPoints({
          difficulty,
          mode,
          won: false,
          attempts: nextGuessIds.length,
          elapsedSeconds: 999,
          streakCount: 0,
          usedLifeline: Boolean(activeRound.lifelineClue),
        });
        awardPoints({
          total: lossAward.total,
          title: 'Match Complete',
          breakdown: lossAward.breakdown,
          size: 'mini',
        });
        window.setTimeout(() => {
          haptics.loss();
          soundEngine.playLoss();
          setShowReveal(true);
        }, 780);
      } else {
        // Immediate mini points animation on every submitted guess!
        awardPoints({
          total: calculateGuessTilePoints(ev),
          title: 'Guess Points',
          size: 'mini',
        });
      }
    },
    [
      activeRound,
      activeCricketMode,
      archiveSlotKey,
      awardPoints,
      dateKey,
      difficulty,
      finalizeRoundStats,
      mode,
      persistAndSave,
      recordWinOutcome,
      showToast,
      targetPlayer,
    ],
  );

  const handleUseLifelineClue = useCallback(() => {
    if (activeRound.status !== 'playing') return;
    if (activeRound.lifelineClue || evaluations.length < 1) return;

    const clue = generateCareerLifelineClue(targetPlayer, evaluations);
    haptics.clue();
    soundEngine.playSelect();

    if (mode === 'daily' && archiveSlotKey) {
      setArchiveRounds((prev) => ({
        ...prev,
        [archiveSlotKey]: {
          targetId: activeRound.targetId,
          guessIds: activeRound.guessIds,
          status: activeRound.status,
          bonusUsed: activeRound.bonusUsed,
          bonusClue: activeRound.bonusClue,
          lifelineClue: clue,
        },
      }));
    } else if (mode === 'daily') {
      persistAndSave((prev) => ({
        ...prev,
        dailyByMode: {
          ...prev.dailyByMode,
          [activeCricketMode]: {
            ...prev.dailyByMode[activeCricketMode],
            [difficulty]: {
              dateKey,
              targetId: activeRound.targetId,
              guessIds: activeRound.guessIds,
              status: activeRound.status,
              bonusUsed: activeRound.bonusUsed,
              bonusClue: activeRound.bonusClue,
              lifelineClue: clue,
            },
          },
        },
      }));
    } else {
      setEndlessRounds((prev) => ({
        ...prev,
        [activeCricketMode]: {
          ...prev[activeCricketMode],
          [difficulty]: {
            ...prev[activeCricketMode][difficulty],
            lifelineClue: clue,
          },
        },
      }));
    }
    showToast('Career clue revealed');
  }, [
    activeRound,
    activeCricketMode,
    archiveSlotKey,
    dateKey,
    difficulty,
    evaluations,
    mode,
    persistAndSave,
    showToast,
    targetPlayer,
  ]);

  const handleUseBonusChance = useCallback(async () => {
    if (activeRound.status !== 'needs_bonus_decision' || isRequestingBonus) return;
    setIsRequestingBonus(true);
    try {
      const reward = await adapter.rewardProvider.requestReward('extra_ball');
      if (!reward.granted) return;

      const clue = generateBonusClue(targetPlayer, evaluations);
      haptics.clue();
      soundEngine.playSelect();

      if (mode === 'daily' && archiveSlotKey) {
        setArchiveRounds((prev) => ({
          ...prev,
          [archiveSlotKey]: {
            targetId: activeRound.targetId,
            guessIds: activeRound.guessIds,
            status: 'playing',
            bonusUsed: true,
            bonusClue: clue,
            lifelineClue: activeRound.lifelineClue ?? null,
          },
        }));
      } else if (mode === 'daily') {
        persistAndSave((prev) => ({
          ...prev,
          dailyByMode: {
            ...prev.dailyByMode,
            [activeCricketMode]: {
              ...prev.dailyByMode[activeCricketMode],
              [difficulty]: {
                dateKey,
                targetId: activeRound.targetId,
                guessIds: activeRound.guessIds,
                status: 'playing',
                bonusUsed: true,
                bonusClue: clue,
                lifelineClue: activeRound.lifelineClue ?? null,
              },
            },
          },
        }));
      } else {
        setEndlessRounds((prev) => ({
          ...prev,
          [activeCricketMode]: {
            ...prev[activeCricketMode],
            [difficulty]: {
              ...prev[activeCricketMode][difficulty],
              status: 'playing',
              bonusUsed: true,
              bonusClue: clue,
            },
          },
        }));
      }
      showToast('Extra Ball unlocked');
    } finally {
      setIsRequestingBonus(false);
    }
  }, [
    activeRound,
    activeCricketMode,
    adapter.rewardProvider,
    archiveSlotKey,
    dateKey,
    difficulty,
    evaluations,
    isRequestingBonus,
    mode,
    persistAndSave,
    showToast,
    targetPlayer,
  ]);

  const handleRevealAfterSix = useCallback(() => {
    if (activeRound.status !== 'needs_bonus_decision') return;
    haptics.loss();
    soundEngine.playLoss();

    if (mode === 'daily' && archiveSlotKey) {
      setArchiveRounds((prev) => ({
        ...prev,
        [archiveSlotKey]: {
          targetId: activeRound.targetId,
          guessIds: activeRound.guessIds,
          status: 'lost',
          bonusUsed: false,
          bonusClue: null,
          lifelineClue: activeRound.lifelineClue ?? null,
        },
      }));
      setCompletedArchiveDates((prev) => ({...prev, [archiveSlotKey]: 'lost'}));
    } else if (mode === 'daily') {
      persistAndSave((prev) => {
        const updatedSlot: DailySlotState = {
          dateKey,
          targetId: activeRound.targetId,
          guessIds: activeRound.guessIds,
          status: 'lost',
          bonusUsed: false,
          bonusClue: null,
          lifelineClue: activeRound.lifelineClue ?? null,
        };
        return finalizeRoundStats(
          {
            ...prev,
            dailyByMode: {
              ...prev.dailyByMode,
              [activeCricketMode]: {
                ...prev.dailyByMode[activeCricketMode],
                [difficulty]: updatedSlot,
              },
            },
          },
          activeCricketMode,
          'daily',
          false,
          activeRound.guessIds.length,
        );
      });
    } else {
      setEndlessRounds((prev) => ({
        ...prev,
        [activeCricketMode]: {
          ...prev[activeCricketMode],
          [difficulty]: {...prev[activeCricketMode][difficulty], status: 'lost'},
        },
      }));
      persistAndSave((prev) =>
        finalizeRoundStats(prev, activeCricketMode, 'endless', false, activeRound.guessIds.length),
      );
    }
    recordWinOutcome(false);
    setShowReveal(true);
  }, [
    activeRound,
    activeCricketMode,
    archiveSlotKey,
    dateKey,
    difficulty,
    finalizeRoundStats,
    mode,
    persistAndSave,
    recordWinOutcome,
  ]);

  const handleSelectCricketMode = useCallback(
    (nextMode: CricketModeId) => {
      persistAndSave((prev) => ({...prev, activeCricketMode: nextMode}));
      setArchiveDateKey(null);
      setShowReveal(false);
      setScreen('play');
    },
    [persistAndSave],
  );

  const handleStartNextEndless = useCallback(
    (targetDiff: Difficulty = difficulty) => {
      const updatedRecent = [
        ...recentEndlessByMode.current[activeCricketMode],
        activeRound.targetId,
      ].slice(-25);
      recentEndlessByMode.current[activeCricketMode] = updatedRecent;

      setEndlessRounds((prev) => ({
        ...prev,
        [activeCricketMode]: {
          ...prev[activeCricketMode],
          [targetDiff]: createEndlessRound(targetDiff, activeCricketMode, updatedRecent),
        },
      }));
      setArchiveDateKey(null);
      setMode('endless');
      setShowReveal(false);
    },
    [activeCricketMode, activeRound.targetId, difficulty],
  );

  const handleSwitchDifficulty = useCallback(
    (nextDiff: Difficulty) => {
      if (nextDiff === difficulty) return;
      persistAndSave((prev) => ({...prev, difficulty: nextDiff}));
      setShowReveal(false);
    },
    [difficulty, persistAndSave],
  );

  const handleSelectArchiveDate = useCallback(
    (selectedDateKey: string) => {
      const slotKey = `${activeCricketMode}:${selectedDateKey}:${difficulty}`;
      setArchiveRounds((prev) =>
        prev[slotKey]
          ? prev
          : {...prev, [slotKey]: createDailyRound(selectedDateKey, difficulty, activeCricketMode)},
      );
      setArchiveDateKey(selectedDateKey);
      setMode('daily');
      setScreen('play');
      setShowReveal(false);
    },
    [activeCricketMode, difficulty],
  );

  const handleChangeArchiveMode = useCallback(
    (nextMode: CricketModeId) => {
      persistAndSave((prev) => ({...prev, activeCricketMode: nextMode}));
      setArchiveDateKey(null);
    },
    [persistAndSave],
  );

  const handleReturnToToday = useCallback(() => {
    setArchiveDateKey(null);
    setMode('daily');
    setScreen('play');
    setShowReveal(false);
  }, []);

  const handleNavigate = useCallback(
    (
      nextScreen:
        | 'modes'
        | 'play'
        | 'cards'
        | 'stats'
        | 'archive'
        | 'records'
        | 'h2h'
        | 'speed'
        | 'mystery'
        | 'legend',
    ) => {
      setShowRules(false);
      setShowReveal(false);
      setScreen(nextScreen);
      window.scrollTo({top: 0, behavior: 'auto'});
    },
    [],
  );

  const handleCopyTextWithToast = useCallback(
    async (text: string, toastMsg = 'Copied to clipboard') => {
      const ok = await adapter.copyText(text);
      if (ok) {
        showToast(toastMsg);
      } else {
        showToast('Unable to copy');
      }
      return ok;
    },
    [adapter, showToast],
  );

  const handleQuickPointPop = useCallback(
    (points: number, title: string) => {
      awardPoints({total: points, title, size: 'mini'});
    },
    [awardPoints],
  );

  const handleCompleteSpeedRound = useCallback(
    ({solvedIds, bestStreak}: {solvedIds: string[]; bestStreak: number}) => {
      const existingSet = new Set(progressionRef.current.collectedIds);
      const newCardsCount = solvedIds.filter((id) => !existingSet.has(id)).length;

      setProgression((prev) => {
        const withCards = addCollectedCricketers(prev, solvedIds, dateKey);
        return {
          ...withCards,
          speedStats: {
            roundsPlayed: prev.speedStats.roundsPlayed + 1,
            bestScore: Math.max(prev.speedStats.bestScore, solvedIds.length),
            bestStreak: Math.max(prev.speedStats.bestStreak, bestStreak),
            totalSolved: prev.speedStats.totalSolved + solvedIds.length,
          },
        };
      });

      const breakdown: PointBreakdownItem[] = [];
      let bonusTotal = 0;
      if (solvedIds.length === 0) {
        breakdown.push({label: 'Speed Blitz Played', points: 25});
        bonusTotal += 25;
      } else {
        if (bestStreak >= 2) {
          const comboPts = bestStreak * 30;
          breakdown.push({label: `${bestStreak}x Combo Bonus`, points: comboPts});
          bonusTotal += comboPts;
        }
        if (newCardsCount > 0) {
          const cardPts = newCardsCount * 50;
          breakdown.push({label: `${newCardsCount} New Cards`, points: cardPts});
          bonusTotal += cardPts;
        }
        breakdown.push({label: 'Blitz Completion', points: 40});
        bonusTotal += 40;
      }
      if (bestStreak >= 3) {
        recordWinOutcome(true);
      }
      awardPoints({
        total: bonusTotal,
        title: `60s Blitz Bonus (${solvedIds.length} Solved!)`,
        breakdown,
        size: 'major',
      });
    },
    [awardPoints, dateKey, recordWinOutcome],
  );

  const handleUpdateMysterySlot = useCallback((slot: MysteryDailySlot) => {
    setProgression((prev) => ({...prev, mysteryDaily: slot}));
  }, []);

  const handleCompleteMystery = useCallback(
    ({
      won,
      targetId,
      attempts,
      cluesUsed,
      elapsedSeconds,
    }: {
      won: boolean;
      targetId: string;
      attempts: number;
      cluesUsed: number;
      elapsedSeconds: number;
    }) => {
      const isNewCard = won && !progressionRef.current.collectedIds.includes(targetId);
      setProgression((prev) => {
        let next = won ? addCollectedCricketers(prev, [targetId], dateKey) : prev;
        if (won && attempts === 1) {
          next = {...next, oneGuessWins: next.oneGuessWins + 1};
        }
        const ms = next.mysteryStats;
        const yesterday = getPreviousIstDateKey(dateKey);
        const nextStreak = won
          ? ms.lastWinDate === yesterday
            ? ms.currentStreak + 1
            : ms.lastWinDate === dateKey
              ? ms.currentStreak
              : 1
          : 0;
        return {
          ...next,
          mysteryStats: {
            played: ms.played + 1,
            won: ms.won + (won ? 1 : 0),
            currentStreak: nextStreak,
            bestStreak: Math.max(ms.bestStreak, nextStreak),
            lastWinDate: won ? dateKey : ms.lastWinDate,
          },
        };
      });

      recordWinOutcome(won);
      const pts = calculateMysteryRoundPoints({won, attempts, cluesUsed, elapsedSeconds});
      if (isNewCard) {
        pts.breakdown.push({label: 'New Card Collected', points: 50});
        pts.total += 50;
      }
      awardPoints({
        total: pts.total,
        title: won ? 'Daily Mystery Solved!' : 'Daily Mystery Attempt',
        breakdown: pts.breakdown,
        size: won ? 'major' : 'mini',
      });
    },
    [awardPoints, dateKey, recordWinOutcome],
  );

  const handleCompleteLegendRound = useCallback(
    ({
      won,
      targetId,
      attempts,
      elapsedSeconds,
    }: {
      won: boolean;
      targetId: string;
      attempts: number;
      elapsedSeconds: number;
    }) => {
      const isNewCard = won && !progressionRef.current.collectedIds.includes(targetId);
      const nextStreak = won ? progressionRef.current.legendStats.currentStreak + 1 : 0;

      setProgression((prev) => {
        let next = won ? addCollectedCricketers(prev, [targetId], dateKey) : prev;
        if (won && attempts === 1) {
          next = {...next, oneGuessWins: next.oneGuessWins + 1};
        }
        const ls = next.legendStats;
        const updatedStreak = won ? ls.currentStreak + 1 : 0;
        return {
          ...next,
          legendStats: {
            played: ls.played + 1,
            won: ls.won + (won ? 1 : 0),
            currentStreak: updatedStreak,
            bestStreak: Math.max(ls.bestStreak, updatedStreak),
          },
        };
      });

      recordWinOutcome(won);
      const pts = calculateLegendRoundPoints({
        won,
        attempts,
        elapsedSeconds,
        streak: nextStreak,
      });
      if (isNewCard) {
        pts.breakdown.push({label: 'Legend Card Collected', points: 50});
        pts.total += 50;
      }
      awardPoints({
        total: pts.total,
        title: won ? 'Hall of Fame Victory!' : 'Legend Attempt',
        breakdown: pts.breakdown,
        size: won ? 'major' : 'mini',
      });
    },
    [awardPoints, dateKey, recordWinOutcome],
  );

  const handleRecordH2HCreated = useCallback(() => {
    setProgression((prev) => ({
      ...prev,
      h2hStats: {...prev.h2hStats, created: prev.h2hStats.created + 1},
    }));
    awardPoints({
      total: 40,
      title: 'Challenge Created',
      breakdown: [{label: 'Friend Duel Sent', points: 40}],
      size: 'mini',
    });
  }, [awardPoints]);

  const handleRecordH2HResult = useCallback(
    ({
      targetId,
      won,
      tied,
      attempts,
    }: {
      targetId: string;
      won: boolean;
      tied: boolean;
      attempts: number;
    }) => {
      const isNewCard = (won || tied) && !progressionRef.current.collectedIds.includes(targetId);
      setProgression((prev) => {
        let next = won || tied ? addCollectedCricketers(prev, [targetId], dateKey) : prev;
        if (won && attempts === 1) {
          next = {...next, oneGuessWins: next.oneGuessWins + 1};
        }
        return {
          ...next,
          h2hStats: {
            ...next.h2hStats,
            played: next.h2hStats.played + 1,
            won: next.h2hStats.won + (won ? 1 : 0),
            tied: next.h2hStats.tied + (tied ? 1 : 0),
          },
        };
      });

      if (won) recordWinOutcome(true);
      else if (!tied) recordWinOutcome(false);

      const pts = calculateH2HPoints({won, tied, attempts});
      if (isNewCard) {
        pts.breakdown.push({label: 'New Card Collected', points: 50});
        pts.total += 50;
      }
      awardPoints({
        total: pts.total,
        title: won ? 'Head-to-Head Win!' : tied ? 'Super Over Tie!' : 'Duel Complete',
        breakdown: pts.breakdown,
        size: won || tied ? 'major' : 'mini',
      });
    },
    [awardPoints, dateKey, recordWinOutcome],
  );

  const handleSelectFavoritePlayer = useCallback((playerId: string | null) => {
    setProgression((prev) => ({
      ...prev,
      favoritePlayerId: playerId,
      hasChosenFavorite: true,
    }));
    setShowFavoritePicker(false);
  }, []);

  const dailyMysteryThemeTitle = useMemo(
    () => getDailyMysteryChallenge(ALL_PLAYERS, dateKey).theme.title,
    [dateKey],
  );

  const handleAudioToggle = useCallback(() => {
    const next = toggleWebAudio();
    setAudioEnabled(next);
    soundEngine.setEnabled(next);
  }, []);

  const isRoundFinished = activeRound.status === 'won' || activeRound.status === 'lost';
  const activeStreak =
    mode === 'daily' ? activeModeStats.currentDailyStreak : activeModeStats.endlessCurrentStreak;

  const handleQuickShareSummary = useCallback(async () => {
    haptics.tap();
    const summaryText = buildMatchSummaryText({
      cricketMode: activeCricketMode,
      mode,
      dateKey: activeDateKey,
      isArchive: isPlayingArchive,
      difficulty,
      status: activeRound.status,
      bonusUsed: activeRound.bonusUsed,
      usedLifeline: Boolean(activeRound.lifelineClue),
      streakCount: activeStreak,
      evaluations,
    });
    const ok = await adapter.copyText(summaryText);
    if (ok) {
      showToast('Match summary copied');
    } else {
      showToast('Unable to copy summary');
    }
    return ok;
  }, [
    activeCricketMode,
    activeDateKey,
    activeRound.bonusUsed,
    activeRound.lifelineClue,
    activeRound.status,
    activeStreak,
    adapter,
    difficulty,
    evaluations,
    isPlayingArchive,
    mode,
    showToast,
  ]);

  const powerplayActive = isPowerplayActive(progression.powerplayStreak);
  const loginStreakIgnited = progression.loginStreak.current >= 3;
  const headerFlameIgnited = powerplayActive || loginStreakIgnited;

  return (
    <div
      data-pitch-theme={progression.equippedThemeId}
      className="pitch-theme-surface relative min-h-dvh flex flex-col text-[#14121D] dark:text-[#F8F4E6] transition-colors"
    >
      {/* Subtle bottom-right pop geometric sparkle accent on Desktop */}
      <svg
        viewBox="0 0 180 180"
        className="hidden lg:block pointer-events-none select-none fixed right-6 bottom-6 w-24 h-24 z-0 opacity-85 dark:opacity-25"
        aria-hidden="true"
      >
        <path
          d="M110 22 C112 68 112 68 158 70 C112 72 112 72 110 118 C108 72 108 72 62 70 C108 68 108 68 110 22 Z"
          fill="#FFE44D"
          stroke="#14121D"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M46 112 C47 132 47 132 67 133 C47 134 47 134 46 154 C45 134 45 134 25 133 C45 132 45 132 46 112 Z"
          fill="#FF76B8"
          stroke="#14121D"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>

      {/* Responsive Header across Desktop, Tablet, and Mobile */}
      <header className="sticky top-0 z-30 h-14 sm:h-[62px] bg-white dark:bg-[#1B1528] border-b-2 border-[#14121D] dark:border-[#463A66]">
        <div className="max-w-[920px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-2">
          {/* Brand Logo — returns to Mode Selection */}
          <button
            type="button"
            onClick={() => handleNavigate('modes')}
            className="flex items-center gap-2.5 shrink-0 text-left focus:outline-none"
          >
            <svg viewBox="0 0 30 30" className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" aria-hidden="true">
              <circle cx="15" cy="15" r="13" fill="#2553E8" stroke="#14121D" strokeWidth="2.2" />
              <path
                d="M10 6.5 C13.6 11.5, 13.6 18.5, 10 23.5"
                stroke="#FFE44D"
                strokeWidth="1.9"
                strokeDasharray="2.4 2"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d="M20 6.5 C16.4 11.5, 16.4 18.5, 20 23.5"
                stroke="#FFE44D"
                strokeWidth="1.9"
                strokeDasharray="2.4 2"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-[family-name:var(--font-display)] text-[20px] sm:text-[23px] font-extrabold tracking-[-0.03em] whitespace-nowrap">
              <span className="text-[#14121D] dark:text-[#FFF3C4]">Cricket</span>{' '}
              <span className="text-[#2553E8] dark:text-[#FFE44D]">Wordle</span>
            </span>
          </button>

          {/* Center Navigation Tabs (Desktop & Tablet) */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            <button
              type="button"
              aria-current={screen === 'modes' ? 'page' : undefined}
              onClick={() => handleNavigate('modes')}
              className={`px-2.5 py-1.5 rounded-xl text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                screen === 'modes'
                  ? 'bg-[#FFE44D] text-[#14121D] font-bold border-2 border-[#14121D] shadow-[2px_2px_0_#14121D]'
                  : 'font-semibold text-[#14121D] dark:text-[#E5DEF2] border-2 border-transparent hover:bg-[#FFF3C4] dark:hover:bg-[#27203A]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Modes</span>
            </button>

            <button
              type="button"
              aria-current={screen === 'play' ? 'page' : undefined}
              onClick={() => handleNavigate('play')}
              className={`px-3 py-1.5 rounded-xl text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                screen === 'play'
                  ? 'bg-[#FFE44D] text-[#14121D] font-bold border-2 border-[#14121D] shadow-[2px_2px_0_#14121D]'
                  : 'font-semibold text-[#14121D] dark:text-[#E5DEF2] border-2 border-transparent hover:bg-[#FFF3C4] dark:hover:bg-[#27203A]'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play</span>
            </button>

            <button
              type="button"
              aria-current={screen === 'cards' ? 'page' : undefined}
              onClick={() => handleNavigate('cards')}
              className={`px-2.5 py-1.5 rounded-xl text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                screen === 'cards'
                  ? 'bg-[#FFE44D] text-[#14121D] font-bold border-2 border-[#14121D] shadow-[2px_2px_0_#14121D]'
                  : 'font-semibold text-[#14121D] dark:text-[#E5DEF2] border-2 border-transparent hover:bg-[#FFF3C4] dark:hover:bg-[#27203A]'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Cards</span>
            </button>

            <button
              type="button"
              aria-current={screen === 'stats' ? 'page' : undefined}
              onClick={() => handleNavigate('stats')}
              className={`px-2.5 py-1.5 rounded-xl text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                screen === 'stats'
                  ? 'bg-[#FFE44D] text-[#14121D] font-bold border-2 border-[#14121D] shadow-[2px_2px_0_#14121D]'
                  : 'font-semibold text-[#14121D] dark:text-[#E5DEF2] border-2 border-transparent hover:bg-[#FFF3C4] dark:hover:bg-[#27203A]'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Stats</span>
            </button>

            <button
              type="button"
              aria-current={screen === 'archive' ? 'page' : undefined}
              onClick={() => handleNavigate('archive')}
              className={`px-2.5 py-1.5 rounded-xl text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                screen === 'archive'
                  ? 'bg-[#FFE44D] text-[#14121D] font-bold border-2 border-[#14121D] shadow-[2px_2px_0_#14121D]'
                  : 'font-semibold text-[#14121D] dark:text-[#E5DEF2] border-2 border-transparent hover:bg-[#FFF3C4] dark:hover:bg-[#27203A]'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Archive</span>
            </button>

            <button
              type="button"
              aria-current={screen === 'records' ? 'page' : undefined}
              onClick={() => handleNavigate('records')}
              className={`px-2.5 py-1.5 rounded-xl text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                screen === 'records'
                  ? 'bg-[#FFE44D] text-[#14121D] font-bold border-2 border-[#14121D] shadow-[2px_2px_0_#14121D]'
                  : 'font-semibold text-[#14121D] dark:text-[#E5DEF2] border-2 border-transparent hover:bg-[#FFF3C4] dark:hover:bg-[#27203A]'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>Records</span>
            </button>
          </nav>

          {/* Right Utility Controls + Clickable Fan Points Pill */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              key={pointsBumpKey}
              type="button"
              onClick={() => {
                haptics.tap();
                setShowFanRank(true);
              }}
              title="Open Fan Rank, Fan Card & Pitch Themes"
              className={`animate-points-bump min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-transform active:translate-y-0.5 ${
                powerplayActive
                  ? 'ring-2 ring-[#FF5A1F] ring-offset-1'
                  : loginStreakIgnited
                    ? 'ring-2 ring-[#FF8A00]/80'
                    : ''
              }`}
            >
              {headerFlameIgnited ? (
                <IgnitedFlameIcon ignited size="xs" />
              ) : (
                <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
              )}
              <span className="tabular-nums">{formatPoints(progression.fanPoints)}</span>
              <span className="hidden sm:inline max-w-[90px] truncate">
                {getCurrencyLabel(favoritePlayer, true)}
              </span>
              {powerplayActive && (
                <span className="px-1 py-0.5 rounded bg-[#2553E8] text-white text-[9px] font-extrabold leading-none">
                  2X
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              aria-label="How to play"
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-[#14121D] dark:text-[#F8F4E6] hover:bg-[#FFF3C4] dark:hover:bg-[#27203A] border-2 border-transparent hover:border-[#14121D] dark:hover:border-[#463A66] transition-colors"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-[#14121D] dark:text-[#FFE44D] hover:bg-[#FFF3C4] dark:hover:bg-[#27203A] border-2 border-transparent hover:border-[#14121D] dark:hover:border-[#463A66] transition-colors"
            >
              {theme === 'light' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            {adapter.showInAppAudioToggle && (
              <button
                type="button"
                onClick={handleAudioToggle}
                aria-label={audioEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-[#14121D] dark:text-[#F8F4E6] hover:bg-[#FFF3C4] dark:hover:bg-[#27203A] border-2 border-transparent hover:border-[#14121D] dark:hover:border-[#463A66] transition-colors"
              >
                {audioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Container */}
      <main className="relative z-10 flex-1 w-full max-w-[780px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-10">
        {/* Compact Mobile Section Navigation (non-sticky so header stays minimal) */}
        <nav
          aria-label="Mobile section navigation"
          className="md:hidden mb-4 grid grid-cols-6 gap-1 p-1.5 bg-white dark:bg-[#27203A] rounded-2xl pop-card-sm"
        >
          {(
            [
              {id: 'modes', label: 'Modes', Icon: LayoutGrid},
              {id: 'play', label: 'Play', Icon: Play},
              {id: 'cards', label: 'Cards', Icon: Layers},
              {id: 'stats', label: 'Stats', Icon: BarChart3},
              {id: 'archive', label: 'Archive', Icon: Calendar},
              {id: 'records', label: 'Badges', Icon: Trophy},
            ] as const
          ).map(({id, label, Icon}) => {
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNavigate(id)}
                className={`min-h-[40px] px-0.5 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D]'
                    : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${id === 'play' ? 'fill-current' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {screen === 'modes' ? (
          <ModeSelectionScreen
            dateKey={dateKey}
            istCountdown={istCountdown}
            difficulty={difficulty}
            poolCounts={activePoolCounts}
            dailyByMode={persisted.dailyByMode}
            statsByMode={persisted.statsByMode}
            progression={progression}
            favoritePlayer={favoritePlayer}
            totalPlayersCount={ALL_PLAYERS.length}
            dailyMysteryThemeTitle={dailyMysteryThemeTitle}
            onSelectMode={handleSelectCricketMode}
            onOpenSpecialMode={(special) => handleNavigate(special)}
            onOpenCollection={() => handleNavigate('cards')}
            onOpenAchievements={() => handleNavigate('records')}
            onOpenFanRank={() => {
              haptics.tap();
              setShowFanRank(true);
            }}
            onOpenLoginStreak={() => {
              haptics.tap();
              setShowLoginStreak(true);
            }}
            onChangeDifficulty={handleSwitchDifficulty}
            onOpenStats={() => handleNavigate('stats')}
          />
        ) : screen === 'cards' ? (
          <CollectionView
            allPlayers={ALL_PLAYERS}
            collectedIds={progression.collectedIds}
            collectedAt={progression.collectedAt}
            onBackToModes={() => handleNavigate('modes')}
          />
        ) : screen === 'h2h' ? (
          <HeadToHeadView
            allPlayers={ALL_PLAYERS}
            playerMap={PLAYER_MAP}
            modePools={MODE_POOLS}
            h2hStats={progression.h2hStats}
            initialChallenge={pendingH2H}
            isYouTubePlayables={adapter.isYouTubePlayables}
            onClearInitialChallenge={() => setPendingH2H(null)}
            onRecordH2HCreated={handleRecordH2HCreated}
            onRecordH2HResult={handleRecordH2HResult}
            onQuickPointPop={handleQuickPointPop}
            onCopyText={handleCopyTextWithToast}
            onBackToModes={() => handleNavigate('modes')}
          />
        ) : screen === 'speed' ? (
          <SpeedRoundView
            modePools={MODE_POOLS}
            easyPool={EASY_ALL_PLAYERS}
            speedStats={progression.speedStats}
            onCompleteSpeedRound={handleCompleteSpeedRound}
            onQuickPointPop={handleQuickPointPop}
            onCopyText={handleCopyTextWithToast}
            onBackToModes={() => handleNavigate('modes')}
          />
        ) : screen === 'mystery' ? (
          <MysteryPlayerView
            allPlayers={ALL_PLAYERS}
            playerMap={PLAYER_MAP}
            dateKey={dateKey}
            istCountdown={istCountdown}
            mysteryDaily={progression.mysteryDaily}
            mysteryStats={progression.mysteryStats}
            onUpdateMysterySlot={handleUpdateMysterySlot}
            onCompleteMystery={handleCompleteMystery}
            onQuickPointPop={handleQuickPointPop}
            onCopyText={handleCopyTextWithToast}
            onBackToModes={() => handleNavigate('modes')}
          />
        ) : screen === 'legend' ? (
          <LegendModeView
            allPlayers={ALL_PLAYERS}
            playerMap={PLAYER_MAP}
            legendStats={progression.legendStats}
            onCompleteLegendRound={handleCompleteLegendRound}
            onQuickPointPop={handleQuickPointPop}
            onCopyText={handleCopyTextWithToast}
            onBackToModes={() => handleNavigate('modes')}
          />
        ) : screen === 'stats' ? (
          <StatsView
            statsByMode={persisted.statsByMode}
            initialTab="overall"
            istCountdown={istCountdown}
            onPlayMode={handleSelectCricketMode}
            onBackToPlay={() => handleNavigate('play')}
          />
        ) : screen === 'archive' ? (
          <ArchiveView
            cricketMode={activeCricketMode}
            todayDateKey={dateKey}
            activeArchiveDate={archiveDateKey}
            difficulty={difficulty}
            completedArchiveDates={completedArchiveDates}
            onChangeCricketMode={handleChangeArchiveMode}
            onChangeDifficulty={handleSwitchDifficulty}
            onSelectDate={handleSelectArchiveDate}
            onReturnToToday={handleReturnToToday}
            onBackToPlay={() => handleNavigate('play')}
          />
        ) : screen === 'records' ? (
          <RecordsView
            statsByMode={persisted.statsByMode}
            progression={progression}
            allPlayers={ALL_PLAYERS}
            initialTab="overall"
            onPlayMode={handleSelectCricketMode}
            onBackToPlay={() => handleNavigate('play')}
          />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Active Mode Quick-Switcher Bar */}
            <div className="flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setScreen('modes')}
                className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-white dark:bg-[#27203A] pop-btn text-xs sm:text-sm font-bold text-[#14121D] dark:text-[#F8F4E6] inline-flex items-center gap-1.5 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Modes</span>
              </button>

              <div
                role="tablist"
                aria-label="Cricket mode switcher"
                className="flex-1 sm:flex-initial inline-grid grid-cols-4 gap-1 p-1 bg-white dark:bg-[#27203A] rounded-xl pop-card-sm"
              >
                {CRICKET_MODE_ORDER.map((m) => {
                  const isActive = activeCricketMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectCricketMode(m)}
                      className={`min-h-[32px] px-2 sm:px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                        isActive
                          ? `${CRICKET_MODES[m].accentBg} border-2 border-[#14121D]`
                          : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
                      }`}
                    >
                      <img
                        src={CRICKET_MODES[m].iconSrc}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className={`hidden sm:inline-block w-3.5 h-3.5 object-contain select-none pointer-events-none shrink-0 ${
                          isActive ? 'mix-blend-multiply' : 'opacity-75 dark:invert dark:opacity-85'
                        }`}
                      />
                      <span>{CRICKET_MODES[m].shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daily/Endless & 3-Tier Difficulty (Starter / Mid Watcher / Ball Knower) Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div
                role="tablist"
                aria-label="Session type"
                className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-white dark:bg-[#27203A] rounded-xl pop-card-sm"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'daily'}
                  onClick={() => {
                    setArchiveDateKey(null);
                    setMode('daily');
                    setShowReveal(false);
                  }}
                  className={`min-h-[34px] sm:min-h-[36px] px-3.5 sm:px-5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'daily'
                      ? 'bg-[#2553E8] text-white border-2 border-[#14121D]'
                      : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
                  }`}
                >
                  Daily
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'endless'}
                  onClick={() => {
                    setMode('endless');
                    setShowReveal(false);
                  }}
                  className={`min-h-[34px] sm:min-h-[36px] px-3.5 sm:px-5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'endless'
                      ? 'bg-[#2553E8] text-white border-2 border-[#14121D]'
                      : 'text-[#4B465E] dark:text-[#C5BCD9] border-2 border-transparent hover:text-[#14121D] dark:hover:text-white'
                  }`}
                >
                  Endless
                </button>
              </div>

              <div
                role="tablist"
                aria-label="Difficulty"
                className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-white dark:bg-[#27203A] rounded-xl pop-card-sm"
              >
                {DIFFICULTY_ORDER.map((tier) => {
                  const active = difficulty === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSwitchDifficulty(tier)}
                      className={`min-h-[34px] sm:min-h-[36px] px-2 sm:px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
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

            {/* Archive return bar */}
            {isPlayingArchive && (
              <div className="px-4 py-2.5 rounded-2xl bg-[#E5F6FF] dark:bg-[#27203A] pop-card-sm flex items-center justify-between gap-3 text-xs sm:text-sm">
                <span className="font-bold text-[#14121D] dark:text-[#7BD7FF]">
                  Replaying {CRICKET_MODES[activeCricketMode].shortLabel} archive ({activeDateKey})
                </span>
                <button
                  type="button"
                  onClick={handleReturnToToday}
                  className="font-bold text-[#2553E8] dark:text-[#FFE44D] hover:underline whitespace-nowrap"
                >
                  Back to today
                </button>
              </div>
            )}

            {/* Active Powerplay Over 2x / 3+ Day Flame Streak Banner */}
            {(powerplayActive || loginStreakIgnited) && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setShowLoginStreak(true);
                }}
                className={`relative overflow-hidden w-full px-4 py-2 rounded-2xl border-2 border-[#14121D] shadow-[3px_3px_0_#14121D] flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold text-[#14121D] ${
                  powerplayActive
                    ? 'animate-powerplay-glow animate-flame-card-ignite bg-gradient-to-r from-[#FFE44D] via-[#FFD84D] to-[#FFB84D]'
                    : 'animate-flame-card-ignite bg-gradient-to-r from-[#FFF3C4] via-[#FFE6A3] to-[#FFD89B]'
                }`}
              >
                <FlameEmbers active />
                <span className="relative z-10 inline-flex items-center gap-2 min-w-0 truncate">
                  <IgnitedFlameIcon ignited size="sm" />
                  <span className="truncate">
                    {powerplayActive
                      ? 'POWERPLAY OVER ACTIVE · 2X FAN POINTS!'
                      : `DAY ${progression.loginStreak.current} FLAME STREAK · ${getLoginStreakMultiplier(progression.loginStreak.current)}X POINTS`}
                  </span>
                </span>
                <span className="relative z-10 px-2 py-0.5 rounded-lg bg-[#2553E8] text-white text-[10px] font-extrabold tabular-nums shrink-0">
                  {powerplayActive
                    ? `${progression.powerplayStreak}W Streak`
                    : `${progression.powerplayStreak}/${POWERPLAY_THRESHOLD} Powerplay`}
                </span>
              </button>
            )}

            {/* Hero Stadium Banner */}
            <MysteryPlayerCard
              cricketMode={activeCricketMode}
              mode={mode}
              difficulty={difficulty}
              dateKey={activeDateKey}
              isArchive={isPlayingArchive}
              evaluations={evaluations}
              maxGuesses={maxGuesses}
              status={activeRound.status}
              targetPlayer={targetPlayer}
              bonusClue={activeRound.bonusClue}
              lifelineClue={activeRound.lifelineClue ?? null}
              canUseLifeline={
                activeRound.status === 'playing' &&
                evaluations.length >= 1 &&
                !activeRound.lifelineClue
              }
              onUseLifeline={handleUseLifelineClue}
              onQuickShare={handleQuickShareSummary}
              streakCount={activeStreak}
            />

            {/* Strict Mode-Isolated Search Input + Quick Open */}
            {!isRoundFinished && activeRound.status !== 'needs_bonus_decision' && (
              <PlayerSearchInput
                cricketMode={activeCricketMode}
                players={activeModePool}
                excludedIds={excludedIds}
                disabled={activeRound.status !== 'playing'}
                guessNumber={Math.min(maxGuesses, evaluations.length + 1)}
                maxGuesses={maxGuesses}
                showStarterHints={evaluations.length === 0}
                roundKey={`${activeCricketMode}-${mode}-${difficulty}-${activeDateKey}-${activeRound.targetId}`}
                onSelectPlayer={handleSelectPlayer}
              />
            )}

            {/* Out-of-6-guesses Extra Ball Decision Card */}
            {activeRound.status === 'needs_bonus_decision' && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF7CC] dark:bg-[#27203A] pop-card">
                <h2 className="text-base font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
                  All 6 attempts used
                </h2>
                <p className="text-xs sm:text-sm text-[#4B465E] dark:text-[#C5BCD9] mt-1">
                  {adapter.rewardProvider.sublabel}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={isRequestingBonus}
                    onClick={() => void handleUseBonusChance()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 pop-btn whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{adapter.rewardProvider.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealAfterSix}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#342B4D] hover:bg-[#FAF6E8] dark:hover:bg-[#3F345C] text-[#14121D] dark:text-white font-bold text-xs sm:text-sm pop-btn whitespace-nowrap"
                  >
                    Reveal player
                  </button>
                </div>
              </div>
            )}

            {/* Round Finished Action Bar */}
            {isRoundFinished && (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#27203A] pop-card flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#14121D] dark:text-white truncate">
                    {activeRound.status === 'won'
                      ? `Solved in ${evaluations.length} of ${maxGuesses}`
                      : `Answer: ${targetPlayer.name}`}
                  </div>
                  <div className="text-xs text-[#4B465E] dark:text-[#C5BCD9] tabular-nums mt-0.5">
                    {mode === 'daily'
                      ? isPlayingArchive
                        ? `${CRICKET_MODES[activeCricketMode].shortLabel} Archive ${activeDateKey}`
                        : `Next Daily in ${istCountdown}`
                      : `Best ${CRICKET_MODES[activeCricketMode].shortLabel} run: ${activeModeStats.endlessBestStreak}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowReveal(true)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] text-xs font-bold pop-btn whitespace-nowrap"
                  >
                    View result
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartNextEndless()}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white text-xs font-bold flex items-center gap-1.5 pop-btn whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{mode === 'daily' ? 'Endless' : 'Next'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* 5-Attribute Guide / Comparison Board */}
            <GuessBoard
              evaluations={evaluations}
              maxGuesses={maxGuesses}
              roundKey={`${activeCricketMode}-${mode}-${difficulty}-${activeDateKey}-${activeRound.targetId}`}
            />
          </div>
        )}
      </main>

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#14121D] dark:bg-[#FFE44D] text-[#FFF3C4] dark:text-[#14121D] border-2 border-[#14121D] shadow-[3px_3px_0_#2553E8] text-xs sm:text-sm font-bold whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      <RevealModal
        isOpen={showReveal}
        onClose={() => setShowReveal(false)}
        target={targetPlayer}
        won={activeRound.status === 'won'}
        bonusUsed={activeRound.bonusUsed}
        usedLifeline={Boolean(activeRound.lifelineClue)}
        isYouTubePlayables={adapter.isYouTubePlayables}
        cricketMode={activeCricketMode}
        mode={mode}
        difficulty={difficulty}
        dateKey={activeDateKey}
        isArchive={isPlayingArchive}
        istCountdown={istCountdown}
        evaluations={evaluations}
        stats={activeModeStats}
        onCopyShare={async (text) => {
          const ok = await adapter.copyText(text);
          if (ok) showToast('Scorecard copied');
          return ok;
        }}
        onPlayNext={() => handleStartNextEndless()}
        onSwitchDailyDifficulty={() =>
          handleSwitchDifficulty(DIFFICULTY_META[difficulty].nextDifficulty)
        }
      />

      <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />

      <FavoritePlayerModal
        isOpen={showFavoritePicker}
        isFirstTime={!progression.hasChosenFavorite}
        allPlayers={ALL_PLAYERS}
        playerMap={PLAYER_MAP}
        currentFavoriteId={progression.favoritePlayerId}
        onSelectFavorite={handleSelectFavoritePlayer}
        onClose={() => setShowFavoritePicker(false)}
      />

      <FanRankModal
        isOpen={showFanRank}
        progression={progression}
        favoritePlayer={favoritePlayer}
        onChangeFavorite={() => {
          setShowFanRank(false);
          setShowFavoritePicker(true);
        }}
        onEquipTheme={handleEquipTheme}
        onEquipFrame={handleEquipFrame}
        onCopyText={handleCopyTextWithToast}
        onClose={() => setShowFanRank(false)}
      />

      <LoginStreakModal
        isOpen={showLoginStreak}
        loginStreak={progression.loginStreak}
        powerplayStreak={progression.powerplayStreak}
        favoritePlayer={favoritePlayer}
        todayDateKey={dateKey}
        onClose={() => setShowLoginStreak(false)}
      />

      <PointsBurstOverlay events={pointEvents} favoritePlayer={favoritePlayer} />
    </div>
  );
}
