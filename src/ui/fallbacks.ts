import { escapeHtml } from '../utils/dom';

let uid = 0;
const id = (p: string): string => `${p}${uid++}`;

export function avatarSvg(letter = 'P'): string {
  const g = id('av');
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>
<rect width="120" height="120" fill="url(#${g})"/>
<g stroke="#e0e7ff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"><path d="M20 20v20M10 30h20M100 90v16M92 98h16"/></g>
<circle cx="90" cy="28" r="3" fill="#fff" opacity=".8"/><circle cx="26" cy="92" r="2" fill="#fff" opacity=".7"/>
<text x="60" y="78" text-anchor="middle" font-family="Segoe UI,Arial" font-weight="800" font-size="64" fill="#fff">${escapeHtml(letter)}</text>
</svg>`;
}

export function gameCoverSvg(title: string, c1: string, c2: string): string {
  const g = id('gc');
  return `<svg viewBox="0 0 300 140" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="300" height="140" fill="url(#${g})"/>
<circle cx="250" cy="30" r="50" fill="#fff" opacity=".07"/><circle cx="40" cy="120" r="60" fill="#000" opacity=".15"/>
<path d="M0 100 L80 60 L140 95 L210 50 L300 100 V140 H0Z" fill="#000" opacity=".2"/>
<text x="150" y="76" text-anchor="middle" font-family="Segoe UI,Arial" font-weight="800" font-size="${title.length > 14 ? 20 : 26}" fill="#fff" style="paint-order:stroke" stroke="#000" stroke-opacity=".35" stroke-width="3">${escapeHtml(title)}</text>
</svg>`;
}

export function photoPlaceholderSvg(path: string, caption: string, hint: string, n: number): string {
  const g = id('ph');
  const hue = [250, 275, 205, 290, 230, 195, 265, 215][n % 8] as number;
  return `<svg viewBox="0 0 300 240" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,28%)"/><stop offset="1" stop-color="hsl(${hue + 40},70%,16%)"/></linearGradient></defs>
<rect width="300" height="240" fill="url(#${g})"/>
<g stroke="#fff" stroke-opacity=".12" stroke-width="2"><path d="M0 200 Q75 150 150 190 T300 170"/><path d="M0 220 Q90 180 160 215 T300 200"/></g>
<g transform="translate(150 92)" fill="none" stroke="#c7d2fe" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".85">
<rect x="-34" y="-22" width="68" height="46" rx="8"/><circle cx="0" cy="1" r="13"/><path d="M-14 -22l5-8h18l5 8"/></g>
<text x="150" y="160" text-anchor="middle" font-family="Segoe UI,Arial" font-size="15" font-weight="700" fill="#fff">${escapeHtml(caption)}</text>
<text x="150" y="184" text-anchor="middle" font-family="Segoe UI,Arial" font-size="11" fill="#c7d2fe" opacity=".85">${escapeHtml(hint)}</text>
<text x="150" y="202" text-anchor="middle" font-family="Consolas,monospace" font-size="12" fill="#38bdf8">${escapeHtml(path)}</text>
</svg>`;
}

export function qrPlaceholderSvg(label: string): string {
  const cells: string[] = [];
  let s = 7;
  const rnd = (): number => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const N = 21;
  const finder = (x: number, y: number): boolean => (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (finder(x, y)) continue;
      if (rnd() > 0.5) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
  const f = (x: number, y: number): string =>
    `<g transform="translate(${x} ${y})"><rect width="7" height="7"/><rect x="1" y="1" width="5" height="5" fill="#fff"/><rect x="2" y="2" width="3" height="3"/></g>`;
  return `<svg viewBox="-2 -2 25 27" xmlns="http://www.w3.org/2000/svg"><rect x="-2" y="-2" width="25" height="27" fill="#fff" rx="1.5"/>
<g fill="#1b2838">${cells.join('')}${f(0, 0)}${f(N - 7, 0)}${f(0, N - 7)}</g>
<text x="10.5" y="23.3" text-anchor="middle" font-size="1.7" font-family="Consolas,monospace" fill="#6366f1">${escapeHtml(label)}</text></svg>`;
}

export function badgeSvg(): string {
  const g = id('bd');
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset=".5" stop-color="#a855f7"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
<path d="M32 3 55 13v18c0 15-10 26-23 30C19 57 9 46 9 31V13z" fill="#1b2838" stroke="url(#${g})" stroke-width="3"/>
<path d="M32 14c-6 6-9 11-9 17 0 6 4 10 9 12 5-2 9-6 9-12 0-6-3-11-9-17z" fill="url(#${g})"/>
<circle cx="27" cy="31" r="2.3" fill="#1b2838"/><circle cx="37" cy="31" r="2.3" fill="#1b2838"/>
</svg>`;
}

export function flowerSvg(): string {
  return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M24 27 C23 34 25 39 22 45" stroke="#86efac" stroke-width="2.4"/>
  <path d="M23 36 C18 34 15 35 14 38 C17 40 21 39 23 36 Z" fill="#4ade80" fill-opacity=".45" stroke="#86efac" stroke-width="1.6"/>
  <path d="M24 19 C19 10 29 9 24 19 Z" fill="#f5d0fe" fill-opacity=".85" stroke="#e879f9" stroke-width="1.7"/>
  <path d="M24 19 C32 13 36 22 26 22 Z" fill="#e9d5ff" fill-opacity=".85" stroke="#c084fc" stroke-width="1.7"/>
  <path d="M25 22 C33 27 26 34 23 25 Z" fill="#fbcfe8" fill-opacity=".85" stroke="#f472b6" stroke-width="1.7"/>
  <path d="M23 25 C16 32 11 24 21 22 Z" fill="#ddd6fe" fill-opacity=".85" stroke="#a78bfa" stroke-width="1.7"/>
  <path d="M22 21 C12 18 15 10 23 19 Z" fill="#f5d0fe" fill-opacity=".85" stroke="#e879f9" stroke-width="1.7"/>
  <circle cx="24" cy="21" r="3.6" fill="#fde047" stroke="#f59e0b" stroke-width="1.5"/>
</g></svg>`;
}

export function giftKitSvg(): string {
  const g = id('kit');
  return `<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"><animate attributeName="stop-color" values="#38bdf8;#a855f7;#34d399;#38bdf8" dur="6s" repeatCount="indefinite"/></stop><stop offset="1" stop-color="#a855f7"><animate attributeName="stop-color" values="#a855f7;#6366f1;#38bdf8;#a855f7" dur="6s" repeatCount="indefinite"/></stop></linearGradient></defs>
<rect x="10" y="60" width="220" height="100" rx="12" fill="#171a21" stroke="url(#${g})" stroke-width="3"/>
${Array.from({ length: 4 }, (_, r) => Array.from({ length: 12 }, (_, c) => `<rect x="${20 + c * 17.5}" y="${72 + r * 20}" width="14" height="15" rx="3" fill="url(#${g})" opacity="${0.5 + ((r * 3 + c) % 4) * 0.12}"/>`).join('')).join('')}
<path d="M290 50c-30 0-45 25-45 60s15 55 45 55 45-20 45-55-15-60-45-60z" fill="#171a21" stroke="url(#${g})" stroke-width="3"/>
<path d="M290 50v48M245 100h90" stroke="url(#${g})" stroke-width="2.5"/>
<ellipse cx="290" cy="80" rx="6" ry="12" fill="url(#${g})"/>
</svg>`;
}
