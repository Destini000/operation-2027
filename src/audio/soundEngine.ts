/**
 * Процедурный синтезатор на Web Audio API — никаких внешних аудиофайлов.
 * Все методы безопасно ничего не делают, пока AudioContext не создан
 * (создаётся при первом жесте пользователя через sound.unlock()).
 */
import { store } from '../state/store';

type Grade = 300 | 100 | 50 | 0;

const NOTE = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);
// Прогрессия Am – F – C – G (MIDI-ноты аккорда и баса)
const CHORDS: { bass: number; tones: number[] }[] = [
  { bass: 33, tones: [57, 60, 64, 69] }, // Am
  { bass: 29, tones: [53, 57, 60, 65] }, // F
  { bass: 36, tones: [55, 60, 64, 67] }, // C
  { bass: 31, tones: [55, 59, 62, 67] }, // G
];

export interface TrackOptions {
  ambient?: boolean;
  /** Задержка старта в секундах (по умолчанию 0.25). */
  delay?: number;
  /** Сколько тактов играть (по умолчанию — бесконечно). */
  bars?: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private delay!: DelayNode;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  get time(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = store.get().muted ? 0 : 0.8;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.7;
      this.musicBus.connect(this.master);
      // эхо для арпеджио/колокольчиков
      this.delay = ctx.createDelay(1);
      this.delay.delayTime.value = 0.27;
      const fb = ctx.createGain();
      fb.gain.value = 0.35;
      const dg = ctx.createGain();
      dg.gain.value = 0.4;
      this.delay.connect(fb).connect(this.delay);
      this.delay.connect(dg).connect(this.musicBus);
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume();
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  async decode(buf: ArrayBuffer): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try {
      return await this.ctx.decodeAudioData(buf.slice(0));
    } catch {
      return null;
    }
  }

  playSample(buf: AudioBuffer | null, vol: number): void {
    const ctx = this.ctx;
    if (!ctx || !buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.sfxBus);
    src.start();
  }

  countdownTick(final: boolean): void {
    if (final) {
      [1047, 1319, 1568].forEach((f) => this.tone(f, 'triangle', 0.25, 0.12, 0, { release: 0.3 }));
    } else {
      this.tone(880, 'triangle', 0.08, 0.15);
    }
  }

  softHit(): void {
    this.tone(1400, 'sine', 0.05, 0.08);
  }

  setMuted(m: boolean): void {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.03);
  }

  // ---------- примитивы ----------
  private tone(
    freq: number,
    type: OscillatorType,
    dur: number,
    vol: number,
    when = 0,
    opts: { attack?: number; release?: number; slideTo?: number; bus?: AudioNode; echo?: boolean; detune?: number } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const atk = opts.attack ?? 0.005;
    const rel = opts.release ?? Math.max(0.03, dur * 0.6);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.slideTo), t + dur);
    if (opts.detune) osc.detune.value = opts.detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    osc.connect(g).connect(opts.bus ?? this.sfxBus);
    if (opts.echo) g.connect(this.delay);
    osc.start(t);
    osc.stop(t + dur + rel + 0.05);
  }

  private noise(dur: number, filt: BiquadFilterType, freq: number, vol: number, when = 0, bus?: AudioNode, sweepTo?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filt;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus ?? this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ---------- интерфейс ----------
  click(): void {
    this.tone(660, 'triangle', 0.06, 0.12);
    this.tone(990, 'sine', 0.05, 0.06, 0.02);
  }
  hover(): void {
    this.tone(1200, 'sine', 0.03, 0.025);
  }
  open(): void {
    this.tone(440, 'triangle', 0.1, 0.1);
    this.tone(660, 'triangle', 0.14, 0.1, 0.07);
  }
  close(): void {
    this.tone(660, 'triangle', 0.08, 0.08);
    this.tone(440, 'triangle', 0.12, 0.08, 0.06);
  }
  /** Фирменный звук ачивки в стиле Steam. */
  achievement(): void {
    this.tone(784, 'sine', 0.12, 0.2, 0, { echo: false });
    this.tone(1175, 'sine', 0.16, 0.2, 0.1);
    this.tone(1568, 'triangle', 0.4, 0.16, 0.2, { release: 0.4 });
    this.tone(2349, 'sine', 0.5, 0.05, 0.28, { release: 0.5 });
    this.noise(0.4, 'highpass', 6000, 0.03, 0.2);
  }
  pickup(): void {
    this.tone(523, 'square', 0.07, 0.08);
    this.tone(784, 'square', 0.07, 0.08, 0.06);
    this.tone(1047, 'square', 0.12, 0.08, 0.12);
  }
  petals(): void {
    for (let i = 0; i < 6; i++) this.tone(1200 + i * 220, 'sine', 0.12, 0.05, i * 0.05, { release: 0.3 });
  }
  confetti(): void {
    this.noise(0.25, 'bandpass', 3000, 0.25, 0, undefined, 800);
    for (let i = 0; i < 5; i++) this.tone(880 * Math.pow(1.26, i), 'triangle', 0.15, 0.08, 0.05 + i * 0.06);
  }
  stamp(): void {
    this.tone(115, 'sine', 0.09, 0.35, 0, { slideTo: 42, release: 0.06 });
    this.noise(0.08, 'bandpass', 900, 0.3, 0, undefined, 300);
    this.noise(0.14, 'highpass', 3200, 0.08, 0.04);
  }
  crunch(): void {
    for (let i = 0; i < 4; i++) {
      this.noise(0.045, 'bandpass', 2400 + i * 450, 0.24, i * 0.055, undefined, 1100);
    }
  }
  levelUp(): void {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
      this.tone(f, 'triangle', 0.22, 0.14, i * 0.085, { release: 0.45, echo: true });
    });
  }

  // ---------- шутер ----------
  shoot(): void {
    this.tone(880, 'square', 0.05, 0.025, 0, { slideTo: 330, release: 0.02 });
  }
  explosion(big = false): void {
    this.noise(big ? 0.6 : 0.25, 'lowpass', big ? 2200 : 1400, big ? 0.5 : 0.22, 0, undefined, 120);
    this.tone(big ? 110 : 140, 'sine', big ? 0.5 : 0.2, big ? 0.4 : 0.2, 0, { slideTo: 30 });
  }
  hurt(): void {
    this.tone(200, 'sawtooth', 0.2, 0.18, 0, { slideTo: 60 });
    this.noise(0.15, 'lowpass', 800, 0.2);
  }
  slowmo(): void {
    this.tone(400, 'sawtooth', 1.4, 0.15, 0, { slideTo: 40, release: 0.8 });
    this.noise(1.2, 'bandpass', 3000, 0.12, 0, undefined, 200);
  }
  shield(): void {
    [392, 494, 587, 784].forEach((f, i) => this.tone(f, 'sine', 0.8, 0.12, 0.2 + i * 0.05, { release: 0.8 }));
    this.tone(1568, 'triangle', 1.2, 0.06, 0.4, { release: 1 });
  }
  revive(): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 'triangle', 0.2, 0.12, 0.6 + i * 0.09, { release: 0.5 }));
  }
  gameOver(): void {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 'triangle', 0.3, 0.15, i * 0.2, { release: 0.4 }));
  }
  win(): void {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 'square', 0.14, 0.09, i * 0.11, { release: 0.3 }));
  }

  // ---------- ритм ----------
  hitsound(grade: Grade): void {
    if (grade === 300) {
      this.tone(1568, 'sine', 0.2, 0.18, 0, { release: 0.3 });
      this.tone(2093, 'triangle', 0.15, 0.1, 0, { release: 0.3 });
    } else if (grade === 100) {
      this.tone(1175, 'sine', 0.14, 0.15, 0, { release: 0.2 });
    } else if (grade === 50) {
      this.tone(880, 'triangle', 0.1, 0.12);
    } else {
      this.tone(110, 'sawtooth', 0.12, 0.12, 0, { slideTo: 70 });
    }
  }

  // ---------- салют ----------
  firework(loud = true): void {
    const v = loud ? 1 : 0.35;
    this.tone(300, 'sine', 0.5, 0.06 * v, 0, { slideTo: 1400, release: 0.05 });
    this.noise(0.7, 'lowpass', 2500, 0.3 * v, 0.5, undefined, 200);
    this.tone(90, 'sine', 0.4, 0.3 * v, 0.5, { slideTo: 30 });
    for (let i = 0; i < 4; i++) this.tone(2000 + Math.random() * 2000, 'sine', 0.1, 0.03 * v, 0.55 + i * 0.07);
  }

  // ---------- музыка ----------
  startTrack(bpm: number, opts: TrackOptions = {}): { startTime: number; beat: number } {
    this.stopTrack();
    const ctx = this.ctx;
    const beat = 60 / bpm;
    const startTime = (ctx ? ctx.currentTime : 0) + (opts.delay ?? 0.25);
    if (!ctx) return { startTime, beat };
    const step = beat / 4;
    const totalSteps = opts.bars ? opts.bars * 16 : Infinity;
    let next = 0; // индекс 16-й доли
    const ambient = !!opts.ambient;
    const vol = ambient ? 0.55 : 1;

    const schedule = (): void => {
      while (next < totalSteps) {
        const t = startTime + next * step;
        if (t > ctx.currentTime + 0.15) break;
        this.playStep(next, t, beat, ambient, vol);
        next++;
      }
      if (next >= totalSteps && ctx.currentTime > startTime + totalSteps * step + 3) this.stopTrack();
    };
    schedule();
    this.timer = window.setInterval(schedule, 25);
    return { startTime, beat };
  }

  stopTrack(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private at(t: number, freq: number, type: OscillatorType, dur: number, vol: number, extra: { release?: number; echo?: boolean; attack?: number; slideTo?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const rel = extra.release ?? Math.max(0.03, dur * 0.5);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (extra.slideTo) osc.frequency.exponentialRampToValueAtTime(extra.slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (extra.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    osc.connect(g).connect(this.musicBus);
    if (extra.echo) g.connect(this.delay);
    osc.start(t);
    osc.stop(t + dur + rel + 0.05);
  }

  private noiseAt(t: number, dur: number, filt: BiquadFilterType, freq: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filt;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.musicBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  private playStep(i: number, t: number, beat: number, ambient: boolean, vol: number): void {
    const s = i % 16; // доля внутри такта
    const bar = Math.floor(i / 16);
    const chord = CHORDS[bar % 4] as { bass: number; tones: number[] };

    // kick на каждую долю
    if (s % 4 === 0) {
      this.at(t, 130, 'sine', 0.14, (ambient ? 0.22 : 0.5) * vol, { slideTo: 42, release: 0.05 });
    }
    // clap/snare на 2 и 4
    if (!ambient && (s === 4 || s === 12)) {
      this.noiseAt(t, 0.14, 'bandpass', 1800, 0.22);
    }
    // hi-hat на оффбитах (8-е)
    if (s % 4 === 2) this.noiseAt(t, 0.05, 'highpass', 7500, ambient ? 0.035 : 0.07);
    else if (!ambient && s % 2 === 1) this.noiseAt(t, 0.025, 'highpass', 9000, 0.025);

    // бас: синкопа 1, 1.5(&), 3
    if (s === 0 || s === 6 || s === 8 || s === 14) {
      const f = NOTE(chord.bass + (s === 14 ? 12 : 0));
      this.at(t, f, 'sawtooth', beat * 0.35, 0.11 * vol, { release: 0.08 });
    }
    // арпеджио по 8-м
    if (s % 2 === 0) {
      const idx = [0, 1, 2, 3, 2, 1, 2, 3][s / 2] as number;
      this.at(t, NOTE((chord.tones[idx] as number) + 12), 'triangle', beat * 0.22, 0.09 * vol, { echo: true, release: 0.12 });
    }
    // колокольчики раз в 2 такта
    if (s === 0 && bar % 2 === 0) {
      const f = NOTE((chord.tones[3] as number) + 24);
      this.at(t, f, 'sine', 0.5, 0.07 * vol, { echo: true, release: 1.2 });
      this.at(t, f * 2.01, 'sine', 0.3, 0.025 * vol, { echo: true, release: 0.9 });
    }
    if (s === 8 && bar % 2 === 1) {
      const f = NOTE((chord.tones[2] as number) + 24);
      this.at(t, f, 'sine', 0.4, 0.06 * vol, { echo: true, release: 1 });
    }
    // подкладка (пэд) раз в такт
    if (s === 0) {
      chord.tones.slice(0, 3).forEach((n) => this.at(t, NOTE(n), 'sine', beat * 3.6, 0.035 * vol, { attack: 0.25, release: 0.5 }));
    }
  }

  /** Финальный аккорд после трека. */
  finale(): void {
    [57, 64, 69, 72, 76].forEach((n, i) => this.tone(NOTE(n), 'triangle', 1.2, 0.1, i * 0.04, { release: 1.5, echo: true }));
  }
}

export const sound = new SoundEngine();
