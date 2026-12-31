import { h } from '../utils/dom';
import { sound } from '../audio/soundEngine';
import { bgm } from '../audio/bgm';
import { store } from '../state/store';
import { site } from '../config/content';

const ICON_ON =
  '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const ICON_OFF =
  '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>';
const ICON_SNOW =
  '<svg viewBox="0 0 24 24"><path d="M12 2v20M4.9 6.5l14.2 11M4.9 17.5l14.2-11M10 4l2 2 2-2M10 20l2-2 2 2M4 9l2.5.5L6 12M18 12l-.5 2.5L20 15"/></svg>';

export interface HeaderHandle {
  el: HTMLElement;
  setBack: (cb: (() => void) | null) => void;
}

export function createHeader(): HeaderHandle {
  const back = h('button', { class: 'btn ghost', style: 'display:none;padding:7px 14px;font-size:13px' }, '← В профиль');
  const snowBtn = h('button', {
    class: 'icon-btn snow-toggle',
    'aria-label': 'Снег',
    'aria-pressed': 'true',
    title: 'Снег вкл / выкл',
    html: ICON_SNOW,
  });
  const mute = h('button', { class: 'icon-btn', 'aria-label': 'Звук', 'aria-pressed': 'false', title: 'Звук вкл / выкл' });
  const el = h(
    'header',
    { class: 'topbar' },
    h('div', { class: 'logo' }, site.logo),
    h('nav', {}, h('span', {}, 'Магазин'), h('span', {}, 'Сообщество'), h('span', { class: 'active' }, 'Pek')),
    h('div', { class: 'spacer' }),
    back,
    snowBtn,
    mute,
  );
  const paint = (): void => {
    const st = store.get();
    mute.innerHTML = st.muted ? ICON_OFF : ICON_ON;
    mute.setAttribute('aria-pressed', String(st.muted));
    mute.setAttribute('aria-label', st.muted ? 'Включить звук' : 'Выключить звук');
    snowBtn.classList.toggle('off', !st.snowEnabled);
    snowBtn.setAttribute('aria-pressed', String(st.snowEnabled));
    snowBtn.setAttribute('aria-label', st.snowEnabled ? 'Выключить снег' : 'Включить снег');
  };
  snowBtn.addEventListener('click', () => {
    sound.unlock();
    sound.click();
    store.setSnowEnabled(!store.get().snowEnabled);
  });
  mute.addEventListener('click', () => {
    sound.unlock();
    bgm.unlock();
    const m = !store.get().muted;
    store.setMuted(m);
    sound.setMuted(m);
    if (!m) sound.click();
  });
  store.subscribe(paint);
  paint();

  let cb: (() => void) | null = null;
  back.addEventListener('click', () => cb?.());
  return {
    el,
    setBack(f) {
      cb = f;
      back.style.display = f ? '' : 'none';
    },
  };
}
