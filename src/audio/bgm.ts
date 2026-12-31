import { store } from '../state/store';
import { asset } from '../utils/dom';

export type BgmMode = 'normal' | 'duck' | 'off';

const VOL: Record<BgmMode, number> = {
  normal: 0.28,
  duck: 0.15,
  off: 0,
};

class BgmController {
  private audio: HTMLAudioElement;
  private mode: BgmMode = 'normal';
  private unlocked = false;
  private fadeTimer: number | null = null;
  private failed = false;

  constructor() {
    const a = new Audio(asset('assets/bgm.mp3'));
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    a.muted = store.get().muted;
    a.setAttribute('playsinline', '');
    a.addEventListener('error', () => {
      this.failed = true;
    });
    this.audio = a;

    store.subscribe(() => {
      const m = store.get().muted;
      this.audio.muted = m;
      if (m) {
        this.clearFade();
        this.audio.pause();
      } else if (this.unlocked && this.mode !== 'off') {
        this.playWithFade(VOL[this.mode], 900);
      }
    });

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)['__bgmDebug'] = () => ({
        mode: this.mode,
        unlocked: this.unlocked,
        paused: this.audio.paused,
        muted: this.audio.muted,
        volume: Number(this.audio.volume.toFixed(3)),
        currentTime: Number(this.audio.currentTime.toFixed(2)),
      });
    }
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeTo(target: number, durationMs: number, pauseAtZero = false): void {
    this.clearFade();
    const start = this.audio.volume;
    const steps = Math.max(1, Math.round(durationMs / 30));
    let i = 0;
    this.fadeTimer = window.setInterval(() => {
      i++;
      const t = Math.min(1, i / steps);
      this.audio.volume = Math.max(0, Math.min(1, start + (target - start) * t));
      if (i >= steps) {
        this.clearFade();
        if (pauseAtZero && target <= 0.001) this.audio.pause();
      }
    }, 30);
  }

  private playWithFade(target: number, durationMs: number): void {
    if (this.failed || store.get().muted || target <= 0) return;
    if (this.audio.paused) {
      this.audio.volume = 0;
      const p = this.audio.play();
      if (p) {
        p.then(() => {
          if (this.mode !== 'off' && !store.get().muted) {
            this.fadeTo(VOL[this.mode], durationMs, false);
          } else {
            this.audio.pause();
          }
        }).catch(() => {
          /* autoplay заблокирован до следующего жеста */
        });
      }
    } else {
      this.fadeTo(target, durationMs, false);
    }
  }

  /** Вызывать при первом взаимодействии пользователя (для autoplay-политики). */
  unlock(): void {
    this.unlocked = true;
    if (this.mode !== 'off' && !store.get().muted && this.audio.paused) {
      this.playWithFade(VOL[this.mode], 1200);
    }
  }

  setMode(m: BgmMode): void {
    if (this.mode === m) return;
    this.mode = m;
    if (m === 'off') {
      if (!this.audio.paused) this.fadeTo(0, 400, true);
      else this.clearFade();
      return;
    }
    if (this.unlocked && !store.get().muted) {
      this.playWithFade(VOL[m], 900);
    }
  }
}

export const bgm = new BgmController();
