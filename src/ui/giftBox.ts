import { gift, memoryRoomText } from '../config/content';
import { store } from '../state/store';
import { sound } from '../audio/soundEngine';
import { h, imgWithFallback, svgEl } from '../utils/dom';
import { giftKitSvg, qrPlaceholderSvg } from './fallbacks';
import type { Fireworks } from '../games/fireworks/Fireworks';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

function deliveryBlock(): HTMLElement {
  if (gift.isDelivered) {
    const copy = h('button', { class: 'btn' }, gift.copyLabel);
    copy.addEventListener('click', async () => {
      sound.click();
      const ok = await copyText(gift.ozonCode.replace(/\s/g, ''));
      if (ok) {
        copy.textContent = gift.copiedLabel;
        window.setTimeout(() => (copy.textContent = gift.copyLabel), 2000);
      }
    });
    return h(
      'div',
      { class: 'delivery delivered' },
      h('div', { class: 'qr' }, imgWithFallback(gift.qrImage, 'QR Ozon', svgEl(qrPlaceholderSvg('ozon-qr.png')))),
      h(
        'div',
        { class: 'pickup' },
        h('div', { class: 'label' }, 'Код получения Ozon'),
        h('div', { class: 'code' }, gift.ozonCode),
        copy,
        h('div', { class: 'label', style: 'margin-top:14px' }, 'Пункт выдачи'),
        h('div', { class: 'addr' }, '📍 ' + gift.pickupAddress),
        h('div', { class: 'addr small' }, '🕘 ' + gift.pickupHours),
      ),
    );
  }

  const copyTrack = h('button', { class: 'btn ghost small' }, gift.copyTrackLabel);
  copyTrack.addEventListener('click', async () => {
    sound.click();
    const ok = await copyText(gift.trackNumber);
    if (ok) {
      copyTrack.textContent = gift.copiedLabel;
      window.setTimeout(() => (copyTrack.textContent = gift.copyTrackLabel), 2000);
    }
  });

  const trackLink = h(
    'a',
    { class: 'btn', href: gift.trackUrl, target: '_blank', rel: 'noopener noreferrer' },
    '📦 ' + gift.trackLabel,
  );

  return h(
    'div',
    { class: 'delivery waiting certificate' },
    h('div', { class: 'cert-title' }, '✦ ' + gift.certificateTitle + ' ✦'),
    h('div', { class: 'cert-status' }, h('i', { class: 'dot' }), gift.deliveryStatus),
    h(
      'div',
      { class: 'track-row' },
      h('span', { class: 'track-num' }, gift.trackNumber),
      copyTrack,
    ),
    trackLink,
    h('p', { class: 'cert-note' }, gift.waitingNote),
    h('div', { class: 'coupon' }, h('b', {}, '🎟 ' + gift.coupon.title), h('span', {}, gift.coupon.text)),
  );
}

export function createGiftSection(fw: Fireworks): HTMLElement {
  const opened = store.get().giftOpened;
  const heading = h('h2', { class: 'mr-h' }, '🎁 ' + (opened ? gift.revealedSectionTitle : gift.secretTitle));
  const stage = h('div', { class: 'gift-stage' });
  const reveal = h('div', { class: 'gift-reveal' });
  const sec = h('section', { class: 'glass section gift-section snow-cap' }, heading, stage, reveal);

  const boxHtml =
    '<div class="lid"><i class="bow l"></i><i class="bow r"></i><i class="knot"></i></div>' +
    '<div class="gbody"><i class="rib"></i><i class="rib-h"></i></div>' +
    '<div class="gglow"></div>' +
    '<i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i>';

  const renderReveal = (): void => {
    heading.textContent = '🎁 ' + gift.revealedSectionTitle;
    reveal.replaceChildren(
      h(
        'div',
        { class: 'gift-card' },
        h('div', { class: 'gift-photo' }, imgWithFallback(gift.image, gift.title, svgEl(giftKitSvg()))),
        h('h3', {}, gift.title),
        h('p', { class: 'gift-desc' }, gift.description),
        deliveryBlock(),
      ),
    );
    reveal.classList.add('show');
  };

  const build = (isOpened: boolean): void => {
    const box = h('button', {
      class: 'giftbox' + (isOpened ? ' open' : ''),
      'aria-label': gift.secretTitle,
      html: boxHtml,
    });
    box.addEventListener('mouseenter', () => !box.classList.contains('open') && sound.hover());
    box.addEventListener('click', () => {
      if (box.classList.contains('open')) {
        const r = box.getBoundingClientRect();
        fw.burst(r.left + r.width / 2, r.top, 90, ['#fbbf24', '#66c0f4', '#818cf8', '#a855f7', '#ffffff']);
        sound.confetti();
        return;
      }
      sound.unlock();
      box.classList.add('open', 'boom');
      const r = box.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.3;
      sound.confetti();
      sound.firework(true);
      fw.burst(cx, cy, 120, ['#fbbf24', '#66c0f4', '#818cf8', '#a855f7', '#f0abfc', '#ffffff']);
      window.setTimeout(() => fw.burst(cx - 90, cy - 60, 60), 200);
      window.setTimeout(() => fw.burst(cx + 90, cy - 40, 60), 380);
      store.setGiftOpened();
      store.unlock('giftOpened');
      hint.textContent = gift.openedLabel;
      window.setTimeout(() => {
        renderReveal();
        reveal.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 650);
    });
    const hint = h('div', { class: 'gift-hint' }, isOpened ? gift.openedLabel : memoryRoomText.giftHint);
    stage.replaceChildren(box, hint);
  };

  build(opened);
  // СТРОГИЙ АНТИСПОЙЛЕР: рендерим содержимое подарка только если коробка уже открыта
  if (opened) renderReveal();
  return sec;
}
