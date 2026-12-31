import {
  achievements,
  complaint,
  favoriteGames,
  favoriteGamesTitle,
  missionsText,
  profile,
  site,
  steamAssets,
} from '../config/content';
import { store } from '../state/store';
import { asset, h, imgWithFallback, svgEl } from '../utils/dom';
import { avatarSvg, badgeSvg, flowerSvg, gameCoverSvg } from './fallbacks';
import { createAchievementsPanel } from './achievementsPanel';
import { showInfoToast } from './toast';
import { attachSnowCaps } from './snowCaps';
import { sound } from '../audio/soundEngine';
import type { Screen } from '../router';

function burstCelebration(originEl: HTMLElement): void {
  const r = originEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const colors = ['#66c0f4', '#818cf8', '#a855f7', '#fbbf24', '#34d399', '#f472b6'];
  for (let i = 0; i < 42; i++) {
    const p = h('i', { class: 'lvl-confetti' });
    const ang = (i / 42) * Math.PI * 2 + Math.random() * 0.25;
    const dist = 70 + Math.random() * 190;
    p.style.left = cx + 'px';
    p.style.top = cy + 'px';
    p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(ang) * dist - 70 + 'px');
    p.style.setProperty('--rot', Math.random() * 720 - 360 + 'deg');
    p.style.background = colors[i % colors.length] as string;
    p.addEventListener('animationend', () => p.remove());
    document.body.append(p);
  }
}

export function spawnFlowerPetals(btn: HTMLElement): void {
  const r = btn.getBoundingClientRect();
  for (let i = 0; i < 22; i++) {
    const p = h('i', { class: 'petal' });
    const a = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
    const d = 55 + Math.random() * 130;
    p.style.left = r.left + r.width / 2 + 'px';
    p.style.top = r.top + r.height / 2 + 'px';
    p.style.setProperty('--dx', Math.cos(a) * d + 'px');
    p.style.setProperty('--dy', Math.sin(a) * d - 70 + 'px');
    p.style.setProperty('--rot', Math.random() * 720 - 360 + 'deg');
    p.style.background = ['#f5d0fe', '#c084fc', '#fbcfe8', '#93c5fd'][i % 4] as string;
    p.addEventListener('animationend', () => p.remove());
    document.body.append(p);
  }
}

export function mountHub(root: HTMLElement, go: (s: Screen) => void): () => void {
  const page = h('main', { class: 'page hub' });
  const unsubs: (() => void)[] = [];
  const timers: number[] = [];

  const st0 = store.get();
  const bothDone = st0.missions.shooter && st0.missions.rhythm;
  const shouldCelebrate = bothDone && !st0.leveledUp2027;
  const initialLevel = st0.leveledUp2027 ? profile.upgradedLevel : profile.level;

  // ---------- Видеофон мини-профиля в шапке ----------
  const video = h('video', {
    class: 'hero-video',
    autoplay: true,
    muted: true,
    loop: true,
    playsinline: true,
    'aria-hidden': 'true',
  });
  video.muted = true;
  video.append(
    h('source', { src: asset(steamAssets.miniprofileWebm), type: 'video/webm' }),
    h('source', { src: asset(steamAssets.miniprofileMp4), type: 'video/mp4' }),
  );
  void video.play().catch(() => {
    /* автоплей может быть ограничен */
  });

  // ---------- Аватар + APNG-рамка ----------
  const avatarImg = imgWithFallback(profile.avatar, profile.nickname, svgEl(avatarSvg('P')));
  const frameImg = h('img', {
    class: 'avatar-apng',
    src: asset(steamAssets.avatarFrame),
    alt: '',
    'aria-hidden': 'true',
    decoding: 'async',
  });
  frameImg.addEventListener('error', () => {
    frameImg.style.display = 'none';
  });
  const avatarWrap = h('div', { class: 'avatar-wrap' }, h('div', { class: 'avatar-inner' }, avatarImg), frameImg);

  // ---------- Уровень + Spirit ----------
  const levelNum = h('span', {}, String(initialLevel));
  const levelRing = h(
    'div',
    { class: 'level-ring' + (st0.leveledUp2027 ? ' upgraded' : ''), title: 'Уровень Steam' },
    levelNum,
  );
  const levelBlock = h('div', { class: 'level-row' }, h('span', { class: 'level-label' }, 'Уровень'), levelRing);

  const spiritIco = imgWithFallback(steamAssets.badgeSpirit, profile.badge.name, svgEl(badgeSvg()));
  const badgeCard = h(
    'div',
    { class: 'spirit-card', title: profile.badge.subtitle },
    h('div', { class: 'spirit-ico' }, spiritIco),
    h('div', { class: 'spirit-meta' }, h('div', { class: 'spirit-name' }, profile.badge.name), h('div', { class: 'spirit-xp' }, profile.badge.xp)),
  );

  // ---------- Кнопки в шапке ----------
  const steamLink = h(
    'a',
    { class: 'btn ghost small steam-link', href: profile.steamUrl, target: '_blank', rel: 'noopener noreferrer' },
    profile.steamLinkLabel,
  );
  const complaintBtn = h('button', { class: 'btn ghost small complaint-btn' }, '⚠ ' + complaint.button);
  complaintBtn.addEventListener('click', () => {
    sound.unlock();
    sound.stamp();
    const isNew = store.unlock('complaints');
    if (!isNew) {
      showInfoToast('🏆', complaint.achTitle, complaint.achDesc);
    }
  });

  // Рисованный цветочек в уголке шапки
  const flower = h('button', { class: 'flower-sticker', 'aria-label': 'Нарисованный цветочек', title: 'Что это тут?' });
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

  const hero = h(
    'section',
    { class: 'glass hero snow-cap' },
    h('div', { class: 'hero-bg-wrap', 'aria-hidden': 'true' }, video),
    avatarWrap,
    h(
      'div',
      { class: 'hero-main' },
      h(
        'div',
        { class: 'nick-row' },
        h('h1', { class: 'nick' }, profile.nickname),
        h('span', { class: 'streamer-badge' }, h('span', { class: 'live-pill' }, h('i', { class: 'live-dot' }), 'LIVE'), profile.streamerBadge),
      ),
      h('div', { class: 'status' }, h('i', { class: 'dot' }), profile.status),
      h('p', { class: 'about' }, profile.about),
      h('div', { class: 'hero-actions' }, steamLink, complaintBtn),
    ),
    h('div', { class: 'hero-side' }, levelBlock, badgeCard),
    flower,
  );

  // Апгрейд уровня 32 → 2027 после прохождения обеих игр
  if (shouldCelebrate) {
    timers.push(
      window.setTimeout(() => {
        sound.unlock();
        sound.levelUp();
        sound.confetti();
        levelRing.classList.add('upgraded', 'levelup-anim');
        levelNum.textContent = String(profile.upgradedLevel);
        burstCelebration(levelRing);
        showInfoToast('🎉', 'LEVEL UP! 32 → 2027', 'Обе миссии пройдены — с наступающим 2027 годом!');
        store.setLeveledUp2027();
      }, 450),
    );
  }

  // ---------- Левая колонка: Витрина игр ----------
  const gamesList = h('div', { class: 'games-list' });
  favoriteGames.forEach((g) => {
    const cover = h(
      'div',
      { class: 'game-cover' },
      imgWithFallback(g.image, g.title, svgEl(gameCoverSvg(g.title, g.gradient[0], g.gradient[1]))),
    );
    const top = h(
      'div',
      { class: 'game-top' },
      h('h3', {}, g.title),
      h('span', { class: 'game-hours' + (g.badge ? ' plat-text' : '') }, g.hours),
    );
    let progEl: HTMLElement | null = null;
    if (g.progress) {
      const pct = Math.min(100, (g.progress.current / g.progress.total) * 100);
      progEl = h(
        'div',
        { class: 'game-prog' },
        h(
          'div',
          { class: 'gp-meta' },
          h('span', { class: 'gp-badge' }, '🏆 ' + g.progress.label),
          g.progress.date ? h('span', { class: 'gp-date' }, g.progress.date) : null,
        ),
        h('div', { class: 'bar plat-bar' }, h('i', { style: `width:${pct}%` })),
      );
    }
    gamesList.append(
      h('article', { class: 'game-row' }, cover, h('div', { class: 'game-info' }, top, h('p', { class: 'game-note' }, g.note), progEl)),
    );
  });
  const gamesSec = h(
    'section',
    { class: 'glass section snow-cap' },
    h('div', { class: 'sec-head' }, h('h2', {}, favoriteGamesTitle)),
    gamesList,
  );

  // ---------- Левая колонка: Новогодние миссии ----------
  const missionsBox = h('section', { class: 'glass section missions snow-cap' });
  const renderMissions = (): void => {
    const st = store.get();
    const done = store.missionsDone();
    const card = (key: 'shooter' | 'rhythm', screen: Screen, icon: string): HTMLElement => {
      const t = missionsText[key];
      const isDone = st.missions[key];
      const btn = h('button', { class: 'btn' + (isDone ? ' ghost' : '') }, isDone ? missionsText.replay : missionsText.play);
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.click();
        go(screen);
      });
      return h(
        'article',
        { class: 'mission-card' + (isDone ? ' done' : '') },
        h('div', { class: 'm-head' }, h('span', { class: 'm-ico' }, icon), h('div', { class: 'm-sub' }, t.subtitle)),
        h('h3', {}, t.title),
        h('p', {}, t.description),
        isDone ? h('div', { class: 'm-done' }, missionsText.done) : null,
        btn,
      );
    };

    const enter = h('button', { class: 'btn big final-btn' }, '🎆 ' + missionsText.memoryRoom.enter);
    enter.addEventListener('click', () => {
      sound.unlock();
      sound.click();
      go('final');
    });

    missionsBox.replaceChildren(
      h('div', { class: 'sec-head' }, h('h2', {}, missionsText.sectionTitle)),
      h('div', { class: 'missions-grid' }, card('shooter', 'shooter', '🚀'), card('rhythm', 'rhythm', '🎵')),
      h(
        'div',
        { class: 'tracker' },
        h('div', { class: 'tr-top' }, h('span', {}, missionsText.progressLabel), h('b', {}, `${done}/2`)),
        h('div', { class: 'bar' }, h('i', { style: `width:${(done / 2) * 100}%` })),
      ),
      h('div', { class: 'final-wrap' }, enter, h('div', { class: 'final-note' }, missionsText.memoryRoom.unlockedText)),
    );
  };
  unsubs.push(store.subscribe(renderMissions));
  renderMissions();

  // ---------- Левая колонка: Достижения операции ----------
  const achPanel = createAchievementsPanel();
  achPanel.classList.add('snow-cap');

  // ---------- Правая колонка (Steam sidebar) ----------
  const awardsGrid = h(
    'div',
    { class: 'steam-icons-row' },
    ...steamAssets.awards.map((src, i) =>
      h('img', { class: 'steam-mini-ico', src: asset(src), alt: `Награда ${i + 1}`, decoding: 'async' }),
    ),
  );
  const badgesGrid = h(
    'div',
    { class: 'steam-icons-row' },
    ...steamAssets.badges.map((src, i) =>
      h('img', { class: 'steam-mini-ico', src: asset(src), alt: `Значок ${i + 1}`, decoding: 'async' }),
    ),
  );

  const friendCard = h(
    'a',
    { class: 'friend-card', href: profile.friend.url, target: '_blank', rel: 'noopener noreferrer' },
    h('div', { class: 'friend-av' }, imgWithFallback(profile.friend.avatar, profile.friend.name, svgEl(avatarSvg('D')))),
    h(
      'div',
      { class: 'friend-info' },
      h('div', { class: 'friend-name' }, profile.friend.name),
      h('div', { class: 'friend-status' }, h('i', { class: 'dot' }), profile.friend.status),
    ),
    h('div', { class: 'friend-lvl', title: `Уровень ${profile.friend.level}` }, String(profile.friend.level)),
  );

  const sideAchCount = h('b', { class: 'side-count' });
  const sideAchBar = h('i', { style: 'width:0%' });
  const renderSideAch = (): void => {
    const got = store.unlockedCount();
    const total = achievements.length;
    sideAchCount.textContent = `${got} / ${total}`;
    sideAchBar.style.width = `${(got / total) * 100}%`;
  };
  unsubs.push(store.subscribe(renderSideAch));
  renderSideAch();

  const sidebar = h(
    'aside',
    { class: 'glass sidebar snow-cap' },
    h('div', { class: 'side-block side-status' }, h('div', { class: 'side-in-game' }, profile.inGameStatus)),
    h(
      'div',
      { class: 'side-block' },
      h('div', { class: 'side-head' }, h('span', {}, profile.sidebarAwardsTitle), h('b', { class: 'side-count' }, String(steamAssets.awardsCount))),
      awardsGrid,
    ),
    h(
      'div',
      { class: 'side-block' },
      h('div', { class: 'side-head' }, h('span', {}, profile.sidebarBadgesTitle), h('b', { class: 'side-count' }, String(steamAssets.badgesCount))),
      badgesGrid,
    ),
    h(
      'div',
      { class: 'side-block' },
      h('div', { class: 'side-head' }, h('span', {}, profile.friend.heading)),
      friendCard,
    ),
    h(
      'div',
      { class: 'side-block' },
      h('div', { class: 'side-head' }, h('span', {}, profile.sidebarAchTitle), sideAchCount),
      h('div', { class: 'bar' }, sideAchBar),
    ),
  );

  const columns = h('div', { class: 'steam-columns' }, h('div', { class: 'steam-left' }, gamesSec, missionsBox, achPanel), sidebar);

  // ---------- Футер ----------
  const reset = h('button', { class: 'reset-btn' }, site.resetLabel);
  reset.addEventListener('click', () => {
    if (confirm(site.resetConfirm)) store.reset();
  });
  const footer = h('footer', { class: 'footer' }, h('span', {}, site.footerText), h('div', { class: 'foot-right' }, reset));

  page.append(hero, columns, footer);
  root.replaceChildren(page);
  const detachSnow = attachSnowCaps(page);

  return () => {
    timers.forEach((t) => window.clearTimeout(t));
    detachSnow();
    unsubs.forEach((u) => u());
    (achPanel as HTMLElement & { destroy?: () => void }).destroy?.();
  };
}
