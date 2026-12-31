import { letter, memories, memoryRoomText, photos, type PhotoItem } from '../config/content';
import { store } from '../state/store';
import { sound } from '../audio/soundEngine';
import { Fireworks } from '../games/fireworks/Fireworks';
import { asset, h } from '../utils/dom';
import { flowerSvg } from './fallbacks';
import { createGiftSection } from './giftBox';
import { attachSnowCaps } from './snowCaps';
import { spawnFlowerPetals } from './profile';
import { showInfoToast } from './toast';
import type { Screen } from '../router';

export function mountFinal(root: HTMLElement, go: (s: Screen) => void): () => void {
  store.unlock('memoryRoom');

  const canvas = h('canvas', { class: 'fw-canvas' });
  const fw = new Fireworks(canvas);
  document.body.append(canvas);
  fw.start();

  const page = h('main', { class: 'page final' });
  let unmounted = false;

  // ---------- Заголовок ----------
  const back = h('button', { class: 'btn ghost small' }, memoryRoomText.back);
  back.addEventListener('click', () => {
    sound.click();
    go('hub');
  });
  const flower = h('button', { class: 'flower-sticker final-flower', 'aria-label': 'Нарисованный цветочек', title: 'На этот раз вовремя!' });
  flower.innerHTML = flowerSvg();
  flower.addEventListener('click', () => {
    sound.unlock();
    sound.petals();
    spawnFlowerPetals(flower);
    const isNew = store.unlock('onTime');
    if (!isNew) {
      showInfoToast('🌸', 'На этот раз вовремя!', 'В отличие от открытки "С прошедшим!"');
    }
  });

  page.append(
    h(
      'div',
      { class: 'final-head glass snow-cap' },
      back,
      h('h1', {}, memoryRoomText.title),
      h('p', {}, memoryRoomText.subtitle),
      flower,
    ),
  );

  // ---------- Карточки воспоминаний (8 шт.) ----------
  const cards = h('div', { class: 'mem-grid' });
  memories.forEach((m) => {
    const card = h(
      'div',
      { class: 'mem-card card', tabindex: '0', role: 'button', 'aria-label': m.title },
      h(
        'div',
        { class: 'mem-inner' },
        h(
          'div',
          { class: 'mem-face front' },
          h('div', { class: 'mem-emoji' }, m.emoji),
          h('h3', {}, m.title),
          h('div', { class: 'mem-date' }, m.date),
          h('p', {}, m.front),
        ),
        h('div', { class: 'mem-face back' }, h('h3', {}, m.title), h('p', {}, m.back)),
      ),
    );
    const flip = (): void => {
      sound.click();
      card.classList.toggle('flipped');
    };
    card.addEventListener('click', flip);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    });
    cards.append(card);
  });
  page.append(
    h('section', { class: 'glass section snow-cap' }, h('h2', { class: 'mr-h' }, '💫 ' + memoryRoomText.memoriesTitle), cards),
  );

  // ---------- Галерея (скрывает отсутствующие фото; если 0 фото — скрыта вся секция) ----------
  const gallery = h('div', { class: 'gallery' });
  const gallerySec = h(
    'section',
    { class: 'glass section snow-cap', style: 'display:none' },
    h('h2', { class: 'mr-h' }, '📷 ' + memoryRoomText.galleryTitle),
    gallery,
  );
  const loadedPhotos: PhotoItem[] = [];

  photos.forEach((p) => {
    const probe = new Image();
    probe.decoding = 'async';
    probe.onload = () => {
      if (unmounted) return;
      const idx = loadedPhotos.length;
      loadedPhotos.push(p);
      const img = h('img', { src: asset(p.src), alt: p.caption, decoding: 'async' });
      const tile = h('button', { class: 'photo card', 'aria-label': p.caption }, img, h('span', { class: 'cap' }, p.caption));
      tile.addEventListener('click', () => openLightbox(idx));
      gallery.append(tile);
      gallerySec.style.display = '';
    };
    probe.onerror = () => {
      /* слот не добавляем, заглушек не показываем */
    };
    probe.src = asset(p.src);
  });
  page.append(gallerySec);

  // ---------- Лайтбокс ----------
  let lb: HTMLElement | null = null;
  let lbIndex = 0;
  const closeLightbox = (): void => {
    lb?.remove();
    lb = null;
    document.removeEventListener('keydown', lbKey);
    document.body.classList.remove('noscroll');
  };
  const lbKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  const renderLb = (): void => {
    if (!lb || loadedPhotos.length === 0) return;
    const p = loadedPhotos[lbIndex];
    if (!p) return;
    const stage = lb.querySelector('.lb-stage') as HTMLElement;
    const img = h('img', { src: asset(p.src), alt: p.caption });
    stage.replaceChildren(h('div', { class: 'imgfb' }, img));
    (lb.querySelector('.lb-cap') as HTMLElement).textContent = `${p.caption} — ${lbIndex + 1}/${loadedPhotos.length}`;
  };
  const step = (d: number): void => {
    if (loadedPhotos.length === 0) return;
    lbIndex = (lbIndex + d + loadedPhotos.length) % loadedPhotos.length;
    sound.hover();
    renderLb();
  };
  function openLightbox(i: number): void {
    if (loadedPhotos.length === 0) return;
    sound.open();
    lbIndex = i;
    const prev = h('button', { class: 'lb-nav prev', 'aria-label': 'Назад' }, '‹');
    const next = h('button', { class: 'lb-nav next', 'aria-label': 'Вперёд' }, '›');
    const close = h('button', { class: 'lb-close', 'aria-label': 'Закрыть' }, '×');
    lb = h('div', { class: 'lightbox' }, close, prev, h('div', { class: 'lb-stage' }), next, h('div', { class: 'lb-cap' }));
    prev.addEventListener('click', (e) => {
      e.stopPropagation();
      step(-1);
    });
    next.addEventListener('click', (e) => {
      e.stopPropagation();
      step(1);
    });
    close.addEventListener('click', closeLightbox);
    lb.addEventListener('click', (e) => {
      if (e.target === lb || (e.target as HTMLElement).classList.contains('lb-stage')) closeLightbox();
    });
    let sx = 0;
    lb.addEventListener('touchstart', (e) => (sx = e.touches[0]?.clientX ?? 0), { passive: true });
    lb.addEventListener('touchend', (e) => {
      const dx = (e.changedTouches[0]?.clientX ?? 0) - sx;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    });
    document.addEventListener('keydown', lbKey);
    document.body.classList.add('noscroll');
    document.body.append(lb);
    renderLb();
  }

  // ---------- Письмо и приглашение ----------
  page.append(
    h(
      'section',
      { class: 'glass section letter snow-cap' },
      h('h2', { class: 'mr-h' }, '💌 ' + letter.title),
      h(
        'div',
        { class: 'paper' },
        h('p', { class: 'greet' }, letter.greeting),
        ...letter.paragraphs.map((p) => h('p', {}, p)),
        h('div', { class: 'invite' }, h('h3', {}, '📍 ' + letter.invitationTitle), h('p', {}, letter.invitation)),
        h('p', { class: 'sign' }, letter.signature),
      ),
    ),
  );

  // ---------- Секретный дроп 2027 (антиспойлер) ----------
  page.append(createGiftSection(fw));

  const home = h('div', { class: 'final-foot' }, back.cloneNode(true) as HTMLElement);
  (home.firstChild as HTMLElement).addEventListener('click', () => {
    sound.click();
    go('hub');
  });
  page.append(home);

  // клик по небу — салют
  const onSky = (e: PointerEvent): void => {
    const t = e.target as HTMLElement;
    if (t.closest('button, a, .card, .gift-section, .lightbox, input, .paper, .modal-overlay')) return;
    sound.unlock();
    fw.launch(e.clientX, e.clientY, true);
  };
  document.addEventListener('pointerdown', onSky);

  root.replaceChildren(page);
  const detachSnow = attachSnowCaps(page);

  return () => {
    unmounted = true;
    detachSnow();
    document.removeEventListener('pointerdown', onSky);
    document.removeEventListener('keydown', lbKey);
    closeLightbox();
    fw.destroy();
    canvas.remove();
  };
}
