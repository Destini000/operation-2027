export interface FitCanvas {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  destroy: () => void;
}

/** Подгоняет canvas под размер контейнера с учётом DPR (максимум 2). */
export function fitCanvas(canvas: HTMLCanvasElement, onResize?: (w: number, h: number) => void): FitCanvas {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D не поддерживается');
  const res: FitCanvas = { ctx, width: 0, height: 0, dpr: 1, destroy: () => ro.disconnect() };
  const apply = (): void => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    res.width = w;
    res.height = h;
    res.dpr = dpr;
    onResize?.(w, h);
  };
  const ro = new ResizeObserver(apply);
  ro.observe(canvas);
  apply();
  return res;
}
