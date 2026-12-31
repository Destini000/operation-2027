import { achievementsText, type AchievementDef } from '../config/content';
import { store } from '../state/store';
import { sound } from '../audio/soundEngine';
import { h } from '../utils/dom';

const MAX_VISIBLE = 3;
const queue: AchievementDef[] = [];
let visible = 0;

function show(def: AchievementDef): void {
  const host = document.getElementById('toasts');
  if (!host) return;
  visible++;
  sound.achievement();
  const el = h(
    'div',
    { class: 'toast', role: 'status' },
    h('div', { class: 't-icon' }, def.icon),
    h(
      'div',
      { class: 't-body' },
      h('div', { class: 't-small' }, achievementsText.unlockedToast),
      h('div', { class: 't-title' }, def.title),
      h('div', { class: 't-desc' }, def.description),
    ),
  );
  host.append(el);
  window.setTimeout(() => {
    el.classList.add('out');
    window.setTimeout(() => {
      el.remove();
      visible--;
      next();
    }, 450);
  }, 4500);
}

function next(): void {
  while (visible < MAX_VISIBLE && queue.length) show(queue.shift() as AchievementDef);
}

/** Показывает произвольное уведомление в стиле тоста (без звука ачивки). */
export function showInfoToast(icon: string, title: string, desc: string): void {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = h(
    'div',
    { class: 'toast', role: 'status' },
    h('div', { class: 't-icon' }, icon),
    h('div', { class: 't-body' }, h('div', { class: 't-title' }, title), h('div', { class: 't-desc' }, desc)),
  );
  host.append(el);
  window.setTimeout(() => {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 450);
  }, 3500);
}

export function initToasts(): void {
  store.onAchievement((def) => {
    queue.push(def);
    next();
  });
}
