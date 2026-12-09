import type {PersistedGameData} from '../types/cricket';

export type RewardPlacement = 'extra_ball';

export interface RewardResult {
  granted: boolean;
  source: 'in_game_lifeline' | 'rewarded_ad';
}

/**
 * Modular RewardProvider interface.
 * - On YouTube Playables: third-party ad SDKs are prohibited, so the built-in
 *   lifeline provider grants the bonus guess + clue cleanly with zero network calls.
 * - On web game portals (Poki, CrazyGames, AdSense H5) or mobile (AdMob):
 *   inject a custom RewardProvider that displays a rewarded video before returning granted: true.
 */
export interface RewardProvider {
  readonly label: string;
  readonly sublabel: string;
  requestReward(placement: RewardPlacement): Promise<RewardResult>;
}

export interface PlatformAdapter {
  readonly id: 'youtube_playables' | 'web_standalone';
  readonly isYouTubePlayables: boolean;
  /** YouTube Playables manages master audio via its host UI; standalone web shows an in-app toggle. */
  readonly showInAppAudioToggle: boolean;
  readonly rewardProvider: RewardProvider;

  signalFirstFrameReady(): void;
  signalGameReady(): void;
  loadSaveData(): Promise<PersistedGameData | null>;
  saveGameData(data: PersistedGameData): Promise<void>;
  sendScore(value: number): void;
  isAudioEnabled(): boolean;
  onAudioChange(cb: (enabled: boolean) => void): () => void;
  onPause(cb: () => void): () => void;
  onResume(cb: () => void): () => void;
  copyText(text: string): Promise<boolean>;
}

const STORAGE_KEY = 'cricket_wordle_save_v1';
const MAX_SAFE_SAVE_BYTES = 450 * 1024; // Well below YouTube's 3 MiB hard limit & 500 KiB guideline

async function fallbackCopyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback (common in sandboxed iframes)
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

class InGameLifelineRewardProvider implements RewardProvider {
  readonly label = 'Extra Ball + Clue';
  readonly sublabel = 'Unlock 1 final guess and a narrowing clue';

  async requestReward(_placement: RewardPlacement): Promise<RewardResult> {
    return {granted: true, source: 'in_game_lifeline'};
  }
}

class YouTubePlayablesAdapter implements PlatformAdapter {
  readonly id = 'youtube_playables' as const;
  readonly isYouTubePlayables = true;
  readonly showInAppAudioToggle = false;
  readonly rewardProvider: RewardProvider = new InGameLifelineRewardProvider();

  private firstFrameSent = false;
  private gameReadySent = false;
  private loadCompleted = false;

  signalFirstFrameReady(): void {
    if (this.firstFrameSent) return;
    this.firstFrameSent = true;
    try {
      window.ytgame?.game.firstFrameReady();
    } catch {
      // Ignore outside host container
    }
  }

  signalGameReady(): void {
    if (this.gameReadySent) return;
    if (!this.firstFrameSent) {
      this.signalFirstFrameReady();
    }
    this.gameReadySent = true;
    try {
      window.ytgame?.game.gameReady();
    } catch {
      // Ignore outside host container
    }
  }

  async loadSaveData(): Promise<PersistedGameData | null> {
    try {
      const raw = await window.ytgame?.game.loadData();
      this.loadCompleted = true;
      if (!raw || raw.trim() === '') return null;
      return JSON.parse(raw) as PersistedGameData;
    } catch {
      this.loadCompleted = true;
      return null;
    }
  }

  async saveGameData(data: PersistedGameData): Promise<void> {
    // YouTube Playables strictly requires loadData() to complete before saveData()
    if (!this.loadCompleted) return;
    try {
      const serialized = JSON.stringify(data);
      const bytes = new TextEncoder().encode(serialized).byteLength;
      if (bytes > MAX_SAFE_SAVE_BYTES) return;
      await window.ytgame?.game.saveData(serialized);
    } catch {
      // Swallow transient cloud save errors so gameplay is never interrupted
    }
  }

  sendScore(value: number): void {
    if (!Number.isFinite(value) || value <= 0) return;
    try {
      void window.ytgame?.engagement.sendScore({value: Math.floor(value)});
    } catch {
      // Engagement API is optional
    }
  }

  isAudioEnabled(): boolean {
    try {
      return window.ytgame?.system.isAudioEnabled() ?? true;
    } catch {
      return true;
    }
  }

  onAudioChange(cb: (enabled: boolean) => void): () => void {
    try {
      return window.ytgame?.system.onAudioEnabledChange(cb) ?? (() => {});
    } catch {
      return () => {};
    }
  }

  onPause(cb: () => void): () => void {
    try {
      return window.ytgame?.system.onPause(cb) ?? (() => {});
    } catch {
      return () => {};
    }
  }

  onResume(cb: () => void): () => void {
    try {
      return window.ytgame?.system.onResume(cb) ?? (() => {});
    } catch {
      return () => {};
    }
  }

  copyText(text: string): Promise<boolean> {
    return fallbackCopyText(text);
  }
}

class WebStandaloneAdapter implements PlatformAdapter {
  readonly id = 'web_standalone' as const;
  readonly isYouTubePlayables = false;
  readonly showInAppAudioToggle = true;
  readonly rewardProvider: RewardProvider;

  private audioListeners = new Set<(enabled: boolean) => void>();
  private audioEnabled = true;

  constructor(customRewardProvider?: RewardProvider) {
    this.rewardProvider = customRewardProvider ?? new InGameLifelineRewardProvider();
    try {
      const savedAudio = window.localStorage.getItem('cricket_wordle_audio');
      if (savedAudio === 'off') this.audioEnabled = false;
    } catch {
      // Ignore storage restriction
    }
  }

  signalFirstFrameReady(): void {
    // Also notify ytgame stub if present in YouTube Test Suite
    try {
      window.ytgame?.game.firstFrameReady();
    } catch {
      // No-op in standalone web
    }
  }

  signalGameReady(): void {
    try {
      window.ytgame?.game.gameReady();
    } catch {
      // No-op in standalone web
    }
  }

  async loadSaveData(): Promise<PersistedGameData | null> {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as PersistedGameData;
    } catch {
      return null;
    }
  }

  async saveGameData(data: PersistedGameData): Promise<void> {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / incognito errors
    }
  }

  sendScore(_value: number): void {
    // Hook for Poki / CrazyGames / Portal leaderboard APIs
  }

  isAudioEnabled(): boolean {
    return this.audioEnabled;
  }

  setWebAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    try {
      window.localStorage.setItem('cricket_wordle_audio', enabled ? 'on' : 'off');
    } catch {
      // Ignore
    }
    this.audioListeners.forEach((fn) => fn(enabled));
  }

  onAudioChange(cb: (enabled: boolean) => void): () => void {
    this.audioListeners.add(cb);
    return () => {
      this.audioListeners.delete(cb);
    };
  }

  onPause(cb: () => void): () => void {
    const handler = () => {
      if (document.hidden) cb();
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }

  onResume(cb: () => void): () => void {
    const handler = () => {
      if (!document.hidden) cb();
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }

  copyText(text: string): Promise<boolean> {
    return fallbackCopyText(text);
  }
}

let cachedAdapter: PlatformAdapter | null = null;

export function getPlatformAdapter(): PlatformAdapter {
  if (cachedAdapter) return cachedAdapter;
  const inPlayables = typeof window !== 'undefined' && Boolean(window.ytgame?.IN_PLAYABLES_ENV);
  cachedAdapter = inPlayables ? new YouTubePlayablesAdapter() : new WebStandaloneAdapter();
  return cachedAdapter;
}

export function toggleWebAudio(): boolean {
  const adapter = getPlatformAdapter();
  if (adapter instanceof WebStandaloneAdapter) {
    const next = !adapter.isAudioEnabled();
    adapter.setWebAudioEnabled(next);
    return next;
  }
  return adapter.isAudioEnabled();
}
