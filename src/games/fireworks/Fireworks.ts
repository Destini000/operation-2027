import { sound } from '../../audio/soundEngine';
import { fitCanvas, type FitCanvas } from '../../utils/canvas';
import { clamp, isMobile, pick, rand } from '../../utils/math';

interface Rocket {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  color: string;
  trail: { x: number; y: number }[];
  loud: boolean;
}
interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

const PALETTE = ['#6366f1', '#a855f7', '#38bdf8', '#c084fc', '#fbbf24', '#f0abfc', '#7dd3fc'];

export class Fireworks {
  private f: FitCanvas;
  private rockets: Rocket[] = [];
  private parts: P[] = [];
  private raf = 0;
  private last = 0;
  private auto = 1;
  private running = false;
  private mobile = isMobile();
  private vis = (): void => {
    if (document.hidden) this.pause();
    else if (this.running) this.resume();
  };

  constructor(canvas: HTMLCanvasElement) {
    this.f = fitCanvas(canvas);
  }

  start(): void {
    this.running = true;
    document.addEventListener('visibilitychange', this.vis);
    this.resume();
  }
  private resume(): void {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }
  private pause(): void {
    cancelAnimationFrame(this.raf);
  }
  destroy(): void {
    this.running = false;
    this.pause();
    document.removeEventListener('visibilitychange', this.vis);
    this.f.destroy();
  }

  /** Запускает ракету в точку (x, y) — координаты в CSS-пикселях canvas. */
  launch(x: number, y: number, loud = true): void {
    const { width: w, height: h } = this.f;
    const sx = clamp(x + rand(-80, 80), 20, w - 20);
    const T = 0.8;
    this.rockets.push({
      x: sx,
      y: h,
      tx: x,
      ty: y,
      vx: (x - sx) / T,
      vy: (y - h) / T,
      color: pick(PALETTE),
      trail: [],
      loud,
    });
    if (loud) sound.firework(true);
  }

  /** Мгновенный взрыв (конфетти/салют) в точке. */
  burst(x: number, y: number, n?: number, colors: string[] = PALETTE): void {
    const count = n ?? (this.mobile ? 50 : 80);
    const kind = Math.random();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.05, 0.05);
      const sp = kind < 0.5 ? rand(90, 230) : 170 + (i % 2) * 70;
      const c = pick(colors);
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.9, 1.6), max: 1.6, color: c, size: rand(1.8, 3.2) });
    }
  }

  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const { ctx, width: w, height: h } = this.f;

    this.auto -= dt;
    if (this.auto <= 0) {
      this.auto = rand(1.4, 2.4);
      this.launch(rand(w * 0.1, w * 0.9), rand(h * 0.1, h * 0.45), false);
    }

    ctx.clearRect(0, 0, w, h);
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i] as Rocket;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 10) r.trail.shift();
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      r.trail.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      if (r.y <= r.ty) {
        this.rockets.splice(i, 1);
        this.burst(r.x, r.y);
      }
    }
    ctx.globalAlpha = 1;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i] as P;
      p.life -= dt;
      if (p.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += 120 * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  };
}
