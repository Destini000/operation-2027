import { sound } from '../../audio/soundEngine';
import { store } from '../../state/store';
import { fitCanvas, type FitCanvas } from '../../utils/canvas';
import { clamp, isMobile, rand } from '../../utils/math';
import { rhythmText } from '../../config/content';
import {
  fadeInMs,
  hitWindows,
  preemptMs,
  radiusOsu,
  sliderPosAt,
  sliderStateAt,
  type HitObj,
  type OsuMap,
  type SliderData,
} from './osuParser';
import type { SongClock } from './songClock';
import { playGo, playHit } from './hitsounds';

type Grade = 300 | 100 | 50 | 0;
export type RhythmPhase = 'COUNTDOWN' | 'PLAYING';

const COLORS = ['#6366f1', '#a855f7', '#38bdf8'];
const GRADE_COLOR: Record<number, string> = { 300: '#38bdf8', 100: '#86efac', 50: '#fbbf24', 0: '#f87171' };
const LABELS = ['3', '2', '1', rhythmText.go];

export interface RhythmResult {
  score: number;
  accuracy: number;
  maxCombo: number;
  n300: number;
  n100: number;
  n50: number;
  miss: number;
  rank: string;
  early: boolean;
}

export interface RhythmCallbacks {
  onPhase: (p: RhythmPhase) => void;
  onHud: (score: number, acc: number, combo: number, progress: number, songTimeMs: number, usingFallback: boolean) => void;
  onCountdown: (label: string | null) => void;
  onFinish: (r: RhythmResult) => void;
}

export interface RhythmOptions {
  map: OsuMap;
  clock: SongClock;
  bg: HTMLImageElement | null;
  touchMode: boolean;
  cb: RhythmCallbacks;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface ActiveSlider {
  obj: HitObj;
  slider: SliderData;
  inputKind: 'mouse' | 'key' | 'touch';
  pointerId: number | null;
  tracking: boolean;
  released: boolean;
  heldMs: number;
  lastTickTime: number;
  nextEdge: number;
  followScale: number;
}

export class RhythmGame {
  private f: FitCanvas;
  private objs: HitObj[];
  private map: OsuMap;
  private clock: SongClock;
  private bg: HTMLImageElement | null;
  private touchMode: boolean;
  private cb: RhythmCallbacks;
  private raf = 0;
  private phase: RhythmPhase = 'COUNTDOWN';
  private cdStart = 0;
  private lastK = -1;
  private begun = false;
  private finished = false;
  private destroyed = false;

  private preempt: number;
  private fadeIn: number;
  private win: { w300: number; w100: number; w50: number };

  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private counts = { 300: 0, 100: 0, 50: 0, 0: 0 };
  private fade = new Map<HitObj, { t: number; grade: Grade }>();
  private missedSliders = new Map<HitObj, number>();
  private activeSliders: ActiveSlider[] = [];
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private sparks: Spark[] = [];
  private comboPulse = 0;

  private pointers = new Map<number, { x: number; y: number; type: string }>();
  private mouse = { x: -999, y: -999 };
  private mouseDown = false;
  private heldKeys = new Set<string>();

  private mobile = isMobile();
  private cleanups: (() => void)[] = [];
  private lastFrame = 0;
  private g = { s: 1, ox: 0, oy: 0, r: 30 };

  constructor(
    private canvas: HTMLCanvasElement,
    o: RhythmOptions,
  ) {
    this.map = o.map;
    this.clock = o.clock;
    this.bg = o.bg;
    this.touchMode = o.touchMode;
    this.cb = o.cb;
    this.objs = o.map.objects.map((x) => ({ ...x, judged: false }));
    this.preempt = preemptMs(o.map.ar);
    this.fadeIn = fadeInMs(o.map.ar);
    this.win = hitWindows(o.map.od, o.touchMode ? 1.3 : 1);
    this.f = fitCanvas(canvas);
    store.addAttempt('rhythm');
    this.bind();
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)['__rhythmDebug'] = {
        phase: () => this.phase,
        songTime: () => this.clock.now(),
        activeSliders: () => this.activeSliders.length,
        upcoming: () => {
          const rect = this.canvas.getBoundingClientRect();
          return this.objs
            .filter((x) => !x.judged)
            .slice(0, 5)
            .map((x) => {
              const p = this.pos(x);
              return {
                time: x.time,
                kind: x.kind,
                endTime: x.slider?.endTime ?? x.time,
                clientX: rect.left + p.x,
                clientY: rect.top + p.y,
              };
            });
        },
      };
    }
  }

  private bind(): void {
    const c = this.canvas;
    const toLocal = (e: PointerEvent): { x: number; y: number } => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent): void => {
      e.preventDefault();
      const { x, y } = toLocal(e);
      this.pointers.set(e.pointerId, { x, y, type: e.pointerType });
      if (e.pointerType === 'mouse') {
        this.mouse = { x, y };
        this.mouseDown = true;
      }
      this.tap(x, y, e.pointerType === 'touch' ? 'touch' : 'mouse', e.pointerId);
    };
    const move = (e: PointerEvent): void => {
      const { x, y } = toLocal(e);
      if (this.pointers.has(e.pointerId)) {
        this.pointers.set(e.pointerId, { x, y, type: e.pointerType });
      }
      if (e.pointerType === 'mouse') this.mouse = { x, y };
    };
    const up = (e: PointerEvent): void => {
      this.pointers.delete(e.pointerId);
      if (e.pointerType === 'mouse') this.mouseDown = false;
    };
    const keyDown = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'x' || k === 'я' || k === 'ч') {
        e.preventDefault();
        if (e.repeat) return;
        this.heldKeys.add(k);
        this.tap(this.mouse.x, this.mouse.y, 'key', null);
      }
    };
    const keyUp = (e: KeyboardEvent): void => {
      this.heldKeys.delete(e.key.toLowerCase());
    };
    const onBlur = (): void => {
      this.heldKeys.clear();
      this.pointers.clear();
      this.mouseDown = false;
    };
    const prevent = (e: Event): void => e.preventDefault();
    c.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    c.addEventListener('touchstart', prevent, { passive: false });
    c.addEventListener('dblclick', prevent);
    c.addEventListener('contextmenu', prevent);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', onBlur);
    this.cleanups.push(() => {
      c.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      c.removeEventListener('touchstart', prevent);
      c.removeEventListener('dblclick', prevent);
      c.removeEventListener('contextmenu', prevent);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', onBlur);
    });
  }

  private toScreen(x: number, y: number): { x: number; y: number } {
    return { x: this.g.ox + x * this.g.s, y: this.g.oy + y * this.g.s };
  }

  private pos(o: HitObj): { x: number; y: number } {
    return this.toScreen(o.x, o.y);
  }

  private tap(px: number, py: number, kind: 'mouse' | 'key' | 'touch', pointerId: number | null): void {
    if (this.phase !== 'PLAYING' || this.finished) return;
    const t = this.clock.now();
    for (const o of this.objs) {
      if (o.judged) continue;
      const dt = t - o.time;
      if (dt < -this.win.w50) break;
      if (dt > this.win.w50) continue;
      const p = this.pos(o);
      if (Math.hypot(p.x - px, p.y - py) <= this.g.r * 1.15) {
        if (o.kind === 'slider' && o.slider) {
          this.startSlider(o, o.slider, t, kind, pointerId);
        } else {
          const a = Math.abs(dt);
          this.judge(o, a <= this.win.w300 ? 300 : a <= this.win.w100 ? 100 : 50);
        }
        return;
      }
    }
  }

  private startSlider(o: HitObj, slider: SliderData, t: number, inputKind: 'mouse' | 'key' | 'touch', pointerId: number | null): void {
    o.judged = true;
    playHit(slider.edgeSounds[0] ?? o.hitSound);
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += 30;
    this.comboPulse = 1;
    const p = this.pos(o);
    const col = COLORS[o.colorIdx % 3] as string;
    this.rings.push({ x: p.x, y: p.y, r: this.g.r, color: col, life: 0.4 });
    this.spawnSparks(p.x, p.y, col, this.mobile ? 5 : 10);
    this.activeSliders.push({
      obj: o,
      slider,
      inputKind,
      pointerId,
      tracking: true,
      released: false,
      heldMs: 0,
      lastTickTime: Math.max(t, o.time),
      nextEdge: 1,
      followScale: 0.25,
    });
  }

  private spawnSparks(x: number, y: number, col: string, cnt: number): void {
    for (let i = 0; i < cnt; i++) {
      const ang = rand(0, 6.283);
      const s = rand(60, 220);
      this.sparks.push({ x, y, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, life: rand(0.3, 0.6), color: col });
    }
  }

  private recordResultAt(x: number, y: number, grade: Grade, playMissSound = true): void {
    this.counts[grade]++;
    if (grade === 0) {
      this.combo = 0;
      if (playMissSound) sound.hitsound(0);
      this.floaters.push({ x, y, text: 'MISS', color: GRADE_COLOR[0] as string, life: 0.8 });
      return;
    }
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += grade * (1 + Math.floor(this.combo / 10));
    this.comboPulse = 1;
    const col = GRADE_COLOR[grade] as string;
    this.floaters.push({ x, y, text: String(grade), color: col, life: 0.8 });
    this.rings.push({ x, y, r: this.g.r, color: col, life: 0.5 });
    this.spawnSparks(x, y, col, this.mobile ? 8 : 16);
  }

  private judge(o: HitObj, grade: Grade): void {
    o.judged = true;
    this.fade.set(o, { t: 0, grade });
    const p = this.pos(o);
    if (grade === 0) {
      if (o.kind === 'slider') this.missedSliders.set(o, this.clock.now());
      this.recordResultAt(p.x, p.y, 0, true);
      return;
    }
    playHit(o.hitSound);
    this.recordResultAt(p.x, p.y, grade, false);
  }

  private updateSliders(t: number, dt: number): void {
    const followR = this.g.r * (this.touchMode ? 2.6 : 2.3);
    for (let i = this.activeSliders.length - 1; i >= 0; i--) {
      const as = this.activeSliders[i] as ActiveSlider;
      const { obj, slider } = as;
      const elapsed = Math.max(0, t - obj.time);
      const st = sliderStateAt(slider, elapsed);
      const ball = this.toScreen(st.x, st.y);

      // Проверяем удержание кнопки / пальца
      let down = false;
      let cursor: { x: number; y: number } | null = null;
      if (as.inputKind === 'touch') {
        const pt = as.pointerId !== null ? this.pointers.get(as.pointerId) : undefined;
        if (pt) {
          down = true;
          cursor = pt;
        }
      } else {
        down = this.mouseDown || this.heldKeys.size > 0;
        cursor = this.mouse;
      }

      if (!down) {
        as.released = true;
        as.tracking = false;
      } else if (!as.released && cursor) {
        const inside = Math.hypot(cursor.x - ball.x, cursor.y - ball.y) <= followR;
        as.tracking = inside;
        if (inside) {
          const clampedT = Math.min(t, slider.endTime);
          if (clampedT > as.lastTickTime) as.heldMs += clampedT - as.lastTickTime;
        }
      } else {
        as.tracking = false;
      }

      as.followScale = clamp(as.followScale + (as.tracking ? 8 : -10) * dt, 0, 1);

      // Развороты на промежуточных рёбрах (1..slides-1)
      while (as.nextEdge < slider.slides && t >= obj.time + as.nextEdge * slider.slideDuration) {
        if (as.tracking) {
          playHit(slider.edgeSounds[as.nextEdge] ?? 0);
          this.combo++;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.score += 30;
          this.comboPulse = 1;
          const edgePos = sliderPosAt(slider, as.nextEdge % 2 === 1 ? 1 : 0);
          const ep = this.toScreen(edgePos.x, edgePos.y);
          this.rings.push({ x: ep.x, y: ep.y, r: this.g.r * 0.9, color: COLORS[obj.colorIdx % 3] as string, life: 0.4 });
        }
        as.nextEdge++;
      }

      as.lastTickTime = Math.max(as.lastTickTime, Math.min(t, slider.endTime));

      // Финиш слайдера
      if (t >= slider.endTime) {
        if (as.tracking) playHit(slider.edgeSounds[slider.slides] ?? 0);
        const ratio = slider.duration > 0 ? clamp(as.heldMs / slider.duration, 0, 1) : 1;
        let grade: Grade;
        if (slider.duration < 180 && !as.released && ratio >= 0.45) grade = 300;
        else if (ratio >= 0.7) grade = 300;
        else if (ratio >= 0.4) grade = 100;
        else if (ratio >= 0.15) grade = 50;
        else grade = 0;

        const endPos = sliderPosAt(slider, slider.slides % 2 === 1 ? 1 : 0);
        const ep = this.toScreen(endPos.x, endPos.y);
        this.recordResultAt(ep.x, ep.y, grade, true);
        this.activeSliders.splice(i, 1);
      }
    }
  }

  private accuracy(): number {
    const n = this.counts[300] + this.counts[100] + this.counts[50] + this.counts[0];
    if (!n) return 1;
    return (300 * this.counts[300] + 100 * this.counts[100] + 50 * this.counts[50]) / (300 * n);
  }

  begin(): void {
    if (this.begun) return;
    this.begun = true;
    this.phase = 'COUNTDOWN';
    this.cdStart = performance.now();
    this.lastFrame = this.cdStart;
    this.cb.onPhase('COUNTDOWN');
    this.raf = requestAnimationFrame(this.loop);
  }

  finishEarly(): void {
    this.finish(true);
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.clock.stop();
    this.cleanups.forEach((c) => c());
    this.f.destroy();
    if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>)['__rhythmDebug'];
  }

  private loop = (now: number): void => {
    if (this.destroyed || this.finished) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.updateFx(dt);

    if (this.phase === 'COUNTDOWN') {
      const el = performance.now() - this.cdStart;
      const k = Math.floor(el / 1000);
      if (k >= 4) {
        this.cb.onCountdown(null);
        this.phase = 'PLAYING';
        this.cb.onPhase('PLAYING');
        this.clock.start(Math.max(this.map.leadIn, this.preempt + 300));
      } else {
        if (k !== this.lastK) {
          this.lastK = k;
          sound.countdownTick(k === 3);
          if (k === 3) playGo();
          this.cb.onCountdown(LABELS[k] as string);
        }
        this.draw(-1e6, (el % 1000) / 1000, LABELS[k] as string);
        return;
      }
    }

    this.layout();
    const t = this.clock.now();
    for (const o of this.objs) {
      if (o.judged) continue;
      if (t > o.time + this.win.w50) this.judge(o, 0);
      else if (o.time > t) break;
    }
    this.updateSliders(t, dt);

    const total = this.map.lastTime + 2000;
    this.cb.onHud(this.score, this.accuracy(), this.combo, clamp(t / total, 0, 1), t, this.clock.usingFallback);
    this.draw(t, 0, null);
    if (t > total || (t > 5000 && this.clock.ended)) this.finish(false);
  };

  private updateFx(dt: number): void {
    for (const [o, f] of this.fade) {
      f.t += dt;
      if (f.t > 0.4) this.fade.delete(o);
    }
    this.comboPulse = Math.max(0, this.comboPulse - dt * 4);
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i] as Floater;
      f.life -= dt;
      f.y -= 40 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i] as Ring;
      r.life -= dt;
      r.r += 90 * dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i] as Spark;
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96;
      s.vy *= 0.96;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  private finish(early: boolean): void {
    if (this.finished) return;
    this.finished = true;
    cancelAnimationFrame(this.raf);
    this.activeSliders.length = 0;
    const n300 = this.counts[300];
    const n100 = this.counts[100];
    const n50 = this.counts[50];
    const miss = this.counts[0];
    const n = n300 + n100 + n50 + miss;
    const acc = this.accuracy();
    const r3 = n ? n300 / n : 0;
    const r5 = n ? n50 / n : 0;
    let rank = 'D';
    if (acc >= 1 && n > 0) rank = 'SS';
    else if (r3 > 0.9 && r5 < 0.01 && miss === 0) rank = 'S';
    else if ((r3 > 0.8 && miss === 0) || r3 > 0.9) rank = 'A';
    else if ((r3 > 0.7 && miss === 0) || r3 > 0.8) rank = 'B';
    else if (r3 > 0.6) rank = 'C';
    store.completeMission('rhythm');
    store.unlock('perfectRhythm');
    store.unlock('nightRhythm');
    sound.win();
    this.cb.onFinish({ score: this.score, accuracy: acc, maxCombo: this.maxCombo, n300, n100, n50, miss, rank, early });
  }

  private layout(): void {
    const { width: W, height: H } = this.f;
    const margin = 16;
    const top = 64;
    const bottom = 56;
    const effR = radiusOsu(this.map.cs) * (this.touchMode ? 1.28 : 1);
    const s = Math.max(0.1, Math.min((W - 2 * margin) / (512 + 2 * effR), (H - top - bottom) / (384 + 2 * effR)));
    this.g = { s, ox: (W - 512 * s) / 2, oy: top + (H - top - bottom - 384 * s) / 2, r: effR * s };
  }

  private drawReverseArrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, r: number, pulse: number): void {
    const sz = r * (0.42 + 0.08 * pulse);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.5, r * 0.11);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = this.mobile ? 4 : 12;
    ctx.beginPath();
    ctx.moveTo(-sz * 0.6, 0);
    ctx.lineTo(sz * 0.6, 0);
    ctx.moveTo(sz * 0.1, -sz * 0.5);
    ctx.lineTo(sz * 0.6, 0);
    ctx.lineTo(sz * 0.1, sz * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  private draw(t: number, cdFrac: number, label: string | null): void {
    const { ctx, width: W, height: H } = this.f;
    this.layout();
    const { r } = this.g;
    ctx.clearRect(0, 0, W, H);
    const bl = this.map.beatLength || 500;
    let pulse = 0;
    if (t > -1e5) {
      const ph = (t - this.map.offset) / bl;
      pulse = Math.pow(1 - (ph - Math.floor(ph)), 3);
    }
    if (this.bg && this.bg.complete && this.bg.naturalWidth) {
      const sc = Math.max(W / this.bg.naturalWidth, H / this.bg.naturalHeight) * (1 + 0.012 * pulse);
      const bw = this.bg.naturalWidth * sc;
      const bh = this.bg.naturalHeight * sc;
      ctx.drawImage(this.bg, (W - bw) / 2, (H - bh) / 2, bw, bh);
      ctx.fillStyle = `rgba(5,6,15,${0.7 - 0.06 * pulse})`;
      ctx.fillRect(0, 0, W, H);
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0d1024');
      bg.addColorStop(1, '#1d1740');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const rg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.6);
      rg.addColorStop(0, `rgba(99,102,241,${0.08 + pulse * 0.12})`);
      rg.addColorStop(1, 'rgba(99,102,241,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.strokeStyle = 'rgba(168,85,247,0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(this.g.ox, this.g.oy, 512 * this.g.s, 384 * this.g.s);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (label !== null) {
      const sc = 1.3 - 0.3 * Math.min(1, cdFrac * 3);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(sc, sc);
      ctx.globalAlpha = 1 - Math.max(0, cdFrac - 0.75) * 3;
      ctx.fillStyle = label === rhythmText.go ? '#fbbf24' : '#e0e7ff';
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 30;
      ctx.font = `900 ${Math.round(Math.min(W, H) * 0.3)}px system-ui, sans-serif`;
      ctx.fillText(label, 0, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }

    // follow-линии
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(199,210,254,0.22)';
    for (let i = 0; i < this.objs.length - 1; i++) {
      const a = this.objs[i] as HitObj;
      const b = this.objs[i + 1] as HitObj;
      if (a.colorIdx !== b.colorIdx || a.kind === 'spinner') continue;
      const aEnd = a.slider ? a.slider.endTime : a.time;
      if (b.time - this.preempt > t || aEnd - t < -50) continue;
      if (!a.slider && a.judged) continue;
      const pa = a.slider
        ? (() => {
            const ep = sliderPosAt(a.slider, a.slider.slides % 2 === 1 ? 1 : 0);
            return this.toScreen(ep.x, ep.y);
          })()
        : this.pos(a);
      const pb = this.pos(b);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Тела слайдеров (от поздних к ранним)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = this.objs.length - 1; i >= 0; i--) {
      const o = this.objs[i] as HitObj;
      const sl = o.slider;
      if (o.kind !== 'slider' || !sl) continue;
      if (t < o.time - this.preempt || t > sl.endTime + 220) continue;
      const missedAt = this.missedSliders.get(o);
      let alpha = clamp((t - (o.time - this.preempt)) / this.fadeIn, 0, 1);
      if (t > sl.endTime) alpha *= clamp(1 - (t - sl.endTime) / 220, 0, 1);
      if (missedAt !== undefined) alpha *= clamp(1 - (t - missedAt) / 260, 0, 1);
      if (alpha <= 0.01) continue;

      const col = COLORS[o.colorIdx % 3] as string;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      sl.path.forEach((p, k) => {
        const sx = this.g.ox + p.x * this.g.s;
        const sy = this.g.oy + p.y * this.g.s;
        if (k) ctx.lineTo(sx, sy);
        else ctx.moveTo(sx, sy);
      });
      // Светлая окантовка + тёмная подложка + цветная полупрозрачная заливка + тонкий блик
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = r * 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(11,14,28,0.82)';
      ctx.lineWidth = r * 1.72;
      ctx.stroke();
      ctx.strokeStyle = col + '66';
      ctx.lineWidth = r * 1.72;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = r * 0.28;
      ctx.stroke();

      // Стрелки разворота
      if (sl.slides > 1) {
        const curSlide = t <= o.time ? 0 : Math.floor((t - o.time) / sl.slideDuration);
        const rem = sl.slides - 1 - curSlide;
        if (rem > 0) {
          // Стрелка на конце (progress = 1) нужна, пока впереди есть разворот на нечётном ребре
          const nextOdd = curSlide % 2 === 0 ? curSlide + 1 : curSlide + 2;
          if (nextOdd < sl.slides) {
            const endPt = sliderPosAt(sl, 1);
            const ep = this.toScreen(endPt.x, endPt.y);
            this.drawReverseArrow(ctx, ep.x, ep.y, endPt.angle + Math.PI, r, pulse);
          }
          // Стрелка на старте (progress = 0) нужна, пока впереди есть разворот на чётном ребре >= 2
          const nextEven = curSlide % 2 === 1 ? curSlide + 1 : curSlide + 2;
          if (nextEven < sl.slides) {
            const stPt = sliderPosAt(sl, 0);
            const sp = this.toScreen(stPt.x, stPt.y);
            this.drawReverseArrow(ctx, sp.x, sp.y, stPt.angle, r, pulse);
          }
        }
      }
      ctx.restore();
    }

    // Кружки, головы слайдеров и спиннеры (от поздних к ранним)
    for (let i = this.objs.length - 1; i >= 0; i--) {
      const o = this.objs[i] as HitObj;
      const p = this.pos(o);
      const col = COLORS[o.colorIdx % 3] as string;
      if (o.judged) {
        const f = this.fade.get(o);
        if (!f || f.grade === 0) continue;
        const k = f.t / 0.4;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (1 + k * 0.5), 0, 6.283);
        ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      const dt = o.time - t;
      if (dt > this.preempt) continue;
      const alpha = clamp((this.preempt - dt) / this.fadeIn, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = col;
      ctx.shadowBlur = this.mobile ? 6 : 16;
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.18)');
      g.addColorStop(1, col + 'cc');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.283);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${Math.round(r * 0.85)}px system-ui, sans-serif`;
      ctx.fillText(o.kind === 'spinner' ? '★' : String(o.combo), p.x, p.y + 2);
      const ar = r * (1 + 2.5 * clamp(dt / this.preempt, 0, 1));
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(r, ar), 0, 6.283);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Шарики активных слайдеров и Follow Circle
    const followBase = r * (this.touchMode ? 2.6 : 2.3);
    for (const as of this.activeSliders) {
      const { obj, slider } = as;
      if (t < obj.time || t > slider.endTime) continue;
      const st = sliderStateAt(slider, t - obj.time);
      const bp = this.toScreen(st.x, st.y);
      const col = COLORS[obj.colorIdx % 3] as string;

      if (as.followScale > 0.02) {
        const fr = followBase * (0.65 + 0.35 * as.followScale);
        ctx.save();
        ctx.globalAlpha = 0.85 * as.followScale;
        ctx.fillStyle = col + '22';
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, fr, 0, 6.283);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.shadowColor = col;
        ctx.shadowBlur = this.mobile ? 6 : 16;
        ctx.stroke();
        ctx.restore();
      }

      // Slider ball
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = this.mobile ? 8 : 20;
      const bg = ctx.createRadialGradient(bp.x, bp.y, r * 0.1, bp.x, bp.y, r * 0.88);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.45, col + 'ee');
      bg.addColorStop(1, col + '88');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, r * 0.88, 0, 6.283);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // Эффекты попаданий
    for (const rg of this.rings) {
      ctx.globalAlpha = clamp(rg.life / 0.5, 0, 1);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, 6.283);
      ctx.stroke();
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = clamp(s.life / 0.5, 0, 1);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.font = '800 22px system-ui, sans-serif';
    for (const f of this.floaters) {
      ctx.globalAlpha = clamp(f.life / 0.4, 0, 1);
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 12;
      ctx.fillText(f.text, f.x, f.y - r - 8);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    if (this.combo > 1) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#e0e7ff';
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 14;
      ctx.font = `800 ${Math.round(34 * (1 + this.comboPulse * 0.25))}px system-ui, sans-serif`;
      ctx.fillText(this.combo + '×', 20, H - 18);
      ctx.shadowBlur = 0;
    }
  }
}
