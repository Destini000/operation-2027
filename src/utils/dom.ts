export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

type Attrs = Record<string, string | number | boolean | undefined>;

/** Мини-хелпер создания DOM-элементов. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | undefined)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c == null) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export const asset = (path: string): string => import.meta.env.BASE_URL + path;

/**
 * Картинка с запасным вариантом: пока файл не загрузился (или его нет)
 * показываем fallback-элемент, а при успехе — заменяем его картинкой.
 */
export function imgWithFallback(src: string, alt: string, fallback: Element, imgClass = ''): HTMLElement {
  const wrap = h('div', { class: 'imgfb' });
  wrap.append(fallback);
  const img = new Image();
  img.alt = alt;
  img.className = imgClass;
  img.decoding = 'async';
  img.onload = () => {
    wrap.replaceChildren(img);
  };
  img.onerror = () => {
    /* остаётся fallback */
  };
  img.src = asset(src);
  return wrap;
}

export function svgEl(markup: string): HTMLElement {
  const d = document.createElement('div');
  d.className = 'svgfb';
  d.innerHTML = markup;
  return d;
}
