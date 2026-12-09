import type {CellMatchState} from '../types/cricket';

/**
 * Lightweight, YouTube Playables-safe Web Vibration helper.
 * Silently no-ops on desktop browsers, iOS, sandboxed iframes without vibration,
 * or whenever the user prefers reduced motion.
 */
function vibrate(pattern: number | number[]): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Safely ignore sandboxed iframe vibration restrictions
  }
}

export const haptics = {
  /** Subtle micro-tap for filter toggles and selections */
  tap(): void {
    vibrate(8);
  },

  /** Quick sparkle tap when points pop */
  pointsPop(): void {
    vibrate([8, 22, 12]);
  },

  /** Crisp countdown tick for Speed Round final seconds */
  tick(): void {
    vibrate(5);
  },

  /** Crisp double-tick when unlocking a career lifeline clue */
  clue(): void {
    vibrate([10, 35, 14]);
  },

  /** Tactile pulse weighted by whether the guess hit an exact/close match */
  reveal(states: CellMatchState[]): void {
    if (states.includes('exact')) {
      vibrate(14);
    } else if (states.includes('close')) {
      vibrate(10);
    } else {
      vibrate(6);
    }
  },

  /** Electric triple-pulse when 3-win Powerplay Fever triggers */
  powerplay(): void {
    vibrate([14, 30, 18, 30, 26]);
  },

  /** Triumphant stadium pulse sequence on Fan Rank Up */
  rankUp(): void {
    vibrate([20, 40, 24, 40, 36]);
  },

  /** Celebratory stadium double-pulse on solving */
  win(): void {
    vibrate([18, 50, 28]);
  },

  /** Soft low thud when out of attempts */
  loss(): void {
    vibrate(28);
  },
};
