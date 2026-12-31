import { rhythmText } from '../../config/content';
import { sound } from '../../audio/soundEngine';
import { store } from '../../state/store';
import { asset, h } from '../../utils/dom';
import { isMobile } from '../../utils/math';
import { setBackgroundEnabled } from '../../ui/background';
import { RhythmGame, type RhythmResult } from './RhythmGame';
import { parseOsu, type OsuMap } from './osuParser';
import { fallbackOsuMap } from './beatmap';
import { HtmlAudioClock, SynthClock, type SongClock } from './songClock';
import { decodeHitsounds, preloadHitsounds } from './hitsounds';
import type { Screen } from '../../router';

type Phase = 'SELECT_DIFFICULTY' | 'COUNTDOWN' | 'PLAYING' | 'RESULTS';

interface LoadedDiff {
  title: string;
  tag: string;
  emoji: string;
  map: OsuMap | null;
  fallback?: boolean;
}

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function mountRhythm(root: HTMLElement, go: (s: Screen) => void): () => void {
  setBackgroundEnabled(false);
  const canvas = h('canvas', { class: 'game-canvas' });
  const titleEl = h('div', { class: 'hud-acc' }, '🎵 ' + rhythmText.startTitle);
  const scoreEl = h('div', { class: 'hud-score' }, '0');
  const accEl = h('div', { class: 'hud-acc' }, '100.00%');
  const barFill = h('i', { style: 'width:0%' });
  const fbNote = h('div', { class: 'fallback-note', style: 'display:none' }, rhythmText.fallbackNote);
  const hud = h(
    'div',
    { class: 'hud' },
    h('div', { class: 'hud-row' }, titleEl, accEl, scoreEl),
    h('div', { class: 'hud-progress' }, h('div', { class: 'bar' }, barFill)),
    fbNote,
  );
  const finishBtn = h('button', { class: 'btn ghost small finish-early', style: 'display:none' }, rhythmText.finishEarly);
  const overlay = h('div', { class: 'overlay show' });
  const screen = h('div', { class: 'game-screen' }, canvas, hud, finishBtn, overlay);
  root.replaceChildren(screen);

  // Ассеты
  const audio = new Audio(asset('assets/osu/audio.mp3'));
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  let audioFailed = false;
  audio.addEventListener('error', () => {
    audioFailed = true;
  });
  audio.load();

  let bgImg: HTMLImageElement | null = null;
  const img = new Image();
  img.onload = () => {
    bgImg = img;
  };
  img.src = asset('assets/osu/bg.jpg');
  preloadHitsounds();

  let phase: Phase = 'SELECT_DIFFICULTY';
  let game: RhythmGame | null = null;
  let currentDiff: LoadedDiff | null = null;
  let loading = true;
  let hiddenBanner = false;
  let runId = 0;
  let fadeTimer: number | null = null;
  let unmounted = false;

  const loaded: LoadedDiff[] = rhythmText.difficulties.map((d) => ({
    title: d.title,
    tag: d.tag,
    emoji: d.emoji,
    map: null,
  }));

  const setPhase = (p: Phase): void => {
    phase = p;
    screen.dataset.phase = p;
    if (p !== 'COUNTDOWN') delete screen.dataset.countdown;
  };
  setPhase('SELECT_DIFFICULTY');

  const clearFade = (): void => {
    if (fadeTimer !== null) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  };

  const reset = (): void => {
    runId++;
    clearFade();
    game?.destroy();
    game = null;
    audio.pause();
    try {
      audio.currentTime = 0;
    } catch {
      /* ignore */
    }
    audio.volume = 1;
    sound.stopTrack();
    finishBtn.style.display = 'none';
    fbNote.style.display = 'none';
    delete screen.dataset.countdown;
  };

  finishBtn.addEventListener('click', () => {
    sound.click();
    game?.finishEarly();
  });

  // Загрузка 4 карт
  Promise.allSettled(
    rhythmText.difficulties.map(async (d, i) => {
      const res = await fetch(asset('assets/osu/' + d.file));
      if (!res.ok) return;
      const text = await res.text();
      const map = parseOsu(text);
      if (map.objects.length > 0 && loaded[i]) loaded[i].map = map;
    }),
  ).then(() => {
    loading = false;
    if (!unmounted && phase === 'SELECT_DIFFICULTY') renderSelect();
  });

  const makeSynthClock = (map: OsuMap, isFallback: boolean): SynthClock => {
    const bpm = isFallback ? rhythmText.bpm : 60000 / (map.beatLength || 500);
    const offset = isFallback ? 0 : map.offset;
    const bars = Math.ceil((map.lastTime + 3000) / (4 * (60000 / bpm))) + 1;
    return new SynthClock(bpm, offset, bars);
  };

  const startDiff = (d: LoadedDiff): void => {
    if (!d.map) return;
    const map = d.map;
    reset();
    currentDiff = d;
    hiddenBanner = false;
    const myRun = runId;

    // Строго синхронно внутри обработчика клика (iOS / Android / Telegram WebView)
    sound.unlock();
    decodeHitsounds();
    if (!audioFailed && !d.fallback) {
      audio.muted = true;
      audio.volume = 1;
      const p = audio.play();
      if (p) {
        p.then(() => {
          if (myRun === runId && phase === 'COUNTDOWN') {
            audio.pause();
            try {
              audio.currentTime = 0;
            } catch {
              /* ignore */
            }
            audio.muted = store.get().muted;
          }
        }).catch(() => {
          audioFailed = true;
        });
      }
    }

    const useFallback = audioFailed || !!d.fallback;
    const clock: SongClock = useFallback
      ? makeSynthClock(map, !!d.fallback)
      : new HtmlAudioClock(audio, () => makeSynthClock(map, false));

    titleEl.textContent = `${d.emoji} ${d.title} (${d.tag})`;
    scoreEl.textContent = '0';
    accEl.textContent = '100.00%';
    barFill.style.width = '0%';
    fbNote.style.display = useFallback ? '' : 'none';
    overlay.className = 'overlay';
    overlay.replaceChildren();
    setPhase('COUNTDOWN');

    game = new RhythmGame(canvas, {
      map,
      clock,
      bg: bgImg,
      touchMode: isMobile(),
      cb: {
        onPhase: (p) => setPhase(p),
        onCountdown: (lbl) => {
          if (lbl === null) delete screen.dataset.countdown;
          else screen.dataset.countdown = lbl;
        },
        onHud: (sc, acc, _c, prog, songTimeMs, fb) => {
          scoreEl.textContent = String(sc);
          accEl.textContent = (acc * 100).toFixed(2) + '%';
          barFill.style.width = prog * 100 + '%';
          if (fb) fbNote.style.display = '';
          if (phase === 'PLAYING' && songTimeMs >= 45000 && finishBtn.style.display === 'none') {
            finishBtn.style.display = '';
          }
        },
        onFinish: (r) => showResults(r),
      },
    });
    game.begin();
  };

  const renderSelect = (): void => {
    setPhase('SELECT_DIFFICULTY');
    overlay.className = 'overlay show';
    const anyLoaded = loaded.some((d) => d.map !== null);
    const grid = h('div', { class: 'diff-grid' });

    if (!loading && !anyLoaded) {
      const fb: LoadedDiff = { title: rhythmText.fallbackCard, tag: 'Synth', emoji: '🎹', map: fallbackOsuMap(), fallback: true };
      const btn = h(
        'button',
        { class: 'diff-card' },
        h('div', { class: 'diff-title' }, `${fb.emoji} ${fb.title}`),
        h('div', { class: 'diff-stats' }, `${fb.map?.objects.length ?? 0} нот · ${fmtTime(fb.map?.lastTime ?? 0)}`),
      );
      btn.addEventListener('click', () => startDiff(fb));
      grid.append(btn);
    } else {
      loaded.forEach((d) => {
        const m = d.map;
        const stats = loading
          ? rhythmText.loading
          : m
            ? `CS ${m.cs} · AR ${m.ar} · OD ${m.od} · ${m.objects.length} нот · ${fmtTime(m.lastTime)}`
            : rhythmText.fileMissing;
        const btn = h(
          'button',
          { class: 'diff-card', disabled: !m },
          h('div', { class: 'diff-title' }, `${d.emoji} ${d.title} (${d.tag})`),
          h('div', { class: 'diff-stats' }, stats),
        );
        btn.addEventListener('click', () => startDiff(d));
        grid.append(btn);
      });
    }

    overlay.replaceChildren(
      h(
        'div',
        { class: 'end-card glass diff-select' },
        hiddenBanner ? h('div', { class: 'hidden-banner' }, rhythmText.hiddenReset) : null,
        h('h2', {}, rhythmText.selectTitle),
        h('div', { class: 'diff-sub' }, rhythmText.selectSubtitle),
        grid,
        h('div', { class: 'pc-hint' }, '🖱 ' + rhythmText.pcHint),
      ),
    );
  };

  const showResults = (r: RhythmResult): void => {
    setPhase('RESULTS');
    finishBtn.style.display = 'none';
    clearFade();
    // Плавный фейдаут аудио
    if (!audio.paused) {
      let vol = audio.volume;
      fadeTimer = window.setInterval(() => {
        vol = Math.max(0, vol - 0.12);
        audio.volume = vol;
        if (vol <= 0.01) {
          clearFade();
          audio.pause();
          try {
            audio.currentTime = 0;
          } catch {
            /* ignore */
          }
          audio.volume = 1;
        }
      }, 80);
    }
    sound.stopTrack();

    overlay.className = 'overlay show';
    const retry = h('button', { class: 'btn ghost' }, rhythmText.retry);
    const choose = h('button', { class: 'btn ghost' }, rhythmText.chooseAgain);
    const back = h('button', { class: 'btn' }, rhythmText.toProfile);
    retry.addEventListener('click', () => {
      if (currentDiff) startDiff(currentDiff);
    });
    choose.addEventListener('click', () => {
      sound.click();
      reset();
      renderSelect();
    });
    back.addEventListener('click', () => {
      sound.click();
      go('hub');
    });

    const stats = h(
      'div',
      { class: 'res-grid' },
      h('div', {}, h('b', { style: 'color:#38bdf8' }, String(r.n300)), 'x300'),
      h('div', {}, h('b', { style: 'color:#86efac' }, String(r.n100)), 'x100'),
      h('div', {}, h('b', { style: 'color:#fbbf24' }, String(r.n50)), 'x50'),
      h('div', {}, h('b', { style: 'color:#f87171' }, String(r.miss)), 'miss'),
    );

    overlay.replaceChildren(
      h(
        'div',
        { class: 'end-card glass' },
        h('div', { class: 'rank' }, r.rank),
        h('h2', {}, rhythmText.winTitle),
        h('div', { class: 'osu-sticker' }, rhythmText.sticker),
        h('div', { class: 'end-score' }, 'Счёт: ', h('b', {}, String(r.score)), ` • Точность: ${(r.accuracy * 100).toFixed(1)}% • Комбо: ${r.maxCombo}×`),
        stats,
        h('div', { class: 'end-actions' }, back, retry, choose),
      ),
    );
  };

  const onHide = (): void => {
    if (document.hidden && (phase === 'COUNTDOWN' || phase === 'PLAYING')) {
      reset();
      hiddenBanner = true;
      renderSelect();
    }
  };
  const onPageHide = (): void => {
    if (phase === 'COUNTDOWN' || phase === 'PLAYING') {
      reset();
      hiddenBanner = true;
      renderSelect();
    }
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onPageHide);

  renderSelect();

  return () => {
    unmounted = true;
    reset();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onPageHide);
    audio.removeAttribute('src');
    audio.load();
    setBackgroundEnabled(true);
  };
}
