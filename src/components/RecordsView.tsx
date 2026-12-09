import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Medal,
  Play,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import type {Cricketer, CricketModeId, ModeStatsMap} from '../types/cricket';
import {ACHIEVEMENTS, type AchievementDefinition} from '../engine/achievements';
import {computeOverallStats, getAverageAttempts} from '../engine/cricketEngine';
import {CRICKET_MODES, CRICKET_MODE_ORDER} from '../engine/metadata';
import type {ProgressionData} from '../engine/progressionStore';

interface RecordsViewProps {
  statsByMode: ModeStatsMap;
  progression: ProgressionData;
  allPlayers: Cricketer[];
  initialTab: 'overall' | CricketModeId;
  onPlayMode: (mode: CricketModeId) => void;
  onBackToPlay: () => void;
}

type BadgeCategoryFilter = 'all' | AchievementDefinition['category'];

const BADGE_CATEGORIES: Array<{id: BadgeCategoryFilter; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'milestone', label: 'Milestones'},
  {id: 'modes', label: 'Modes'},
  {id: 'knowledge', label: 'Knowledge'},
  {id: 'collection', label: 'Collection'},
];

export function RecordsView({
  statsByMode,
  progression,
  allPlayers,
  initialTab,
  onPlayMode,
  onBackToPlay,
}: RecordsViewProps) {
  const [selectedTab, setSelectedTab] = useState<'overall' | CricketModeId>(initialTab);
  const [badgeCat, setBadgeCat] = useState<BadgeCategoryFilter>('all');

  useEffect(() => {
    setSelectedTab(initialTab);
  }, [initialTab]);

  const collectedPlayers = useMemo(() => {
    const set = new Set(progression.collectedIds);
    return allPlayers.filter((p) => set.has(p.id));
  }, [allPlayers, progression.collectedIds]);

  const achievementCtx = useMemo(
    () => ({statsByMode, progression, collectedPlayers}),
    [collectedPlayers, progression, statsByMode],
  );

  const unlockedCount = useMemo(
    () => ACHIEVEMENTS.filter((a) => Boolean(progression.unlockedAchievements[a.id])).length,
    [progression.unlockedAchievements],
  );

  const visibleBadges = useMemo(
    () =>
      badgeCat === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === badgeCat),
    [badgeCat],
  );

  const stats =
    selectedTab === 'overall' ? computeOverallStats(statsByMode) : statsByMode[selectedTab];

  const totalPlayed = stats.dailyPlayed + stats.endlessPlayed;
  const totalWon = stats.dailyWon + stats.endlessWon;
  const winRate = totalPlayed > 0 ? Math.round((totalWon / totalPlayed) * 100) : 0;
  const avgAttempts = getAverageAttempts(stats);

  const milestones = [
    {
      label: 'Best Daily Streak',
      value: `${stats.maxDailyStreak} ${stats.maxDailyStreak === 1 ? 'day' : 'days'}`,
      sub: selectedTab === 'overall' ? 'Highest across modes' : 'Consecutive daily wins',
      icon: Flame,
      cardBg: 'bg-[#FFEBF5] dark:bg-[#27203A]',
      badgeBg: 'bg-[#FF76B8] text-[#14121D]',
    },
    {
      label: 'Best Endless Run',
      value: `${stats.endlessBestStreak} solved`,
      sub: `Current run: ${stats.endlessCurrentStreak}`,
      icon: Trophy,
      cardBg: 'bg-[#E6FAF0] dark:bg-[#27203A]',
      badgeBg: 'bg-[#3BE09A] text-[#14121D]',
    },
    {
      label: 'Win Rate',
      value: `${winRate}%`,
      sub: `${totalWon} won of ${totalPlayed} played`,
      icon: Medal,
      cardBg: 'bg-[#FFF0E3] dark:bg-[#27203A]',
      badgeBg: 'bg-[#FFB478] text-[#14121D]',
    },
    {
      label: 'Average Attempts',
      value: avgAttempts === '—' ? '—' : `${avgAttempts} tries`,
      sub: 'Across all solved rounds',
      icon: Target,
      cardBg: 'bg-[#E5F6FF] dark:bg-[#27203A]',
      badgeBg: 'bg-[#7BD7FF] text-[#14121D]',
    },
  ];

  return (
    <section aria-labelledby="records-page-title" className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="records-page-title"
            className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#14121D] dark:text-[#FFF3C4]"
          >
            Records &amp; Achievements
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#4B465E] dark:text-[#C5BCD9] mt-0.5">
            Personal milestones, special mode records, and cricket knowledge badges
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

      {/* Achievements Showcase Section */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#14121D] dark:text-[#FFF3C4] leading-tight">
                Achievement Badges
              </h2>
              <p className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums">
                {unlockedCount} of {ACHIEVEMENTS.length} unlocked
              </p>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {BADGE_CATEGORIES.map((cat) => {
              const active = badgeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setBadgeCat(cat.id)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-extrabold border-2 transition-colors ${
                    active
                      ? 'bg-[#2553E8] text-white border-[#14121D]'
                      : 'bg-[#FAF6E8] dark:bg-[#1B1528] text-[#4B465E] dark:text-[#C5BCD9] border-[#14121D]/15 dark:border-[#463A66]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Badge Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleBadges.map((badge) => {
            const unlockedDate = progression.unlockedAchievements[badge.id];
            const isUnlocked = Boolean(unlockedDate);
            const rawProgress = badge.getProgress(achievementCtx);
            const clamped = Math.min(badge.target, rawProgress);
            const pct = Math.round((clamped / badge.target) * 100);

            return (
              <div
                key={badge.id}
                className={`rounded-2xl p-3.5 border-2 transition-colors ${
                  isUnlocked
                    ? `${badge.cardBg} border-[#14121D] dark:border-[#5D5082] shadow-[2px_2px_0_#14121D]`
                    : 'bg-[#FAF6E8]/80 dark:bg-[#1F1930] border-[#14121D]/20 dark:border-[#463A66] opacity-90'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-full border-2 border-[#14121D] flex items-center justify-center shrink-0 ${
                      isUnlocked
                        ? `${badge.accentBg} text-[#14121D] shadow-[2px_2px_0_#14121D]`
                        : 'bg-white/70 dark:bg-[#27203A] text-[#6A647E]'
                    }`}
                  >
                    {isUnlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate">
                        {badge.title}
                      </h3>
                      {isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0E7A4B] dark:text-[#3BE09A] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Unlocked</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9] tabular-nums shrink-0">
                          {clamped}/{badge.target}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] mt-0.5 leading-snug">
                      {badge.description}
                    </p>

                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-white dark:bg-[#1B1528] border border-[#14121D]/30 overflow-hidden">
                        <div
                          style={{width: `${isUnlocked ? 100 : pct}%`}}
                          className={`h-full transition-all ${
                            isUnlocked ? 'bg-[#3BE09A]' : 'bg-[#2553E8]'
                          }`}
                        />
                      </div>
                      {isUnlocked && (
                        <span className="text-[10px] font-bold text-[#4B465E] dark:text-[#B4ABC9] tabular-nums shrink-0">
                          {unlockedDate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Special Challenges Personal Bests Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#FFF7CC] dark:bg-[#27203A] pop-card-sm rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#14121D] dark:text-[#FFE44D]">
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>Speed Round</span>
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-white tabular-nums mt-1">
            {progression.speedStats.bestScore}
          </div>
          <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
            Best 60s score
          </div>
        </div>

        <div className="bg-[#F3ECFF] dark:bg-[#27203A] pop-card-sm rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#14121D] dark:text-[#C4B5FD]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Daily Mystery</span>
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-white tabular-nums mt-1">
            {progression.mysteryStats.won}
          </div>
          <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
            Best streak: {progression.mysteryStats.bestStreak}
          </div>
        </div>

        <div className="bg-[#FFF0E3] dark:bg-[#27203A] pop-card-sm rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#14121D] dark:text-[#FFB478]">
            <Crown className="w-3.5 h-3.5" />
            <span>Legend Mode</span>
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-white tabular-nums mt-1">
            {progression.legendStats.won}
          </div>
          <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
            Best streak: {progression.legendStats.bestStreak}
          </div>
        </div>

        <div className="bg-[#FFEBF5] dark:bg-[#27203A] pop-card-sm rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#14121D] dark:text-[#FF76B8]">
            <Swords className="w-3.5 h-3.5" />
            <span>Head-to-Head</span>
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#14121D] dark:text-white tabular-nums mt-1">
            {progression.h2hStats.won}
          </div>
          <div className="text-[11px] font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
            {progression.h2hStats.played} duels · {progression.h2hStats.created} sent
          </div>
        </div>
      </div>

      {/* Mode Filter Tabs */}
      <div
        role="tablist"
        aria-label="Records mode filter"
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

      {/* 2x2 Pastel Pop Milestone Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {milestones.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`${item.cardBg} pop-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3`}
            >
              <div>
                <div className="text-xs font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                  {item.label}
                </div>
                <div className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14121D] dark:text-[#FFF3C4] tabular-nums mt-1">
                  {item.value}
                </div>
                <div className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] tabular-nums mt-0.5">
                  {item.sub}
                </div>
              </div>
              <div
                className={`w-11 h-11 rounded-full border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0 ${item.badgeBg}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* All-Modes Breakdown Scorecard Table */}
      <div className="bg-white dark:bg-[#27203A] pop-card rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-[#FFF8D9] dark:bg-[#1F1930] border-b-2 border-[#14121D] dark:border-[#463A66] flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4]">
            Breakdown by mode
          </h2>
          <span className="text-xs font-semibold text-[#4B465E] dark:text-[#C5BCD9]">
            Daily + Endless combined
          </span>
        </div>

        <div className="divide-y-2 divide-[#14121D]/10 dark:divide-white/10">
          {CRICKET_MODE_ORDER.map((m) => {
            const ms = statsByMode[m];
            const played = ms.dailyPlayed + ms.endlessPlayed;
            const won = ms.dailyWon + ms.endlessWon;
            const rate = played > 0 ? Math.round((won / played) * 100) : 0;
            const avg = getAverageAttempts(ms);
            const meta = CRICKET_MODES[m];

            return (
              <div
                key={m}
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-full border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0 ${meta.badgeBg}`}
                  >
                    <img
                      src={meta.iconSrc}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 object-contain mix-blend-multiply select-none pointer-events-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#14121D] dark:text-white truncate">
                      {meta.title}
                    </div>
                    <div className="text-xs font-medium text-[#4B465E] dark:text-[#C5BCD9] tabular-nums mt-0.5">
                      {played} played · {rate}% win · Best streak {ms.maxDailyStreak} · Avg {avg}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayMode(m)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 pop-btn whitespace-nowrap shrink-0 ${meta.badgeBg}`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Play</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

