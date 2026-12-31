import { achievements, type AchievementDef, type AchievementId } from '../config/content';

export type MissionId = 'shooter' | 'rhythm';

export interface State {
  achievements: Partial<Record<AchievementId, number>>;
  missions: Record<MissionId, boolean>;
  attempts: Record<MissionId, number>;
  muted: boolean;
  snowEnabled: boolean;
  leveledUp2027: boolean;
  finalForced: boolean;
  giftOpened: boolean;
}

const KEY = 'op2027.save.v1';

function defaults(): State {
  return {
    achievements: {},
    missions: { shooter: false, rhythm: false },
    attempts: { shooter: 0, rhythm: 0 },
    muted: false,
    snowEnabled: true,
    leveledUp2027: false,
    finalForced: false,
    giftOpened: false,
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const p = JSON.parse(raw) as Partial<State>;
    const d = defaults();
    return {
      achievements: { ...d.achievements, ...(p.achievements ?? {}) },
      missions: { ...d.missions, ...(p.missions ?? {}) },
      attempts: { ...d.attempts, ...(p.attempts ?? {}) },
      muted: !!p.muted,
      snowEnabled: p.snowEnabled === undefined ? true : !!p.snowEnabled,
      leveledUp2027: !!p.leveledUp2027,
      finalForced: !!p.finalForced,
      giftOpened: !!p.giftOpened,
    };
  } catch {
    return defaults();
  }
}

let state: State = load();
const subs = new Set<() => void>();
const achSubs = new Set<(def: AchievementDef) => void>();

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* приватный режим — игнорируем */
  }
}

function emit(): void {
  subs.forEach((f) => f());
}

export const store = {
  get(): State {
    return state;
  },
  subscribe(fn: () => void): () => void {
    subs.add(fn);
    return () => subs.delete(fn);
  },
  onAchievement(fn: (def: AchievementDef) => void): () => void {
    achSubs.add(fn);
    return () => achSubs.delete(fn);
  },
  unlock(id: AchievementId): boolean {
    if (state.achievements[id]) return false;
    state.achievements[id] = Date.now();
    save();
    const def = achievements.find((a) => a.id === id);
    if (def) achSubs.forEach((f) => f(def));
    emit();
    return true;
  },
  completeMission(m: MissionId): void {
    state.missions[m] = true;
    save();
    emit();
  },
  addAttempt(m: MissionId): void {
    state.attempts[m] += 1;
    save();
    emit();
  },
  setMuted(v: boolean): void {
    state.muted = v;
    save();
    emit();
  },
  setSnowEnabled(v: boolean): void {
    state.snowEnabled = v;
    save();
    emit();
  },
  setLeveledUp2027(): void {
    if (state.leveledUp2027) return;
    state.leveledUp2027 = true;
    save();
    emit();
  },
  forceFinal(): void {
    state.finalForced = true;
    save();
    emit();
  },
  setGiftOpened(): void {
    state.giftOpened = true;
    save();
    emit();
  },
  isFinalUnlocked(): boolean {
    return true;
  },
  missionsDone(): number {
    return (state.missions.shooter ? 1 : 0) + (state.missions.rhythm ? 1 : 0);
  },
  unlockedCount(): number {
    return Object.keys(state.achievements).length;
  },
  reset(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    location.reload();
  },
};
