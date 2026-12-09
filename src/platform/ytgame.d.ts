/**
 * Official YouTube Playables SDK v1 TypeScript definitions.
 * Loaded from https://www.youtube.com/game_api/v1 before app code.
 */

export interface YTGameSDK {
  readonly SDK_VERSION: string;
  readonly IN_PLAYABLES_ENV: boolean;
  game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  system: {
    isAudioEnabled(): boolean;
    onAudioEnabledChange(callback: (isAudioEnabled: boolean) => void): () => void;
    onPause(callback: () => void): () => void;
    onResume(callback: () => void): () => void;
  };
  engagement: {
    sendScore(score: {value: number}): Promise<void>;
  };
}

declare global {
  interface Window {
    ytgame?: YTGameSDK;
  }
}

export {};
