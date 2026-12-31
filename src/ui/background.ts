import { steamAssets } from '../config/content';
import { store } from '../state/store';
import { fitCanvas } from '../utils/canvas';
import { asset } from '../utils/dom';
import { clamp, isMobile, rand } from '../utils/math';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
}

let screenEnabled = true;
const dusts: Dust[] = [];

function isActive(): boolean {
  return screenEnabled && store.get().snowEnabled;
}

function syncVisibility(): void {
  const active = isActive();
  const c = document.getElementById('bg-snow');
  if (c) c.style.display = active ? 'block' : 'none';
  document.body.classList.toggle('snow-off', !store.get().snowEnabled || !screenEnabled);
}

export function setBackgroundEnabled(v: boolean): void {
  screenEnabled = v;
  syncVisibility();
}

/** Сбрасывает несколько лёгких снежинок с верхней грани карточки при наведении/тапе. */
export function burstSnow(rect: DOMRect): void {
  if (!isActive()) return;
  const count = isMobile() ? 8 : 13;
  for (let i = 0; i < count; i++) {
    if (dusts.length > 160) break;
    dusts.push({
      x: rect.left + rand(12, Math.max(16, rect.width - 12)),
      y: rect.top + rand(-2, 4),
      vx: rand(-24, 24),
      vy: rand(18, 65),
      r: rand(1.1, 2.4),
      life: rand(0.65, 1.3),
      max: 1.3,
    });
  }
}

function mountSteamBackdrop(): void {
  if (document.getElementById('steam-bg')) return;
  const bg = document.createElement('div');
  bg.id = 'steam-bg';
  bg.setAttribute('aria-hidden', 'true');
  const vignette = document.createElement('div');
  vignette.id = 'steam-vignette';
  vignette.setAttribute('aria-hidden', 'true');
  document.body.prepend(vignette);
  document.body.prepend(bg);

  const primary = asset(steamAssets.bg);
  bg.style.backgroundImage = `url("${primary}")`;
  const test = new Image();
  test.onerror = () => {
    bg.style.backgroundImage = `url("${steamAssets.bgFallback}")`;
  };
  test.src = primary;
}

export function initBackground(): void {
  mountSteamBackdrop();
  const canvas = document.getElementById('bg-snow') as HTMLCanvasElement;
  const mobile = isMobile();
  let flakes: Flake[] = [];

  const f = fitCanvas(canvas, (w, h) => {
    const count = mobile ? 32 : 56;
    flakes = Array.from({ length: count }, () => {
      const depth = rand(0.35, 1);
      return {
        x: rand(0, w),
        y: rand(0, h),
        r: 0.9 + depth * 2.2,
        vy: 14 + depth * 28,
        vx: rand(-4, 6),
        phase: rand(0, 6.28),
        alpha: 0.22 + depth * 0.45,
      };
    });
  });

  store.subscribe(syncVisibility);
  syncVisibility();

  let last = 0;
  let acc = 0;
  let bottomAccum = 0; // 0..1 за ~28 секунд

  const loop = (now: number): void => {
    requestAnimationFrame(loop);
    if (!isActive() || document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc < 1 / 35) return;
    const step = acc;
    acc = 0;

    bottomAccum = clamp(bottomAccum + step / 28, 0, 1);

    const { ctx, width: w, height: h } = f;
    ctx.clearRect(0, 0, w, h);
    const t = now / 1000;

    // Падающие снежинки
    ctx.fillStyle = '#eef4ff';
    for (const fl of flakes) {
      fl.y += fl.vy * step;
      fl.x += (fl.vx + Math.sin(t * 0.7 + fl.phase) * 10) * step;
      if (fl.y > h + 6) {
        fl.y = -6;
        fl.x = rand(0, w);
      }
      if (fl.x < -8) fl.x = w + 8;
      if (fl.x > w + 8) fl.x = -8;
      ctx.globalAlpha = fl.alpha;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r, 0, 6.283);
      ctx.fill();
    }

    // Осыпающийся снег с карточек
    for (let i = dusts.length - 1; i >= 0; i--) {
      const d = dusts[i] as Dust;
      d.life -= step;
      if (d.life <= 0) {
        dusts.splice(i, 1);
        continue;
      }
      d.vy += 45 * step;
      d.x += d.vx * step;
      d.y += d.vy * step;
      ctx.globalAlpha = clamp(d.life / d.max, 0, 1) * 0.75;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 6.283);
      ctx.fill();
    }

    // Тонкая органичная снежная кромка по нижнему краю (макс. 14–18px)
    if (bottomAccum > 0.02) {
      const maxH = (mobile ? 13 : 17) * bottomAccum;
      const grad = ctx.createLinearGradient(0, h - maxH - 4, 0, h);
      grad.addColorStop(0, 'rgba(232, 240, 255, 0.04)');
      grad.addColorStop(0.55, 'rgba(232, 240, 255, 0.24)');
      grad.addColorStop(1, 'rgba(240, 246, 255, 0.42)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h);
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const x = (w * i) / segs;
        const wave =
          Math.sin(i * 0.75 + 0.4) * 0.28 +
          Math.sin(i * 1.65 + 1.3) * 0.16 +
          Math.cos(i * 0.35) * 0.14;
        const y = h - maxH * (0.68 + wave * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  requestAnimationFrame(loop);
}
