import {useState} from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Flame,
  Heart,
  IdCard,
  Lock,
  Palette,
  RefreshCw,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type {Cricketer} from '../types/cricket';
import {ACHIEVEMENTS} from '../engine/achievements';
import {
  buildFanCardShareText,
  CARD_FRAMES,
  downloadFanCardPng,
  getCardFrameById,
  getLoginStreakMultiplier,
  isPowerplayActive,
  PITCH_THEMES,
} from '../engine/engagementEngine';
import {
  FAN_TIERS,
  formatPoints,
  getCurrencyLabel,
  getFanRankProgress,
} from '../engine/fanPoints';
import {haptics} from '../engine/haptics';
import type {CardFrameId, PitchThemeId, ProgressionData} from '../engine/progressionStore';
import {soundEngine} from '../engine/sound';
import {PlayerAvatar} from './PlayerAvatar';

type FanModalTab = 'ranks' | 'card' | 'cosmetics';

interface FanRankModalProps {
  isOpen: boolean;
  progression: ProgressionData;
  favoritePlayer: Cricketer | null;
  onChangeFavorite: () => void;
  onEquipTheme: (themeId: PitchThemeId) => void;
  onEquipFrame: (frameId: CardFrameId) => void;
  onCopyText: (text: string, toastMsg?: string) => Promise<boolean>;
  onClose: () => void;
}

export function FanRankModal({
  isOpen,
  progression,
  favoritePlayer,
  onChangeFavorite,
  onEquipTheme,
  onEquipFrame,
  onCopyText,
  onClose,
}: FanRankModalProps) {
  const [activeTab, setActiveTab] = useState<FanModalTab>('ranks');
  const [copiedCard, setCopiedCard] = useState(false);
  const [downloadedCard, setDownloadedCard] = useState(false);

  if (!isOpen) return null;

  const fanPoints = progression.fanPoints;
  const progress = getFanRankProgress(fanPoints);
  const playerName = favoritePlayer?.name ?? null;
  const currencyName = getCurrencyLabel(favoritePlayer, false);
  const equippedFrame = getCardFrameById(progression.equippedFrameId);
  const unlockedBadgesCount = ACHIEVEMENTS.filter((a) =>
    Boolean(progression.unlockedAchievements[a.id]),
  ).length;
  const loginMult = getLoginStreakMultiplier(Math.max(1, progression.loginStreak.current));
  const powerplayOn = isPowerplayActive(progression.powerplayStreak);

  async function handleCopyFanCard() {
    haptics.tap();
    const text = buildFanCardShareText({
      progression,
      favoritePlayer,
      badgesCount: unlockedBadgesCount,
      totalBadges: ACHIEVEMENTS.length,
    });
    const ok = await onCopyText(text, 'Certified Fan Card copied!');
    if (ok) {
      setCopiedCard(true);
      window.setTimeout(() => setCopiedCard(false), 2000);
    }
  }

  function handleDownloadPng() {
    haptics.tap();
    soundEngine.playEquip();
    const ok = downloadFanCardPng({
      progression,
      favoritePlayer,
      badgesCount: unlockedBadgesCount,
      totalBadges: ACHIEVEMENTS.length,
    });
    if (ok) {
      setDownloadedCard(true);
      window.setTimeout(() => setDownloadedCard(false), 2200);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fan-rank-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14121D]/70 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-lg bg-white dark:bg-[#27203A] rounded-t-2xl sm:rounded-2xl pop-card overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Electric Cobalt Hero Header */}
        <div className="px-5 py-4 bg-[#2553E8] text-white border-b-2 border-[#14121D] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {favoritePlayer ? (
                <PlayerAvatar player={favoritePlayer} size="md" />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] shadow-[2px_2px_0_#14121D] flex items-center justify-center shrink-0">
                  <Zap className="w-6 h-6 fill-current" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[#FFE44D] uppercase tracking-wide flex items-center gap-1">
                  <Heart className="w-3 h-3 fill-current" />
                  <span>{favoritePlayer ? `${favoritePlayer.name} Fan Club` : 'Cricket Wordle XP'}</span>
                </div>
                <h2
                  id="fan-rank-title"
                  className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-[#FFF2B2] leading-none tabular-nums mt-0.5"
                >
                  {formatPoints(fanPoints)}
                </h2>
                <div className="text-xs font-bold text-white/90 truncate">{currencyName}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close fan rank"
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border-2 border-white/40 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Current Rank & Next-Tier Progress Bar */}
          <div className="mt-3.5 p-3 rounded-xl bg-white/12 border-2 border-white/25">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#FFE44D]">
                <Crown className="w-4 h-4 shrink-0" />
                <span>{progress.currentTier.title}</span>
              </span>
              <span className="font-bold text-white/90 tabular-nums">
                {progress.nextTier
                  ? `${formatPoints(progress.pointsToNext)} to ${progress.nextTier.title}`
                  : 'MAX ELITE RANK!'}
              </span>
            </div>

            <p className="mt-1 text-xs font-semibold text-white/95">
              &ldquo;{progress.currentTier.getMessage(playerName)}&rdquo;
            </p>

            <div className="mt-2 h-2.5 w-full rounded-full bg-[#14121D]/45 border-2 border-[#14121D] overflow-hidden">
              <div
                style={{width: `${Math.max(4, progress.progressPct)}%`}}
                className="h-full bg-[#3BE09A] transition-all duration-300"
              />
            </div>
          </div>

          {/* 3-Tab Switcher + Switch Icon */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Fan club sections"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#14121D]/30 border-2 border-white/25 flex-1"
            >
              {(
                [
                  {id: 'ranks', label: 'Ranks', Icon: Trophy},
                  {id: 'card', label: 'Fan Card', Icon: IdCard},
                  {id: 'cosmetics', label: 'Themes', Icon: Palette},
                ] as const
              ).map(({id, label, Icon}) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      haptics.tap();
                      setActiveTab(id);
                    }}
                    className={`min-h-[32px] px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D]'
                        : 'text-white/90 hover:text-white border-2 border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onChangeFavorite}
              className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white border-2 border-white/35 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span className="hidden sm:inline">{favoritePlayer ? 'Switch' : 'Pick'}</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {activeTab === 'ranks' && (
            <>
              {/* 9-Tier Fan Rank Ladder */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-[#2553E8] dark:text-[#FFE44D]" />
                    <span>
                      Fan Rank Ladder ({progress.tierIndex + 1}/{FAN_TIERS.length})
                    </span>
                  </h3>
                  <span className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                    Rank Ups unlock Themes &amp; +1 Freeze
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {FAN_TIERS.map((tier, idx) => {
                    const isReached = fanPoints >= tier.minPoints;
                    const isCurrent = idx === progress.tierIndex;
                    const isElite = Boolean(tier.isElite);

                    return (
                      <div
                        key={tier.id}
                        className={`p-3 rounded-xl border-2 transition-all flex items-center justify-between gap-3 ${
                          isElite
                            ? isReached
                              ? 'bg-[#1E1730] text-[#FFF2B2] border-[#FFE44D] shadow-[3px_3px_0_#FFE44D]'
                              : 'bg-[#1E1730] text-[#FFF2B2] border-[#14121D] opacity-95'
                            : isCurrent
                              ? `${tier.cardBg} border-[#2553E8] dark:border-[#FFE44D] shadow-[3px_3px_0_#14121D]`
                              : isReached
                                ? `${tier.cardBg} border-[#14121D] dark:border-[#5D5082]`
                                : 'bg-[#FAF6E8]/70 dark:bg-[#1F1930] border-[#14121D]/20 dark:border-[#463A66] opacity-80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full border-2 border-[#14121D] flex items-center justify-center shrink-0 ${
                              isElite
                                ? 'bg-[#FFE44D] text-[#14121D]'
                                : isReached
                                  ? `${tier.badgeBg}`
                                  : 'bg-white/70 dark:bg-[#27203A] text-[#6A647E]'
                            }`}
                          >
                            {isElite ? (
                              <Crown className="w-4 h-4" />
                            ) : isReached ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-xs sm:text-sm font-extrabold leading-tight ${
                                  isElite
                                    ? 'text-[#FFE44D]'
                                    : 'text-[#14121D] dark:text-[#FFF3C4]'
                                }`}
                              >
                                {tier.title}
                              </span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#2553E8] text-white text-[9px] font-extrabold uppercase">
                                  You
                                </span>
                              )}
                              {isElite && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#FFE44D] text-[#14121D] text-[9px] font-extrabold uppercase">
                                  0.01% Elite
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-[11px] font-medium leading-snug mt-0.5 ${
                                isElite
                                  ? 'text-white/85'
                                  : 'text-[#4B465E] dark:text-[#C5BCD9]'
                              }`}
                            >
                              {tier.getMessage(playerName)}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`text-xs font-extrabold tabular-nums shrink-0 ${
                            isElite
                              ? 'text-[#FFE44D]'
                              : isReached
                                ? 'text-[#0E7A4B] dark:text-[#3BE09A]'
                                : 'text-[#4B465E] dark:text-[#C5BCD9]'
                          }`}
                        >
                          {formatPoints(tier.minPoints)}+
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* How Points Are Earned */}
              <div className="p-3.5 rounded-2xl bg-[#FFF7CC] dark:bg-[#1F1930] border-2 border-[#14121D] dark:border-[#463A66]">
                <h4 className="text-xs font-extrabold text-[#14121D] dark:text-[#FFE44D] uppercase tracking-wide flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>How to Earn &amp; Multiply {currencyName}</span>
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-semibold text-[#14121D] dark:text-[#E5DEF2]">
                  <li className="flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#E85D04] dark:text-[#FFE44D] shrink-0" />
                    <span>Daily Login Streak: up to 2.0x all points</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#2553E8] dark:text-[#3BE09A] shrink-0" />
                    <span>3 Wins in a Row: 2x Powerplay Over</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-[#2553E8] dark:text-[#7BD7FF] shrink-0" />
                    <span>Fast solve (&lt;15s): up to +150 speed bonus</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#2553E8] dark:text-[#FF76B8] shrink-0" />
                    <span>Starter +140 · Mid +210 · Watcher +290 · Knower +400</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-[#2553E8] dark:text-[#FFB478] shrink-0" />
                    <span>Legend +420 · Mystery +240 · Speed +75</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-[#2553E8] dark:text-[#3BE09A] shrink-0" />
                    <span>New Card +50 · Badge +250 · Tiles +5–65</span>
                  </li>
                </ul>
              </div>
            </>
          )}

          {activeTab === 'card' && (
            <div className="flex flex-col gap-4">
              {/* Live Certified Super Fan Pass Preview */}
              <div
                className={`rounded-2xl border-2 overflow-hidden ${equippedFrame.cardBgClass} ${equippedFrame.borderClass}`}
              >
                <div
                  className={`px-4 py-3 border-b-2 border-[#14121D] flex items-center justify-between gap-2 ${equippedFrame.headerBgClass}`}
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">
                    Cricket Wordle · Certified Fan Pass
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-[10px] font-extrabold uppercase">
                    {progress.currentTier.title}
                  </span>
                </div>

                <div className="p-4 flex flex-col gap-3.5">
                  <div className="flex items-center gap-3.5">
                    {favoritePlayer ? (
                      <PlayerAvatar player={favoritePlayer} size="md" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#FFE44D] text-[#14121D] border-2 border-[#14121D] flex items-center justify-center shrink-0">
                        <Zap className="w-6 h-6 fill-current" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold opacity-80">
                        {favoritePlayer ? 'Official Supporter Of' : 'Player Profile'}
                      </div>
                      <div className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold leading-tight truncate">
                        {favoritePlayer ? favoritePlayer.name : 'Cricket Wordle Pro'}
                      </div>
                      <div className="text-xs font-semibold opacity-90 mt-0.5">
                        &ldquo;{progress.currentTier.getMessage(playerName)}&rdquo;
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/80 dark:bg-black/25 border-2 border-[#14121D] flex items-baseline justify-between gap-2">
                    <span className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-[#14121D] dark:text-[#FFE44D] tabular-nums leading-none">
                      {formatPoints(fanPoints)}
                    </span>
                    <span className="text-xs font-extrabold text-[#14121D] dark:text-[#FFF2B2] truncate">
                      {currencyName}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-black/25 border-2 border-[#14121D]">
                      <div className="text-[10px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                        Login Streak
                      </div>
                      <div className="font-[family-name:var(--font-display)] text-sm font-extrabold text-[#14121D] dark:text-[#FFE44D] tabular-nums">
                        {progression.loginStreak.current}d ({loginMult}x)
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-black/25 border-2 border-[#14121D]">
                      <div className="text-[10px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                        Powerplay
                      </div>
                      <div className="font-[family-name:var(--font-display)] text-sm font-extrabold text-[#14121D] dark:text-[#3BE09A] tabular-nums">
                        {powerplayOn ? `2X (${progression.powerplayStreak}W)` : `${progression.powerplayStreak}/3`}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-black/25 border-2 border-[#14121D]">
                      <div className="text-[10px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                        Cards
                      </div>
                      <div className="font-[family-name:var(--font-display)] text-sm font-extrabold text-[#14121D] dark:text-white tabular-nums">
                        {progression.collectedIds.length}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-black/25 border-2 border-[#14121D]">
                      <div className="text-[10px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                        Badges
                      </div>
                      <div className="font-[family-name:var(--font-display)] text-sm font-extrabold text-[#14121D] dark:text-white tabular-nums">
                        {unlockedBadgesCount}/{ACHIEVEMENTS.length}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopyFanCard()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2553E8] hover:bg-[#1D46CC] text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 pop-btn"
                >
                  {copiedCard ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCard ? 'Fan Card Copied!' : 'Copy Fan Card'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFE44D] hover:bg-[#FAD932] text-[#14121D] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 pop-btn"
                >
                  {downloadedCard ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                  <span>{downloadedCard ? 'PNG Saved!' : 'Download PNG Card'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'cosmetics' && (
            <div className="flex flex-col gap-5">
              {/* Rank-Unlocked Stadium Pitch Themes */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-[#2553E8] dark:text-[#FFE44D]" />
                    <span>Stadium Pitch Themes</span>
                  </h3>
                  <span className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                    Unlocks by Fan Rank
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {PITCH_THEMES.map((themeItem) => {
                    const unlocked = fanPoints >= themeItem.minPoints;
                    const equipped = progression.equippedThemeId === themeItem.id;

                    return (
                      <button
                        key={themeItem.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          if (!unlocked) return;
                          haptics.tap();
                          soundEngine.playEquip();
                          onEquipTheme(themeItem.id);
                        }}
                        className={`w-full p-3 rounded-xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                          equipped
                            ? 'bg-[#FFF7CC] dark:bg-[#352C1A] border-[#2553E8] dark:border-[#FFE44D] shadow-[3px_3px_0_#14121D]'
                            : unlocked
                              ? 'bg-white dark:bg-[#1F1930] border-[#14121D] dark:border-[#463A66] hover:-translate-y-0.5'
                              : 'bg-[#FAF6E8]/70 dark:bg-[#1F1930]/60 border-[#14121D]/20 dark:border-[#463A66] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex items-center -space-x-1.5 shrink-0">
                            <span
                              style={{backgroundColor: themeItem.swatchLight}}
                              className="w-7 h-7 rounded-full border-2 border-[#14121D]"
                            />
                            <span
                              style={{backgroundColor: themeItem.swatchAccent}}
                              className="w-7 h-7 rounded-full border-2 border-[#14121D]"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate">
                              {themeItem.name}
                            </div>
                            <div className="text-[11px] font-medium text-[#4B465E] dark:text-[#C5BCD9] truncate">
                              {themeItem.subtitle}
                            </div>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="px-2.5 py-1 rounded-lg bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-[10px] font-extrabold shrink-0">
                            Equipped
                          </span>
                        ) : unlocked ? (
                          <span className="px-2.5 py-1 rounded-lg bg-[#FAF6E8] dark:bg-[#27203A] text-[#14121D] dark:text-white border-2 border-[#14121D] text-[10px] font-extrabold shrink-0">
                            Equip
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9] shrink-0 tabular-nums">
                            <Lock className="w-3 h-3" />
                            <span>{formatPoints(themeItem.minPoints)}</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rank-Unlocked Certified Fan Card Frames */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-[#2553E8] dark:text-[#3BE09A]" />
                    <span>Certified Fan Card Frames</span>
                  </h3>
                  <span className="text-[11px] font-bold text-[#4B465E] dark:text-[#C5BCD9]">
                    Shown on your Fan Pass
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {CARD_FRAMES.map((frameItem) => {
                    const unlocked = fanPoints >= frameItem.minPoints;
                    const equipped = progression.equippedFrameId === frameItem.id;

                    return (
                      <button
                        key={frameItem.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          if (!unlocked) return;
                          haptics.tap();
                          soundEngine.playEquip();
                          onEquipFrame(frameItem.id);
                        }}
                        className={`w-full p-3 rounded-xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                          equipped
                            ? 'bg-[#E6FAF0] dark:bg-[#1C332B] border-[#2553E8] dark:border-[#3BE09A] shadow-[3px_3px_0_#14121D]'
                            : unlocked
                              ? 'bg-white dark:bg-[#1F1930] border-[#14121D] dark:border-[#463A66] hover:-translate-y-0.5'
                              : 'bg-[#FAF6E8]/70 dark:bg-[#1F1930]/60 border-[#14121D]/20 dark:border-[#463A66] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            style={{backgroundColor: frameItem.canvasHeader}}
                            className="w-8 h-8 rounded-lg border-2 border-[#14121D] shrink-0 flex items-center justify-center"
                          >
                            <span
                              style={{backgroundColor: frameItem.canvasBg}}
                              className="w-4 h-4 rounded-sm border border-[#14121D]"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-extrabold text-[#14121D] dark:text-[#FFF3C4] truncate">
                              {frameItem.name}
                            </div>
                            <div className="text-[11px] font-medium text-[#4B465E] dark:text-[#C5BCD9] truncate">
                              {unlocked ? frameItem.subtitle : `Unlocks at ${frameItem.requiredRankTitle}`}
                            </div>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="px-2.5 py-1 rounded-lg bg-[#3BE09A] text-[#14121D] border-2 border-[#14121D] text-[10px] font-extrabold shrink-0">
                            Active
                          </span>
                        ) : unlocked ? (
                          <span className="px-2.5 py-1 rounded-lg bg-[#FAF6E8] dark:bg-[#27203A] text-[#14121D] dark:text-white border-2 border-[#14121D] text-[10px] font-extrabold shrink-0">
                            Use Frame
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#4B465E] dark:text-[#C5BCD9] shrink-0 tabular-nums">
                            <Lock className="w-3 h-3" />
                            <span>{formatPoints(frameItem.minPoints)}</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
