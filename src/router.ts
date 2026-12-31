import { mountHub } from './ui/profile';
import { mountShooter } from './games/shooter/shooterScreen';
import { mountRhythm } from './games/rhythm/rhythmScreen';
import { mountFinal } from './ui/memoryRoom';
import { bgm } from './audio/bgm';
import type { HeaderHandle } from './ui/header';

export type Screen = 'hub' | 'shooter' | 'rhythm' | 'final';

export function createRouter(root: HTMLElement, header: HeaderHandle): { go: (s: Screen) => void } {
  let cleanup: (() => void) | null = null;
  let current: Screen | null = null;

  const go = (s: Screen): void => {
    if (current === s) return;
    cleanup?.();
    cleanup = null;
    current = s;
    window.scrollTo(0, 0);
    header.setBack(s === 'hub' ? null : () => go('hub'));
    bgm.setMode(s === 'rhythm' ? 'off' : s === 'shooter' ? 'duck' : 'normal');
    switch (s) {
      case 'hub':
        cleanup = mountHub(root, go);
        break;
      case 'shooter':
        cleanup = mountShooter(root, go);
        break;
      case 'rhythm':
        cleanup = mountRhythm(root, go);
        break;
      case 'final':
        cleanup = mountFinal(root, go);
        break;
    }
  };
  return { go };
}
