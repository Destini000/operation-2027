import { burstSnow } from './background';

const WAVES = [
  'M0,8 L0,5.2 C70,1.2 140,6.2 230,3.2 C320,0.6 410,5.8 520,2.6 C630,0.4 740,5.4 850,2.8 C920,1.4 970,3.6 1000,5.2 L1000,8 Z',
  'M0,8 L0,4.8 C95,2.0 180,5.8 290,2.4 C390,0.8 480,5.2 600,2.2 C710,0.6 820,5.6 920,3.0 C965,2.0 985,3.8 1000,4.8 L1000,8 Z',
  'M0,8 L0,5.4 C85,1.8 175,4.8 265,2.2 C365,0.4 470,6.0 580,2.8 C695,0.8 790,4.8 895,2.2 C945,1.2 978,3.6 1000,5.4 L1000,8 Z',
];

/**
 * Добавляет на верхние грани панелей `.snow-cap` мягкие полупрозрачные
 * снежные «шапочки», которые нарастают за 22–28 секунд и деликатно
 * стряхиваются при наведении курсора или тапе.
 */
export function attachSnowCaps(container: HTMLElement): () => void {
  const panels = Array.from(container.querySelectorAll<HTMLElement>('.snow-cap'));
  const cleanups: (() => void)[] = [];

  panels.forEach((panel, idx) => {
    const cap = document.createElement('div');
    cap.className = 'snow-cap-el';
    cap.setAttribute('aria-hidden', 'true');
    const path = WAVES[idx % WAVES.length] as string;
    cap.innerHTML = `<svg viewBox="0 0 1000 8" preserveAspectRatio="none"><defs><linearGradient id="sc${idx}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f4f8ff" stop-opacity="0.72"/><stop offset="100%" stop-color="#dbeafe" stop-opacity="0.06"/></linearGradient></defs><path d="${path}" fill="url(#sc${idx})"/></svg>`;
    panel.prepend(cap);

    let level = 0;
    let lastShake = 0;
    let growTimer = 0;

    const apply = (val: number, durSec: number): void => {
      level = val;
      cap.style.transition = `transform ${durSec}s ease-out, opacity ${durSec}s ease-out`;
      cap.style.transform = `scaleY(${(0.1 + val * 0.9).toFixed(3)})`;
      cap.style.opacity = String(Number((val * 0.92).toFixed(3)));
    };

    // Старт плавного нарастания
    apply(0, 0);
    growTimer = window.setTimeout(() => apply(1, 22 + (idx % 3) * 3), 250 + idx * 180);

    const shake = (): void => {
      const now = performance.now();
      if (now - lastShake < 1400 || level < 0.25) return;
      lastShake = now;
      window.clearTimeout(growTimer);
      burstSnow(panel.getBoundingClientRect());
      apply(0.15, 0.35);
      growTimer = window.setTimeout(() => apply(1, 24), 450);
    };

    panel.addEventListener('mouseenter', shake);
    panel.addEventListener('pointerdown', shake);
    cleanups.push(() => {
      window.clearTimeout(growTimer);
      panel.removeEventListener('mouseenter', shake);
      panel.removeEventListener('pointerdown', shake);
      cap.remove();
    });
  });

  return () => cleanups.forEach((c) => c());
}
