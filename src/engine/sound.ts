import type {CellMatchState} from '../types/cricket';

/**
 * Tactile zero-asset Web Audio API synthesizer for Cricket Wordle.
 * Produces bat-on-ball wood knocks, green-tile chimes, speed-round countdown ticks,
 * Powerplay stadium horns, and Rank Up crowd-cheer fanfare with zero external MP3s.
 * Strictly obeys YouTube Playables audio enable/disable and pause/resume events.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private paused = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (enabled && !this.paused && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  pause(): void {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  resume(): void {
    this.paused = false;
    if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.paused || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Audio context blocked before gesture
    }
  }

  private playFilteredNoise(
    durationSec: number,
    filterFreq: number,
    q: number,
    volume: number,
    delaySec = 0,
    attackSec = 0.008,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const frameCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + attackSec);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
      source.stop(now + durationSec + 0.02);
    } catch {
      // Audio context blocked before gesture
    }
  }

  /** Crisp willow bat-on-leather knock when submitting a cricketer guess */
  playBatHit(): void {
    this.playTone(210, 0.065, 'triangle', 0.095, 0, 115);
    this.playTone(540, 0.032, 'sine', 0.055, 0, 290);
    this.playFilteredNoise(0.045, 1350, 2.2, 0.065, 0, 0.003);
  }

  playSelect(): void {
    // Crisp soft tactile click
    this.playBatHit();
  }

  playGuessReveal(states: CellMatchState[]): void {
    states.forEach((state, i) => {
      const delay = 0.065 + i * 0.09;
      if (state === 'exact') {
        // Bright ascending green-tile bell chime
        const pitch = 620 + i * 52;
        this.playTone(pitch, 0.13, 'sine', 0.075, delay);
        this.playTone(pitch * 1.5, 0.09, 'triangle', 0.03, delay + 0.015);
      } else if (state === 'close') {
        this.playTone(440 + i * 18, 0.095, 'triangle', 0.055, delay);
      } else {
        this.playTone(195, 0.065, 'sine', 0.032, delay);
      }
    });
  }

  /** Sparkling upward pop when Fan Points burst on screen */
  playPointsPop(isMajor = false): void {
    if (isMajor) {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.16, 'sine', 0.065, idx * 0.05);
      });
    } else {
      this.playTone(720, 0.075, 'sine', 0.05, 0, 980);
    }
  }

  /** Crisp Speed Round countdown tick (sharper in final 10 seconds) */
  playTick(urgent = false): void {
    if (urgent) {
      this.playTone(980, 0.045, 'square', 0.04, 0, 740);
      this.playFilteredNoise(0.025, 2400, 3.5, 0.03, 0, 0.002);
    } else {
      this.playTone(620, 0.03, 'triangle', 0.025);
    }
  }

  /** Electric stadium horn + shimmer triad when 3-win Powerplay Over activates */
  playPowerplayActivate(): void {
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((n, idx) => {
      this.playTone(n, 0.28, 'sawtooth', 0.032, idx * 0.045);
      this.playTone(n * 2, 0.22, 'sine', 0.04, idx * 0.045 + 0.02);
    });
    this.playFilteredNoise(0.38, 1200, 1.1, 0.045, 0.08, 0.12);
  }

  /** Triumphant stadium fanfare + filtered crowd cheer swell on Fan Rank Up */
  playRankUp(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((n, idx) => {
      this.playTone(n, 0.28, 'triangle', 0.075, idx * 0.075);
      this.playTone(n * 0.5, 0.3, 'sine', 0.045, idx * 0.075);
    });
    // Synthesized stadium crowd roar swell
    this.playFilteredNoise(0.75, 950, 0.85, 0.07, 0.12, 0.22);
    this.playFilteredNoise(0.65, 1650, 1.2, 0.045, 0.2, 0.2);
  }

  /** Warm daily check-in / Streak Freeze bell chime */
  playCheckIn(): void {
    this.playTone(523.25, 0.14, 'sine', 0.065, 0);
    this.playTone(659.25, 0.15, 'sine', 0.065, 0.07);
    this.playTone(1046.5, 0.24, 'triangle', 0.06, 0.14);
  }

  /** Crisp click when equipping a Pitch Theme or Card Frame */
  playEquip(): void {
    this.playTone(480, 0.06, 'sine', 0.055, 0, 720);
    this.playTone(880, 0.09, 'triangle', 0.045, 0.05);
  }

  playWin(): void {
    // Uplifting stadium chime chord (C5 -> E5 -> G5 -> C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'sine', 0.08, idx * 0.075);
    });
  }

  playLoss(): void {
    this.playTone(260, 0.16, 'triangle', 0.06, 0);
    this.playTone(196, 0.24, 'triangle', 0.06, 0.14);
  }
}

export const soundEngine = new SoundEngine();
