import { h } from '../utils/dom';
import { sound } from '../audio/soundEngine';

export interface ModalOptions {
  title: string;
  content: HTMLElement | string;
  actions?: { label: string; primary?: boolean; onClick?: () => void }[];
  onClose?: () => void;
}

export function openModal(opts: ModalOptions): () => void {
  const prevFocus = document.activeElement as HTMLElement | null;
  const body = typeof opts.content === 'string' ? h('div', { html: opts.content }) : opts.content;
  const closeBtn = h('button', { class: 'm-close', 'aria-label': 'Закрыть' }, '×');
  const modal = h('div', { class: 'modal glass', role: 'dialog', 'aria-modal': 'true' }, closeBtn, h('h2', {}, opts.title), body);
  const overlay = h('div', { class: 'modal-overlay' }, modal);
  let closed = false;

  const close = (): void => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    overlay.remove();
    document.body.classList.remove('noscroll');
    sound.close();
    prevFocus?.focus?.();
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };

  const actions = opts.actions ?? [{ label: 'Закрыть', primary: true }];
  const bar = h('div', { class: 'm-actions' });
  for (const a of actions) {
    const b = h('button', { class: 'btn' + (a.primary ? '' : ' ghost') }, a.label);
    b.addEventListener('click', () => {
      a.onClick?.();
      close();
    });
    bar.append(b);
  }
  modal.append(bar);

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  document.body.classList.add('noscroll');
  sound.open();
  (bar.querySelector('button') as HTMLElement | null)?.focus();
  return close;
}
