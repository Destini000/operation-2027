/** Парсер .osu (стандартный режим) с полным построением траекторий слайдеров. Без зависимостей и DOM. */

export type ObjKind = 'circle' | 'slider' | 'spinner';

export interface Point {
  x: number;
  y: number;
}

export interface SliderData {
  curveType: string;
  slides: number;
  length: number;
  slideDuration: number;
  duration: number;
  endTime: number;
  path: Point[];
  cumLen: number[];
  edgeSounds: number[];
}

export interface HitObj {
  x: number;
  y: number;
  time: number;
  kind: ObjKind;
  combo: number;
  colorIdx: number;
  hitSound: number;
  slider?: SliderData;
  endTime?: number;
  judged: boolean;
}

export interface OsuMap {
  title: string;
  artist: string;
  version: string;
  cs: number;
  ar: number;
  od: number;
  leadIn: number;
  offset: number;
  beatLength: number;
  objects: HitObj[];
  lastTime: number;
}

export function preemptMs(ar: number): number {
  if (ar < 5) return 1200 + (600 * (5 - ar)) / 5;
  if (ar === 5) return 1200;
  return 1200 - (750 * (ar - 5)) / 5;
}
export function fadeInMs(ar: number): number {
  return 400 * Math.min(1, preemptMs(ar) / 450);
}
export function radiusOsu(cs: number): number {
  return 54.4 - 4.48 * cs;
}
export function hitWindows(od: number, soft = 1): { w300: number; w100: number; w50: number } {
  return { w300: (80 - 6 * od) * soft, w100: (140 - 8 * od) * soft, w50: (200 - 10 * od) * soft };
}

function clampVal(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// ---------- Кривые слайдеров ----------

function evalBezier(pts: Point[], t: number): Point {
  let cur = pts;
  while (cur.length > 1) {
    const next: Point[] = [];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i] as Point;
      const b = cur[i + 1] as Point;
      next.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    cur = next;
  }
  return cur[0] as Point;
}

function sampleBezier(allPts: Point[]): Point[] {
  if (allPts.length < 2) return allPts.slice();
  const segments: Point[][] = [];
  let cur: Point[] = [allPts[0] as Point];
  for (let i = 1; i < allPts.length; i++) {
    const prev = allPts[i - 1] as Point;
    const pt = allPts[i] as Point;
    if (pt.x === prev.x && pt.y === prev.y) {
      if (cur.length >= 2) segments.push(cur);
      cur = [pt];
    } else {
      cur.push(pt);
    }
  }
  if (cur.length >= 2) segments.push(cur);
  if (segments.length === 0) return [allPts[0] as Point];

  const out: Point[] = [];
  for (const seg of segments) {
    if (seg.length === 2) {
      if (out.length === 0) out.push(seg[0] as Point);
      out.push(seg[1] as Point);
      continue;
    }
    let polyLen = 0;
    for (let i = 1; i < seg.length; i++) polyLen += dist(seg[i - 1] as Point, seg[i] as Point);
    const steps = clampVal(Math.ceil(polyLen / 4), 12, 120);
    for (let s = 0; s <= steps; s++) {
      if (s === 0 && out.length > 0) continue;
      out.push(evalBezier(seg, s / steps));
    }
  }
  return out;
}

function sampleLinear(pts: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || dist(prev, p) > 1e-4) out.push(p);
  }
  return out.length ? out : pts.slice(0, 1);
}

function samplePerfectCircle(pts: Point[], targetLength: number): Point[] | null {
  if (pts.length !== 3 || targetLength <= 0) return null;
  const a = pts[0] as Point;
  const b = pts[1] as Point;
  const c = pts[2] as Point;
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-3) return null;

  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const R = Math.hypot(a.x - cx, a.y - cy);
  if (!Number.isFinite(R) || R < 1e-3 || R > 1e5) return null;

  const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.abs(cross) < 1e-3) return null;
  const sign = cross > 0 ? 1 : -1;
  const angA = Math.atan2(a.y - cy, a.x - cx);
  const totalAng = sign * (targetLength / R);
  const steps = clampVal(Math.ceil(targetLength / 4), 16, 160);
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const ang = angA + (totalAng * i) / steps;
    out.push({ x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang) });
  }
  return out;
}

function resamplePath(rawPts: Point[], targetLength: number): { path: Point[]; cumLen: number[] } {
  const first = rawPts[0] ?? { x: 0, y: 0 };
  if (targetLength <= 0 || rawPts.length < 2) {
    return { path: [first, { ...first }], cumLen: [0, 0] };
  }

  // Строим очищенный массив и накопленные длины
  const pts: Point[] = [first];
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < rawPts.length; i++) {
    const p = rawPts[i] as Point;
    const prev = pts[pts.length - 1] as Point;
    const seg = dist(prev, p);
    if (seg > 1e-5) {
      total += seg;
      pts.push(p);
      cum.push(total);
    }
  }
  if (pts.length < 2 || total <= 1e-5) {
    return { path: [first, { ...first }], cumLen: [0, 0] };
  }

  // Если путь короче targetLength — продлеваем последний ненулевой сегмент
  if (total < targetLength) {
    const p1 = pts[pts.length - 2] as Point;
    const p2 = pts[pts.length - 1] as Point;
    const seg = dist(p1, p2);
    const extra = targetLength - total;
    pts.push({ x: p2.x + ((p2.x - p1.x) / seg) * extra, y: p2.y + ((p2.y - p1.y) / seg) * extra });
    total = targetLength;
    cum.push(total);
  }

  // Равномерно семплируем от 0 до targetLength
  const steps = clampVal(Math.ceil(targetLength / 5), 8, 120);
  const path: Point[] = [];
  const cumLen: number[] = [];
  let idx = 0;
  for (let i = 0; i <= steps; i++) {
    const d = (targetLength * i) / steps;
    while (idx < cum.length - 2 && (cum[idx + 1] as number) < d) idx++;
    const d0 = cum[idx] as number;
    const d1 = cum[idx + 1] as number;
    const p0 = pts[idx] as Point;
    const p1 = pts[idx + 1] as Point;
    const frac = d1 > d0 ? clampVal((d - d0) / (d1 - d0), 0, 1) : 0;
    path.push({ x: p0.x + (p1.x - p0.x) * frac, y: p0.y + (p1.y - p0.y) * frac });
    cumLen.push(d);
  }
  return { path, cumLen };
}

function buildSliderPath(curveType: string, controlPts: Point[], length: number): { path: Point[]; cumLen: number[] } {
  let raw: Point[];
  if (curveType === 'L') {
    raw = sampleLinear(controlPts);
  } else if (curveType === 'P') {
    raw = samplePerfectCircle(controlPts, length) ?? sampleBezier(controlPts);
  } else {
    raw = sampleBezier(controlPts);
  }
  return resamplePath(raw, length);
}

/** Позиция и касательная на одном проходе слайдера при progress01 ∈ [0, 1]. */
export function sliderPosAt(slider: SliderData, progress01: number): { x: number; y: number; angle: number } {
  const { path, cumLen, length } = slider;
  if (path.length < 2 || length <= 0) {
    const p = path[0] ?? { x: 0, y: 0 };
    return { x: p.x, y: p.y, angle: 0 };
  }
  const target = clampVal(progress01, 0, 1) * length;
  let lo = 0;
  let hi = cumLen.length - 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((cumLen[mid + 1] as number) < target) lo = mid + 1;
    else hi = mid;
  }
  const d0 = cumLen[lo] as number;
  const d1 = cumLen[lo + 1] as number;
  const p0 = path[lo] as Point;
  const p1 = path[lo + 1] as Point;
  const f = d1 > d0 ? clampVal((target - d0) / (d1 - d0), 0, 1) : 0;
  return {
    x: p0.x + (p1.x - p0.x) * f,
    y: p0.y + (p1.y - p0.y) * f,
    angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
  };
}

/** Состояние шарика слайдера через elapsedMs миллисекунд от начала слайдера. */
export function sliderStateAt(
  slider: SliderData,
  elapsedMs: number,
): { x: number; y: number; angle: number; slideIndex: number; passProgress: number; forward: boolean } {
  const rawSlide = slider.slideDuration > 0 ? clampVal(elapsedMs / slider.slideDuration, 0, slider.slides) : slider.slides;
  const slideIndex = Math.min(slider.slides - 1, Math.floor(rawSlide));
  const local = rawSlide >= slider.slides ? 1 : rawSlide - slideIndex;
  const forward = slideIndex % 2 === 0;
  const passProgress = forward ? local : 1 - local;
  const pos = sliderPosAt(slider, passProgress);
  return {
    x: pos.x,
    y: pos.y,
    angle: forward ? pos.angle : pos.angle + Math.PI,
    slideIndex,
    passProgress,
    forward,
  };
}

// ---------- Парсер .osu ----------

interface Timing {
  time: number;
  beatLength: number;
  uninherited: boolean;
}

export function parseOsu(text: string): OsuMap {
  const lines = text.split(/\r?\n/);
  let section = '';
  const kv: Record<string, Record<string, string>> = {};
  const timings: Timing[] = [];
  const hitLines: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('[') && line.endsWith(']')) {
      section = line.slice(1, -1);
      continue;
    }
    if (section === 'TimingPoints') {
      const p = line.split(',');
      const time = Number(p[0]);
      const bl = Number(p[1]);
      if (!Number.isFinite(time) || !Number.isFinite(bl)) continue;
      const unin = p[6] === undefined ? bl > 0 : p[6].trim() === '1';
      timings.push({ time, beatLength: bl, uninherited: unin && bl > 0 });
    } else if (section === 'HitObjects') {
      hitLines.push(line);
    } else if (section === 'General' || section === 'Metadata' || section === 'Difficulty') {
      const i = line.indexOf(':');
      if (i > 0) {
        const bucket = (kv[section] ??= {});
        bucket[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
    }
  }
  // При равном time сначала uninherited (сбрасывает SV), затем inherited
  timings.sort((a, b) => a.time - b.time || (a.uninherited === b.uninherited ? 0 : a.uninherited ? -1 : 1));

  const num = (sec: string, key: string, def: number): number => {
    const v = Number(kv[sec]?.[key]);
    return Number.isFinite(v) && kv[sec]?.[key] !== undefined && kv[sec]?.[key] !== '' ? v : def;
  };

  const firstUn = timings.find((t) => t.uninherited);
  const offset = firstUn?.time ?? 0;
  const baseBeat = firstUn?.beatLength ?? 500;
  const sliderMult = num('Difficulty', 'SliderMultiplier', 1.4);

  const beatAt = (t: number): number => {
    let b = baseBeat;
    for (const tp of timings) {
      if (tp.time > t) break;
      if (tp.uninherited) b = tp.beatLength;
    }
    return b;
  };
  const svAt = (t: number): number => {
    let sv = 1;
    for (const tp of timings) {
      if (tp.time > t) break;
      if (tp.uninherited) sv = 1;
      else if (tp.beatLength < 0) sv = clampVal(-100 / tp.beatLength, 0.1, 10);
    }
    return sv;
  };

  const raw: HitObj[] = [];
  let combo = 0;
  let colorIdx = -1;
  let first = true;

  const parsed = hitLines
    .map((l) => l.split(','))
    .filter((p) => p.length >= 5 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])) && Number.isFinite(Number(p[2])))
    .sort((a, b) => Number(a[2]) - Number(b[2]));

  parsed.forEach((p) => {
    const x = Number(p[0]);
    const y = Number(p[1]);
    const time = Number(p[2]);
    const type = Number(p[3]) || 0;
    const hs = Number(p[4]) || 0;
    const isSpinner = (type & 8) !== 0;
    if (first || (type & 4) !== 0) {
      colorIdx += 1 + ((type >> 4) & 7);
      combo = 1;
      first = false;
    } else {
      combo++;
    }
    const c = combo;
    const ci = Math.max(0, colorIdx);

    if (isSpinner) {
      raw.push({ x: 256, y: 192, time, kind: 'spinner', combo: c, colorIdx: ci, hitSound: hs, endTime: Number(p[5]) || time, judged: false });
      return;
    }
    if ((type & 2) !== 0 && p[5]) {
      const tokens = p[5].split('|');
      const curveType = (tokens[0] ?? 'B').trim().toUpperCase();
      const ctrl: Point[] = [{ x, y }];
      for (let i = 1; i < tokens.length; i++) {
        const [px, py] = (tokens[i] ?? '').split(':');
        const nx = Number(px);
        const ny = Number(py);
        if (Number.isFinite(nx) && Number.isFinite(ny)) ctrl.push({ x: nx, y: ny });
      }
      const slides = Math.max(1, Math.round(Number(p[6]) || 1));
      const length = Math.max(0, Number(p[7]) || 0);
      const slideDuration = (length / (sliderMult * 100 * svAt(time))) * beatAt(time);
      const duration = slideDuration * slides;
      const endTime = time + duration;
      const edgeRaw = p[8] ? p[8].split('|').map((s) => Number(s)) : [];
      const edgeSounds: number[] = [];
      for (let i = 0; i <= slides; i++) {
        const v = edgeRaw[i];
        edgeSounds.push(v !== undefined && Number.isFinite(v) ? v : hs);
      }
      const { path, cumLen } = buildSliderPath(curveType, ctrl, length);
      const slider: SliderData = { curveType, slides, length, slideDuration, duration, endTime, path, cumLen, edgeSounds };
      raw.push({ x, y, time, kind: 'slider', combo: c, colorIdx: ci, hitSound: edgeSounds[0] ?? hs, slider, endTime, judged: false });
      return;
    }
    raw.push({ x, y, time, kind: 'circle', combo: c, colorIdx: ci, hitSound: hs, judged: false });
  });

  raw.sort((a, b) => a.time - b.time);
  let lastTime = 0;
  for (const o of raw) {
    const end = o.slider ? o.slider.endTime : o.time;
    if (end > lastTime) lastTime = end;
  }
  return {
    title: kv['Metadata']?.['Title'] ?? '',
    artist: kv['Metadata']?.['Artist'] ?? '',
    version: kv['Metadata']?.['Version'] ?? '',
    cs: num('Difficulty', 'CircleSize', 4),
    ar: num('Difficulty', 'ApproachRate', 5),
    od: num('Difficulty', 'OverallDifficulty', 5),
    leadIn: num('General', 'AudioLeadIn', 0),
    offset,
    beatLength: baseBeat,
    objects: raw,
    lastTime,
  };
}
