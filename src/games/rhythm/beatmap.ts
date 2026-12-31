import { mulberry32 } from '../../utils/math';

export interface Note {
  time: number; // секунды от начала трека (с учётом отсчёта)
  x: number; // 0..1
  y: number; // 0..1
  num: number; // номер в комбо-группе
  group: number;
  phrase: number;
  judged: boolean;
}

export const COUNT_IN_BEATS = 8;
export const TOTAL_BARS = 22; // 2 такта отсчёта + 20 тактов игры

/** Номера долей (0..15) внутри 4-тактовой фразы, на которые попадают ноты. */
const PHRASES: number[][] = [
  [0, 2, 4, 6, 8, 10, 12, 14],
  [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
  [0, 1, 2, 4, 5, 6, 8, 10, 11, 12, 13, 14],
  [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14],
  [0, 2, 4, 6, 8, 10, 12, 14],
];

export function generateBeatmap(bpm: number, seed = 2027): Note[] {
  const beat = 60 / bpm;
  const rnd = mulberry32(seed);
  const notes: Note[] = [];
  let x = 0.5;
  let y = 0.5;
  let group = 0;
  PHRASES.forEach((beats, phrase) => {
    let num = 0;
    beats.forEach((b) => {
      num++;
      if (num > 5) {
        num = 1;
        group++;
      }
      if (num === 1 && notes.length === 0) group = 0;
      let nx = x;
      let ny = y;
      for (let attempt = 0; attempt < 30; attempt++) {
        const ang = rnd() * Math.PI * 2;
        const d = 0.18 + rnd() * 0.12;
        nx = x + Math.cos(ang) * d;
        ny = y + Math.sin(ang) * d;
        nx = Math.min(0.88, Math.max(0.12, nx));
        ny = Math.min(0.88, Math.max(0.12, ny));
        const ok = notes.slice(-2).every((n) => Math.hypot(n.x - nx, n.y - ny) > 0.2);
        if (ok) break;
      }
      x = nx;
      y = ny;
      notes.push({
        time: (COUNT_IN_BEATS + phrase * 16 + b) * beat,
        x,
        y,
        num,
        group,
        phrase,
        judged: false,
      });
    });
    group++;
  });
  return notes;
}

import type { HitObj, OsuMap } from './osuParser';

export function fallbackOsuMap(bpm = 112): OsuMap {
  const beat = 60 / bpm;
  const objects: HitObj[] = generateBeatmap(bpm).map((n) => ({
    x: n.x * 512,
    y: n.y * 384,
    time: (n.time - COUNT_IN_BEATS * beat) * 1000,
    kind: 'circle',
    combo: n.num,
    colorIdx: n.group,
    hitSound: 0,
    judged: false,
  }));
  return {
    title: 'Vibe 2027',
    artist: 'Procedural',
    version: 'Fallback',
    cs: 4,
    ar: 5,
    od: 3,
    leadIn: 1500,
    offset: 0,
    beatLength: 60000 / bpm,
    objects,
    lastTime: objects.length ? (objects[objects.length - 1] as HitObj).time : 0,
  };
}
