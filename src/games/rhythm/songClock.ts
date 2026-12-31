import { sound } from '../../audio/soundEngine';
import { store } from '../../state/store';

export interface SongClock {
  start(leadInMs: number): void;
  /** Миллисекунды песни (отрицательные во время lead-in). */
  now(): number;
  stop(): void;
  readonly ended: boolean;
  readonly usingFallback: boolean;
}

export class SynthClock implements SongClock {
  usingFallback = true;
  private zero = 0;
  private wallZero = 0;
  private started = false;
  constructor(
    private bpm: number,
    private offsetMs: number,
    private bars: number,
  ) {}
  start(leadInMs: number): void {
    const { startTime } = sound.startTrack(this.bpm, { bars: this.bars, delay: (leadInMs + this.offsetMs) / 1000 });
    this.zero = startTime - this.offsetMs / 1000;
    this.wallZero = performance.now() + leadInMs;
    this.started = true;
  }
  now(): number {
    if (!this.started) return -1e6;
    if (!sound.ready) return performance.now() - this.wallZero;
    return (sound.time - this.zero) * 1000;
  }
  stop(): void {
    sound.stopTrack();
    this.started = false;
  }
  get ended(): boolean {
    return this.started && this.now() > (this.bars * 4 * 60000) / this.bpm + this.offsetMs;
  }
}

export class HtmlAudioClock implements SongClock {
  usingFallback = false;
  private t0 = 0;
  private leadIn = 0;
  private requested = false;
  private fallback: SongClock | null = null;
  private lastAt = 0;
  private lastPerf = 0;
  private prev = -1e9;
  private unsub: (() => void) | null = null;

  constructor(
    private audio: HTMLAudioElement,
    private fallbackFactory: () => SongClock,
  ) {
    audio.muted = store.get().muted;
    this.unsub = store.subscribe(() => {
      audio.muted = store.get().muted;
    });
  }

  start(leadInMs: number): void {
    this.t0 = performance.now();
    this.leadIn = leadInMs;
    this.requested = false;
    this.prev = -1e9;
    this.lastAt = 0;
    this.lastPerf = 0;
  }

  private switchToFallback(): SongClock {
    if (this.fallback) return this.fallback;
    this.audio.pause();
    this.fallback = this.fallbackFactory();
    this.fallback.start(0);
    this.usingFallback = true;
    return this.fallback;
  }

  now(): number {
    if (this.fallback) return this.fallback.now();
    const perf = performance.now();
    const v = perf - this.t0 - this.leadIn;
    if (!this.requested) {
      if (v < 0) return v;
      this.requested = true;
      this.audio.muted = store.get().muted;
      this.audio.volume = 1;
      try {
        this.audio.currentTime = 0;
      } catch {
        /* ignore */
      }
      const p = this.audio.play();
      if (p) p.catch(() => this.switchToFallback());
      this.lastAt = 0;
      this.lastPerf = perf;
    }
    if (this.audio.ended) {
      const dur = Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0;
      return Math.max(this.prev, dur);
    }
    if (this.audio.error || (v > 1800 && this.audio.paused)) {
      return this.switchToFallback().now();
    }
    if (this.audio.paused || this.audio.currentTime === 0) return Math.min(v, 0);
    const at = this.audio.currentTime * 1000;
    if (at !== this.lastAt) {
      this.lastAt = at;
      this.lastPerf = perf;
    }
    const est = this.lastAt + Math.min(perf - this.lastPerf, 250);
    const val = est < this.prev && this.prev - est < 200 ? this.prev : est;
    this.prev = val;
    return val;
  }

  get ended(): boolean {
    return this.fallback ? this.fallback.ended : this.audio.ended;
  }

  stop(): void {
    this.audio.pause();
    try {
      this.audio.currentTime = 0;
    } catch {
      /* ignore */
    }
    this.fallback?.stop();
    this.unsub?.();
    this.unsub = null;
  }
}
