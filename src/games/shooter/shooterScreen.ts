import { shooterText } from '../../config/content';
import { sound } from '../../audio/soundEngine';
import { h } from '../../utils/dom';
import { setBackgroundEnabled } from '../../ui/background';
import {
  SHOOTER_DIFFICULTIES,
  ShooterGame,
  type HudState,
  type ShooterDifficultyId,
} from './ShooterGame';
import type { Screen } from '../../router';

function fmtNum(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function mountShooter(root: HTMLElement, go: (s: Screen) => void): () => void {
  setBackgroundEnabled(false);
  const canvas = h('canvas', { class: 'game-canvas' });
  const hearts = h('div', { class: 'hud-hearts' });
  const diffBadge = h('div', { class: 'hud-diff-badge' }, '🚀 Норм');
  const score = h('div', { class: 'hud-score' }, '0 / 8 000');
  const buffs = h('div', { class: 'hud-buffs' });
  const barFill = h('i', { style: 'width:0%' });
  const goalLbl = h('span', {}, 'Счёт: 0 / 8 000');
  const hud = h(
    'div',
    { class: 'hud' },
    h('div', { class: 'hud-row' }, hearts, diffBadge, buffs, score),
    h('div', { class: 'hud-progress' }, goalLbl, h('div', { class: 'bar' }, barFill), h('span', {}, '🎯 2027')),
  );
  const overlay = h('div', { class: 'overlay show' });
  const screen = h('div', { class: 'game-screen' }, canvas, hud, overlay);
  root.replaceChildren(screen);

  let game: ShooterGame | null = null;
  let reviveTimer = 0;
  let selectedDiff: ShooterDifficultyId = 'normal';

  const onHud = (s: HudState): void => {
    hearts.textContent = '❤'.repeat(Math.max(0, s.hp)) + '🖤'.repeat(Math.max(0, s.maxHp - s.hp));
    diffBadge.textContent = `${s.difficultyEmoji} ${s.difficultyTitle}`;
    score.textContent = `${fmtNum(s.score)} / ${fmtNum(s.targetScore)}`;
    buffs.textContent = s.buffs.join('  ');
    barFill.style.width = s.progress * 100 + '%';
    goalLbl.textContent = `Счёт: ${fmtNum(s.score)} / ${fmtNum(s.targetScore)}`;
  };

  const showEnd = (win: boolean, sc: number): void => {
    const cfg = SHOOTER_DIFFICULTIES[selectedDiff];
    overlay.className = 'overlay show';
    const retry = h('button', { class: win ? 'btn ghost' : 'btn' }, shooterText.retry);
    const choose = h('button', { class: 'btn ghost' }, shooterText.chooseAgain);
    const back = h('button', { class: win ? 'btn' : 'btn ghost' }, shooterText.toProfile);
    retry.addEventListener('click', () => {
      sound.click();
      begin(selectedDiff);
    });
    choose.addEventListener('click', () => {
      sound.click();
      game?.destroy();
      game = null;
      renderSelect();
    });
    back.addEventListener('click', () => {
      sound.click();
      go('hub');
    });
    overlay.replaceChildren(
      h(
        'div',
        { class: 'end-card glass' },
        h('div', { class: 'end-emoji' }, win ? '🚀' : '🏆'),
        !win ? h('div', { class: 'lose-badge' }, shooterText.loseBadge) : null,
        h('h2', {}, win ? shooterText.winTitle : shooterText.loseTitle),
        h('p', {}, win ? shooterText.winText : shooterText.loseText),
        h(
          'div',
          { class: 'end-score' },
          `${cfg.emoji} ${cfg.title} • Очки: `,
          h('b', {}, `${fmtNum(sc)} / ${fmtNum(cfg.targetScore)}`),
        ),
        h('div', { class: 'end-actions' }, win ? back : retry, win ? retry : choose, win ? choose : back),
      ),
    );
  };

  const showRevive = (): void => {
    const el = h(
      'div',
      { class: 'revive' },
      h('div', { class: 'lb top' }),
      h('div', { class: 'revive-text' }, shooterText.reviveText),
      h('div', { class: 'lb bottom' }),
    );
    screen.append(el);
    window.clearTimeout(reviveTimer);
    reviveTimer = window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 600);
    }, 3200);
  };

  const begin = (diffId: ShooterDifficultyId): void => {
    selectedDiff = diffId;
    const cfg = SHOOTER_DIFFICULTIES[diffId];
    game?.destroy();
    screen.querySelectorAll('.revive').forEach((n) => n.remove());
    overlay.className = 'overlay';
    overlay.replaceChildren();
    diffBadge.textContent = `${cfg.emoji} ${cfg.title}`;
    score.textContent = `0 / ${fmtNum(cfg.targetScore)}`;
    goalLbl.textContent = `Счёт: 0 / ${fmtNum(cfg.targetScore)}`;
    barFill.style.width = '0%';
    game = new ShooterGame(canvas, diffId, {
      onHud,
      onRevive: showRevive,
      onWin: (s) => showEnd(true, s),
      onLose: (s) => showEnd(false, s),
    });
    game.start();
  };

  const renderSelect = (): void => {
    overlay.className = 'overlay show';
    const grid = h('div', { class: 'diff-grid shooter-diff-grid' });
    const cards: { id: ShooterDifficultyId; el: HTMLButtonElement }[] = [];

    shooterText.difficulties.forEach((d) => {
      const btn = h(
        'button',
        { class: 'diff-card' + (d.id === selectedDiff ? ' selected' : ''), type: 'button' },
        h('div', { class: 'diff-title' }, `${d.emoji} ${d.title}`),
        h('div', { class: 'diff-target' }, `Цель: ${fmtNum(d.target)} очков`),
        h('div', { class: 'diff-stats' }, d.desc),
      );
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.click();
        selectedDiff = d.id;
        cards.forEach((c) => c.el.classList.toggle('selected', c.id === selectedDiff));
      });
      cards.push({ id: d.id, el: btn });
      grid.append(btn);
    });

    const startBtn = h('button', { class: 'btn big' }, shooterText.startButton);
    startBtn.addEventListener('click', () => {
      sound.unlock();
      sound.click();
      begin(selectedDiff);
    });

    overlay.replaceChildren(
      h(
        'div',
        { class: 'end-card glass diff-select' },
        h('div', { class: 'end-emoji' }, '🚀'),
        h('h2', {}, shooterText.startTitle),
        h('p', {}, shooterText.startText),
        grid,
        startBtn,
      ),
    );
  };

  renderSelect();

  return () => {
    window.clearTimeout(reviveTimer);
    game?.destroy();
    setBackgroundEnabled(true);
  };
}
