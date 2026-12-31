import { achievements, achievementsText } from '../config/content';
import { store } from '../state/store';
import { h } from '../utils/dom';
import { sound } from '../audio/soundEngine';

export function createAchievementsPanel(): HTMLElement {
  const root = h('section', { class: 'glass section ach-panel' });
  let expanded = false;

  const render = (): void => {
    const st = store.get();
    const total = achievements.length;
    const got = store.unlockedCount();
    const head = h(
      'div',
      { class: 'sec-head' },
      h('h2', {}, `${achievementsText.sectionTitle} `, h('span', { class: 'count' }, `${got} / ${total}`)),
    );
    const bar = h('div', { class: 'bar' }, h('i', { style: `width:${(got / total) * 100}%` }));
    const toggle = h('button', { class: 'btn ghost small' }, expanded ? achievementsText.hideAll : achievementsText.showAll);
    toggle.addEventListener('click', () => {
      expanded = !expanded;
      sound.click();
      render();
    });

    const body = h('div', { class: 'ach-body' });
    if (!expanded) {
      const preview = h('div', { class: 'ach-preview' });
      achievements.slice(0, 6).forEach((a) => {
        const done = !!st.achievements[a.id];
        const hidden = a.hidden && !done;
        preview.append(
          h('div', { class: 'ach-ico' + (done ? ' done' : ' locked'), title: hidden ? achievementsText.hiddenTitle : a.title }, hidden || !done ? '❔' : a.icon),
        );
      });
      body.append(preview);
    } else {
      const grid = h('div', { class: 'ach-grid' });
      achievements.forEach((a) => {
        const ts = st.achievements[a.id];
        const hidden = a.hidden && !ts;
        grid.append(
          h(
            'div',
            { class: 'ach-item' + (ts ? ' done' : ' locked') },
            h('div', { class: 'ach-ico big' }, hidden ? '❔' : a.icon),
            h(
              'div',
              { class: 'ach-txt' },
              h('div', { class: 'ach-title' }, hidden ? achievementsText.hiddenTitle : a.title),
              h('div', { class: 'ach-desc' }, hidden ? achievementsText.hiddenDesc : a.description),
              ts ? h('div', { class: 'ach-date' }, new Date(ts).toLocaleDateString('ru-RU')) : null,
            ),
          ),
        );
      });
      body.append(grid);
    }
    root.replaceChildren(head, bar, body, h('div', { class: 'ach-foot' }, toggle));
  };

  const unsub = store.subscribe(render);
  render();
  (root as HTMLElement & { destroy?: () => void }).destroy = unsub;
  return root;
}
