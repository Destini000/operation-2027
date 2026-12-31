import { sound } from '../../audio/soundEngine';
import { asset } from '../../utils/dom';

const FILES = ['soft-hitclap.wav', 'soft-hitfinish.wav', 'soft-hitfinish2.wav'] as const;
const raw: (Promise<ArrayBuffer | null> | null)[] = [null, null, null];
const decoded: (AudioBuffer | null)[] = [null, null, null];
let decoding = false;

export function preloadHitsounds(): void {
  FILES.forEach((f, i) => {
    if (raw[i]) return;
    raw[i] = fetch(asset('assets/osu/' + f))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
  });
}

/** Вызывать после sound.unlock() (внутри клика пользователя). */
export function decodeHitsounds(): void {
  if (decoding) return;
  decoding = true;
  FILES.forEach((_f, i) => {
    void (raw[i] ?? Promise.resolve(null)).then(async (buf) => {
      if (buf) decoded[i] = await sound.decode(buf);
    });
  });
}

export function playHit(hitSound: number): void {
  sound.softHit();
  if (hitSound & 8) sound.playSample(decoded[0] ?? null, 0.35);
  if (hitSound & 4) sound.playSample(decoded[1] ?? null, 0.4);
  if (hitSound & 2) sound.playSample(decoded[0] ?? null, 0.2);
}

export function playGo(): void {
  sound.playSample(decoded[2] ?? null, 0.45);
}
