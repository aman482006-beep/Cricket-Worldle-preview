import type {Cricketer} from '../types/cricket';
import {getPreviousIstDateKey} from './cricketEngine';
import {formatPoints, getCurrencyLabel, getFanRankProgress} from './fanPoints';
import type {CardFrameId, LoginStreakState, PitchThemeId, ProgressionData} from './progressionStore';

export const MAX_STREAK_FREEZES = 3;
export const POWERPLAY_THRESHOLD = 3;

export interface LoginDayStep {
  day: number;
  label: string;
  multiplier: number;
  bonusPoints: number;
  grantsFreeze?: boolean;
}

export const LOGIN_STREAK_LADDER: readonly LoginDayStep[] = [
  {day: 1, label: 'Day 1', multiplier: 1.0, bonusPoints: 30},
  {day: 2, label: 'Day 2', multiplier: 1.1, bonusPoints: 50},
  {day: 3, label: 'Day 3', multiplier: 1.2, bonusPoints: 75},
  {day: 4, label: 'Day 4', multiplier: 1.35, bonusPoints: 100},
  {day: 5, label: 'Day 5', multiplier: 1.5, bonusPoints: 125, grantsFreeze: true},
  {day: 6, label: 'Day 6', multiplier: 1.75, bonusPoints: 150},
  {day: 7, label: 'Day 7+', multiplier: 2.0, bonusPoints: 200},
];

export function getLoginStreakMultiplier(streakDays: number): number {
  const safe = Math.max(1, Math.floor(streakDays));
  if (safe >= 7) return 2.0;
  return LOGIN_STREAK_LADDER[safe - 1]?.multiplier ?? 1.0;
}

export function getLoginCheckInBonus(streakDays: number): number {
  const safe = Math.max(1, Math.floor(streakDays));
  if (safe >= 7) return 200;
  return LOGIN_STREAK_LADDER[safe - 1]?.bonusPoints ?? 30;
}

export function isPowerplayActive(powerplayStreak: number): boolean {
  return powerplayStreak >= POWERPLAY_THRESHOLD;
}

export function getPowerplayMultiplier(powerplayStreak: number): number {
  return isPowerplayActive(powerplayStreak) ? 2 : 1;
}

export function getCombinedPointsMultiplier(
  loginStreakDays: number,
  powerplayStreak: number,
): {loginMult: number; powerplayMult: number; totalMult: number} {
  const loginMult = loginStreakDays > 0 ? getLoginStreakMultiplier(loginStreakDays) : 1.0;
  const powerplayMult = getPowerplayMultiplier(powerplayStreak);
  const totalMult = Number((loginMult * powerplayMult).toFixed(2));
  return {loginMult, powerplayMult, totalMult};
}

export interface DailyCheckInOutcome {
  checkedInNow: boolean;
  freezeSaved: boolean;
  earnedFreeze: boolean;
  bonusPoints: number;
  nextLoginStreak: LoginStreakState;
}

/**
 * Processes the user's once-per-IST-day login check-in.
 * Automatically consumes 1 Streak Freeze if the player missed exactly 1 day.
 */
export function processDailyCheckIn(
  prev: LoginStreakState,
  todayDateKey: string,
): DailyCheckInOutcome {
  if (prev.lastCheckInDate === todayDateKey) {
    return {
      checkedInNow: false,
      freezeSaved: false,
      earnedFreeze: false,
      bonusPoints: 0,
      nextLoginStreak: prev,
    };
  }

  const yesterday = getPreviousIstDateKey(todayDateKey);
  const twoDaysAgo = getPreviousIstDateKey(yesterday);

  let nextCurrent = 1;
  let freezes = prev.freezes;
  let freezeSaved = false;
  let lastFreezeUsedDate = prev.lastFreezeUsedDate;

  if (!prev.lastCheckInDate) {
    // First-ever check-in starts at Day 1 with 1 starter Streak Freeze
    nextCurrent = 1;
    freezes = Math.max(1, freezes);
  } else if (prev.lastCheckInDate === yesterday) {
    nextCurrent = prev.current + 1;
  } else if (prev.lastCheckInDate === twoDaysAgo && freezes > 0) {
    // Missed exactly 1 day -> auto-consume Streak Freeze to keep streak alive!
    nextCurrent = Math.max(1, prev.current) + 1;
    freezes = Math.max(0, freezes - 1);
    freezeSaved = true;
    lastFreezeUsedDate = todayDateKey;
  } else {
    nextCurrent = 1;
  }

  // Earn +1 Streak Freeze on Day 5 and every 5 consecutive days (max 3)
  let earnedFreeze = false;
  if (nextCurrent >= 5 && nextCurrent % 5 === 0 && freezes < MAX_STREAK_FREEZES) {
    freezes = Math.min(MAX_STREAK_FREEZES, freezes + 1);
    earnedFreeze = true;
  }

  const bonusPoints = getLoginCheckInBonus(nextCurrent);

  return {
    checkedInNow: true,
    freezeSaved,
    earnedFreeze,
    bonusPoints,
    nextLoginStreak: {
      current: nextCurrent,
      best: Math.max(prev.best, nextCurrent),
      lastCheckInDate: todayDateKey,
      freezes,
      lastFreezeUsedDate,
      totalCheckIns: prev.totalCheckIns + 1,
    },
  };
}

export interface PitchThemeOption {
  id: PitchThemeId;
  name: string;
  subtitle: string;
  minPoints: number;
  requiredRankTitle: string;
  swatchLight: string;
  swatchAccent: string;
  swatchDark: string;
}

export const PITCH_THEMES: readonly PitchThemeOption[] = [
  {
    id: 'buttercream',
    name: 'Buttercream Classic',
    subtitle: 'Signature Cricket Wordle stadium canvas',
    minPoints: 0,
    requiredRankTitle: 'Rookie Watcher',
    swatchLight: '#FFF3C4',
    swatchAccent: '#2553E8',
    swatchDark: '#1B1528',
  },
  {
    id: 'pavilion-mint',
    name: 'Lord’s Mint Pavilion',
    subtitle: 'Fresh outfield green turf tones',
    minPoints: 500,
    requiredRankTitle: 'Stadium Regular',
    swatchLight: '#E3FAEE',
    swatchAccent: '#0E7A4B',
    swatchDark: '#11241D',
  },
  {
    id: 'floodlight-blue',
    name: 'Stadium Floodlight',
    subtitle: 'Crisp electric twilight sky backdrop',
    minPoints: 4000,
    requiredRankTitle: 'Fan Club Captain',
    swatchLight: '#E2F2FF',
    swatchAccent: '#2553E8',
    swatchDark: '#121C30',
  },
  {
    id: 'sunset-oval',
    name: 'Golden Hour Oval',
    subtitle: 'Warm Test-match sunset peach glow',
    minPoints: 10000,
    requiredRankTitle: 'Super Fan',
    swatchLight: '#FFEAD8',
    swatchAccent: '#E85D04',
    swatchDark: '#26181A',
  },
  {
    id: 'immortal-gold',
    name: 'Championship Gold',
    subtitle: 'Prestigious trophy-gold arena finish',
    minPoints: 60000,
    requiredRankTitle: 'Biggest Fan Alive',
    swatchLight: '#FBEBA8',
    swatchAccent: '#14121D',
    swatchDark: '#1F180D',
  },
];

export interface CardFrameOption {
  id: CardFrameId;
  name: string;
  subtitle: string;
  minPoints: number;
  requiredRankTitle: string;
  cardBgClass: string;
  borderClass: string;
  headerBgClass: string;
  accentTextClass: string;
  canvasBg: string;
  canvasHeader: string;
  canvasAccent: string;
  canvasText: string;
}

export const CARD_FRAMES: readonly CardFrameOption[] = [
  {
    id: 'rookie',
    name: 'Classic Ink',
    subtitle: 'Clean Pop Neo-Brutalist badge',
    minPoints: 0,
    requiredRankTitle: 'Rookie Watcher',
    cardBgClass: 'bg-[#FFF7CC] text-[#14121D]',
    borderClass: 'border-[#14121D] shadow-[4px_4px_0_#14121D]',
    headerBgClass: 'bg-[#2553E8] text-white',
    accentTextClass: 'text-[#2553E8]',
    canvasBg: '#FFF7CC',
    canvasHeader: '#2553E8',
    canvasAccent: '#FFE44D',
    canvasText: '#14121D',
  },
  {
    id: 'stadium',
    name: 'Outfield Mint',
    subtitle: 'True Supporter stadium pass',
    minPoints: 1500,
    requiredRankTitle: 'True Supporter',
    cardBgClass: 'bg-[#E6FAF0] text-[#14121D]',
    borderClass: 'border-[#0E7A4B] shadow-[4px_4px_0_#0E7A4B]',
    headerBgClass: 'bg-[#0E7A4B] text-white',
    accentTextClass: 'text-[#0E7A4B]',
    canvasBg: '#E6FAF0',
    canvasHeader: '#0E7A4B',
    canvasAccent: '#3BE09A',
    canvasText: '#14121D',
  },
  {
    id: 'superfan',
    name: 'Champion Gold',
    subtitle: 'Certified Super Fan VIP pass',
    minPoints: 10000,
    requiredRankTitle: 'Super Fan',
    cardBgClass: 'bg-[#FFE44D] text-[#14121D]',
    borderClass: 'border-[#14121D] shadow-[4px_4px_0_#2553E8]',
    headerBgClass: 'bg-[#14121D] text-[#FFE44D]',
    accentTextClass: 'text-[#14121D]',
    canvasBg: '#FFE44D',
    canvasHeader: '#14121D',
    canvasAccent: '#3BE09A',
    canvasText: '#14121D',
  },
  {
    id: 'biggest-fan',
    name: 'Diamond Pink',
    subtitle: 'Die-Hard #1 Fan collector foil',
    minPoints: 60000,
    requiredRankTitle: 'Biggest Fan Alive',
    cardBgClass: 'bg-[#FFEBF5] text-[#14121D]',
    borderClass: 'border-[#A61B60] shadow-[4px_4px_0_#A61B60]',
    headerBgClass: 'bg-[#A61B60] text-[#FFF2B2]',
    accentTextClass: 'text-[#A61B60]',
    canvasBg: '#FFEBF5',
    canvasHeader: '#A61B60',
    canvasAccent: '#FFE44D',
    canvasText: '#14121D',
  },
  {
    id: 'immortal',
    name: 'Obsidian Immortal',
    subtitle: '0.01% Elite Inner Circle card',
    minPoints: 500000,
    requiredRankTitle: 'ELITE IMMORTAL',
    cardBgClass: 'bg-[#1E1730] text-[#FFF2B2]',
    borderClass: 'border-[#FFE44D] shadow-[4px_4px_0_#FFE44D]',
    headerBgClass: 'bg-[#FFE44D] text-[#14121D]',
    accentTextClass: 'text-[#FFE44D]',
    canvasBg: '#1E1730',
    canvasHeader: '#FFE44D',
    canvasAccent: '#FFE44D',
    canvasText: '#FFF2B2',
  },
];

export function getCardFrameById(id: CardFrameId): CardFrameOption {
  return CARD_FRAMES.find((f) => f.id === id) ?? CARD_FRAMES[0];
}

export function buildFanCardShareText(params: {
  progression: ProgressionData;
  favoritePlayer: Cricketer | null;
  badgesCount: number;
  totalBadges: number;
}): string {
  const {progression, favoritePlayer, badgesCount, totalBadges} = params;
  const rank = getFanRankProgress(progression.fanPoints);
  const currency = getCurrencyLabel(favoritePlayer, false);
  const loginMult = getLoginStreakMultiplier(Math.max(1, progression.loginStreak.current));
  const powerplayLabel = isPowerplayActive(progression.powerplayStreak)
    ? `⚡ Powerplay Over ACTIVE (${progression.powerplayStreak}W streak)`
    : `🏏 Win Streak: ${progression.powerplayStreak}`;

  return [
    `🏆 Cricket Wordle · Certified Fan Card`,
    favoritePlayer
      ? `❤️ Favorite Icon: ${favoritePlayer.name}`
      : `⚡ Mode: Cricket Wordle XP`,
    `👑 Rank: ${rank.currentTier.title} — "${rank.currentTier.getMessage(favoritePlayer?.name ?? null)}"`,
    `✨ Score: ${formatPoints(progression.fanPoints)} ${currency}`,
    `🔥 Login Streak: ${progression.loginStreak.current}d (${loginMult}x) · ${powerplayLabel}`,
    `🃏 Cards: ${progression.collectedIds.length} · 🏅 Badges: ${badgesCount}/${totalBadges}`,
  ].join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates an offline, high-resolution Certified Super Fan PNG card using HTML5 Canvas
 * with zero external assets (100% YouTube Playables & offline safe).
 */
export function downloadFanCardPng(params: {
  progression: ProgressionData;
  favoritePlayer: Cricketer | null;
  badgesCount: number;
  totalBadges: number;
}): boolean {
  try {
    const {progression, favoritePlayer, badgesCount, totalBadges} = params;
    const frame = getCardFrameById(progression.equippedFrameId);
    const rank = getFanRankProgress(progression.fanPoints);
    const currency = getCurrencyLabel(favoritePlayer, false);
    const loginMult = getLoginStreakMultiplier(Math.max(1, progression.loginStreak.current));

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 580;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    // Outer stadium backdrop
    ctx.fillStyle = '#FFF3C4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Neo-brutalist offset shadow
    ctx.fillStyle = '#14121D';
    drawRoundedRect(ctx, 44, 44, 880, 500, 28);
    ctx.fill();

    // Main Card Body
    ctx.fillStyle = frame.canvasBg;
    drawRoundedRect(ctx, 32, 32, 880, 500, 28);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#14121D';
    ctx.stroke();

    // Top Header Band
    ctx.save();
    drawRoundedRect(ctx, 32, 32, 880, 500, 28);
    ctx.clip();
    ctx.fillStyle = frame.canvasHeader;
    ctx.fillRect(32, 32, 880, 148);
    ctx.fillStyle = '#14121D';
    ctx.fillRect(32, 178, 880, 5);
    ctx.restore();

    const headerIsLight = frame.id === 'immortal';
    const headerText = headerIsLight ? '#14121D' : '#FFFFFF';
    const headerSubText = headerIsLight ? '#14121D' : '#FFE44D';

    // Header Title & Rank
    ctx.fillStyle = headerSubText;
    ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('CRICKET WORDLE · CERTIFIED FAN PASS', 72, 84);

    ctx.fillStyle = headerText;
    ctx.font = '800 48px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText(favoritePlayer ? favoritePlayer.name : 'Cricket Wordle Legend', 72, 144);

    // Rank Badge Pill (Top Right)
    const rankLabel = rank.currentTier.title.toUpperCase();
    ctx.font = '800 20px "Plus Jakarta Sans", system-ui, sans-serif';
    const badgeW = Math.max(190, ctx.measureText(rankLabel).width + 48);
    const badgeX = 876 - badgeW;
    ctx.fillStyle = '#3BE09A';
    drawRoundedRect(ctx, badgeX, 72, badgeW, 50, 25);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#14121D';
    ctx.stroke();
    ctx.fillStyle = '#14121D';
    ctx.fillText(rankLabel, badgeX + 24, 104);

    // Points Big Display
    ctx.fillStyle = frame.canvasText;
    ctx.font = '800 72px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText(formatPoints(progression.fanPoints), 72, 272);

    ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(currency, 72, 312);

    // Personalized Quote
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    const quote = `"${rank.currentTier.getMessage(favoritePlayer?.name ?? null)}"`;
    ctx.fillText(quote.slice(0, 62), 72, 362);

    // 4 Stat Boxes at Bottom
    const stats = [
      {label: 'LOGIN STREAK', val: `${progression.loginStreak.current}d (${loginMult}x)`},
      {
        label: 'POWERPLAY',
        val: isPowerplayActive(progression.powerplayStreak)
          ? `2X ACTIVE (${progression.powerplayStreak}W)`
          : `${progression.powerplayStreak}/3 WINS`,
      },
      {label: 'CARDS COLLECTED', val: `${progression.collectedIds.length}`},
      {label: 'BADGES', val: `${badgesCount}/${totalBadges}`},
    ];

    stats.forEach((st, idx) => {
      const bx = 72 + idx * 204;
      const by = 400;
      const bw = 188;
      const bh = 96;
      ctx.fillStyle = frame.id === 'immortal' ? '#2A2144' : '#FFFFFF';
      drawRoundedRect(ctx, bx, by, bw, bh, 16);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = frame.id === 'immortal' ? '#FFE44D' : '#14121D';
      ctx.stroke();

      ctx.fillStyle = frame.id === 'immortal' ? '#C5BCD9' : '#4B465E';
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(st.label, bx + 16, by + 32);

      ctx.fillStyle = frame.id === 'immortal' ? '#FFE44D' : '#14121D';
      ctx.font = '800 24px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.fillText(st.val, bx + 16, by + 72);
    });

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const slug = (favoritePlayer?.id ?? 'cricket-wordle').replace(/[^a-z0-9-]/gi, '');
    a.href = url;
    a.download = `cricket-wordle-${slug}-fan-card.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}
