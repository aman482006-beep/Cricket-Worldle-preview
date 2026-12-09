import type {CellMatchState, CricketModeId, Difficulty, GuessEvaluation} from '../types/cricket';
import {BASE_MAX_GUESSES, BONUS_MAX_GUESSES, getPuzzleNumber} from './cricketEngine';
import {CRICKET_MODES, DIFFICULTY_META} from './metadata';

export interface ShareCardParams {
  cricketMode: CricketModeId;
  mode: 'daily' | 'endless';
  dateKey: string;
  difficulty: Difficulty;
  won: boolean;
  bonusUsed: boolean;
  usedLifeline?: boolean;
  streakCount?: number;
  evaluations: GuessEvaluation[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function stateFill(state: CellMatchState): string {
  if (state === 'exact') return '#3BE09A';
  if (state === 'close') return '#FFE44D';
  return '#FAF6E8';
}

/**
 * Generates a high-DPI Pop Neo-Brutalist spoiler-free result card PNG Blob using HTML5 Canvas.
 * Never reveals the mystery cricketer's name.
 */
export async function generateShareCardPng(params: ShareCardParams): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const {
    cricketMode,
    mode,
    dateKey,
    difficulty,
    won,
    bonusUsed,
    usedLifeline = false,
    streakCount = 0,
    evaluations,
  } = params;

  const rows = Math.max(1, evaluations.length);
  const width = 960;
  const height = 430 + rows * 76 + 110;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const modeMeta = CRICKET_MODES[cricketMode];
  const maxAttempts = bonusUsed ? BONUS_MAX_GUESSES : BASE_MAX_GUESSES;
  const scoreLabel = won ? `${evaluations.length}/${maxAttempts}` : `X/${maxAttempts}`;
  const puzzleTag =
    mode === 'daily'
      ? `${modeMeta.title} · Daily #${getPuzzleNumber(dateKey)}`
      : `${modeMeta.title} · Endless`;

  // 1. Butter-cream canvas background
  ctx.fillStyle = '#FFF3C4';
  ctx.fillRect(0, 0, width, height);

  // Subtle dot grid accent
  ctx.fillStyle = 'rgba(20, 18, 29, 0.06)';
  for (let gx = 28; gx < width; gx += 36) {
    for (let gy = 28; gy < height; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Main Pop-Ink Card with offset hard shadow
  const cardX = 48;
  const cardY = 44;
  const cardW = width - 96;
  const cardH = height - 88;

  ctx.fillStyle = '#14121D';
  drawRoundedRect(ctx, cardX + 10, cardY + 10, cardW, cardH, 32);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#14121D';
  ctx.stroke();

  // 3. Electric Cobalt Hero Strip at top of card
  const headerH = 216;
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();
  ctx.fillStyle = won ? '#0933CA' : '#2553E8';
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Header bottom divider line
  ctx.fillStyle = '#14121D';
  ctx.fillRect(cardX, cardY + headerH, cardW, 5);
  ctx.restore();

  // Re-stroke card border cleanly
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#14121D';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.stroke();

  // Brand + Mode Tag
  ctx.fillStyle = '#FFE44D';
  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRICKET WORDLE', cardX + 44, cardY + 62);

  ctx.fillStyle = '#FFFDF2';
  ctx.font = '800 44px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(won ? `Solved in ${evaluations.length} of ${maxAttempts}` : 'Match Complete', cardX + 44, cardY + 122);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${puzzleTag} · ${DIFFICULTY_META[difficulty].label}${usedLifeline ? ' · 1 clue' : ''}`,
    cardX + 44,
    cardY + 170,
  );

  // Score Pill on top-right of header
  const pillW = 162;
  const pillH = 74;
  const pillX = cardX + cardW - pillW - 44;
  const pillY = cardY + 46;
  ctx.fillStyle = '#14121D';
  drawRoundedRect(ctx, pillX + 5, pillY + 5, pillW, pillH, 22);
  ctx.fill();
  ctx.fillStyle = won ? '#3BE09A' : '#FFE44D';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 22);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#14121D';
  ctx.stroke();

  ctx.fillStyle = '#14121D';
  ctx.font = '800 36px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(scoreLabel, pillX + pillW / 2, pillY + 49);

  // 4. Column headers (CTY, IPL, ROL, BAT, AGE)
  const headers = ['CTY', 'IPL', 'ROL', 'BAT', 'AGE'];
  const tileW = 114;
  const tileH = 58;
  const gap = 16;
  const gridTotalW = tileW * 5 + gap * 4;
  const startX = Math.round((width - gridTotalW) / 2) - 18;
  const headerY = cardY + headerH + 54;

  ctx.fillStyle = '#4B465E';
  ctx.font = '800 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  headers.forEach((h, i) => {
    ctx.fillText(h, startX + i * (tileW + gap) + tileW / 2, headerY);
  });

  // 5. Visual Spoiler-Free Guess Tile Rows
  const gridTopY = headerY + 22;
  evaluations.forEach((ev, rIdx) => {
    const y = gridTopY + rIdx * 76;
    const states: CellMatchState[] = [
      ev.country,
      ev.iplTeam,
      ev.role,
      ev.battingHand,
      ev.age.state,
    ];

    states.forEach((st, cIdx) => {
      const x = startX + cIdx * (tileW + gap);
      if (st !== 'miss') {
        ctx.fillStyle = '#14121D';
        drawRoundedRect(ctx, x + 4, y + 4, tileW, tileH, 14);
        ctx.fill();
      }
      ctx.fillStyle = stateFill(st);
      drawRoundedRect(ctx, x, y, tileW, tileH, 14);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = st === 'miss' ? 'rgba(20,18,29,0.28)' : '#14121D';
      ctx.stroke();
    });

    // Age direction indicator on right
    const arrow =
      ev.age.direction === 'older' ? '↑' : ev.age.direction === 'younger' ? '↓' : '✓';
    ctx.fillStyle = '#14121D';
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(arrow, startX + gridTotalW + 18, y + 40);
  });

  // 6. Footer Legend + Streak
  const footerY = cardY + cardH - 42;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#4B465E';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('🟩 Exact   🟨 Close   ⬜ Miss', cardX + 44, footerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#14121D';
  ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    streakCount > 0 ? `🔥 ${streakCount} Streak · Spoiler-Free Card` : 'Spoiler-Free Scorecard',
    cardX + cardW - 44,
    footerY,
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function downloadOrShareCardPng(
  params: ShareCardParams,
  isYouTubePlayables: boolean,
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await generateShareCardPng(params);
  if (!blob) return 'failed';

  const fileName = `cricket-wordle-${params.cricketMode}-${params.dateKey}.png`;

  // Prefer native file share on mobile when outside YouTube Playables iframe
  if (!isYouTubePlayables && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, {type: 'image/png'});
      if (typeof navigator.canShare === 'function' && navigator.canShare({files: [file]})) {
        await navigator.share({
          title: 'Cricket Wordle Scorecard',
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // Fallback to direct PNG download
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
