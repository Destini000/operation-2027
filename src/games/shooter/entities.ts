export type BonusType = 'chocolate' | 'mug' | 'figurine' | 'cola' | 'chips' | 'kfc';

export interface Enemy {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  vy: number;
  zig: number;
  phase: number;
  baseX: number;
  label: string;
  hue: number;
  flash: number;
  shootT: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  power?: number;
}

export interface EnemyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface Bonus {
  x: number;
  y: number;
  baseX: number;
  type: BonusType;
  phase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export const BONUS_COLORS: Record<BonusType, string> = {
  chocolate: '#f59e0b',
  mug: '#38bdf8',
  figurine: '#a78bfa',
  cola: '#f43f5e',
  chips: '#fbbf24',
  kfc: '#fb7185',
};

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Рисует стильную стеклянную капсулу-ореол и чёткую векторную иконку бонуса, центрированную в (0,0). */
export function drawBonusIcon(ctx: CanvasRenderingContext2D, type: BonusType): void {
  const glow = BONUS_COLORS[type];
  const R = 25;

  // Внешний ореол и тёмная стеклянная капсула
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  const orb = ctx.createRadialGradient(-6, -8, 2, 0, 0, R);
  orb.addColorStop(0, 'rgba(34, 42, 68, 0.92)');
  orb.addColorStop(0.75, 'rgba(13, 18, 32, 0.92)');
  orb.addColorStop(1, glow + '44');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, 6.283);
  ctx.fill();

  // Тонкий светящийся ободок
  ctx.strokeStyle = glow + 'cc';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Редкое золотое двойное кольцо для KFC
  if (type === 'kfc') {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, R + 3.5, 0, 6.283);
    ctx.stroke();
  }

  // Деликатный стеклянный блик сверху слева
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, R - 3, -Math.PI * 0.82, -Math.PI * 0.28);
  ctx.stroke();

  // Векторная иконка внутри капсулы
  switch (type) {
    case 'chocolate': {
      // Глянцевая плитка шоколада
      const cg = ctx.createLinearGradient(-11, -14, 11, 14);
      cg.addColorStop(0, '#92400e');
      cg.addColorStop(1, '#451a03');
      ctx.fillStyle = cg;
      rr(ctx, -10, -14, 20, 28, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Дольки
      ctx.fillStyle = 'rgba(255, 237, 213, 0.14)';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          rr(ctx, -7.5 + c * 8.5, -11.5 + r * 6.5, 6.5, 4.8, 1);
          ctx.fill();
        }
      }
      // Глянцевая диагональная фольга снизу
      const fg = ctx.createLinearGradient(-10, 4, 10, 14);
      fg.addColorStop(0, '#fde68a');
      fg.addColorStop(0.5, '#f59e0b');
      fg.addColorStop(1, '#b45309');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(10, 1);
      ctx.lineTo(10, 12);
      ctx.quadraticCurveTo(10, 14, 8, 14);
      ctx.lineTo(-8, 14);
      ctx.quadraticCurveTo(-10, 14, -10, 12);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mug': {
      // Минималистичная фарфоровая кружка + ледяной пар
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(8.5, 2, 4.8, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      const mg = ctx.createLinearGradient(-10, -6, 9, 13);
      mg.addColorStop(0, '#e0f2fe');
      mg.addColorStop(1, '#38bdf8');
      ctx.fillStyle = mg;
      rr(ctx, -10, -6, 18, 19, 4);
      ctx.fill();
      // Напиток сверху
      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.ellipse(-1, -4.5, 7, 2.2, 0, 0, 6.283);
      ctx.fill();
      // Две тонкие линии пара
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      for (const sx of [-4, 2]) {
        ctx.beginPath();
        ctx.moveTo(sx, -8.5);
        ctx.quadraticCurveTo(sx - 2.2, -11.5, sx + 0.5, -14.5);
        ctx.stroke();
      }
      break;
    }
    case 'figurine': {
      // Пьедестал
      ctx.fillStyle = '#6366f1';
      rr(ctx, -11, 10, 22, 4.5, 2);
      ctx.fill();
      ctx.fillStyle = '#c4b5fd';
      rr(ctx, -8, 7.5, 16, 3, 1.5);
      ctx.fill();
      // Кристаллизованная мини-статуэтка
      const sg = ctx.createLinearGradient(-6, -14, 6, 8);
      sg.addColorStop(0, '#f5f3ff');
      sg.addColorStop(0.5, '#c4b5fd');
      sg.addColorStop(1, '#7c3aed');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(7, -4);
      ctx.lineTo(5, 7.5);
      ctx.lineTo(-5, 7.5);
      ctx.lineTo(-7, -4);
      ctx.closePath();
      ctx.fill();
      // Грань кристалла
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(0, 7.5);
      ctx.moveTo(-7, -4);
      ctx.lineTo(7, -4);
      ctx.stroke();
      break;
    }
    case 'cola': {
      // Трубочка
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2, -9);
      ctx.lineTo(5, -16);
      ctx.lineTo(9, -16);
      ctx.stroke();
      // Стакан/баночка Кока-Колы
      const kg = ctx.createLinearGradient(-9, -9, 9, 14);
      kg.addColorStop(0, '#fb7185');
      kg.addColorStop(0.45, '#e11d48');
      kg.addColorStop(1, '#881337');
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(9, -9);
      ctx.lineTo(7, 13);
      ctx.quadraticCurveTo(7, 14.5, 5, 14.5);
      ctx.lineTo(-5, 14.5);
      ctx.quadraticCurveTo(-7, 14.5, -7, 13);
      ctx.closePath();
      ctx.fill();
      // Крышка
      ctx.fillStyle = '#e2e8f0';
      rr(ctx, -10, -11, 20, 3.2, 1.5);
      ctx.fill();
      // Белая волна
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-7.5, 2.5);
      ctx.quadraticCurveTo(-2, -1.5, 0, 2);
      ctx.quadraticCurveTo(3, 5.5, 7.5, 1.5);
      ctx.stroke();
      break;
    }
    case 'chips': {
      // Стилизованная золотая пачка с эмблемой x2
      const pg = ctx.createLinearGradient(-11, -13, 11, 13);
      pg.addColorStop(0, '#fde047');
      pg.addColorStop(1, '#d97706');
      ctx.fillStyle = pg;
      rr(ctx, -11, -13, 22, 26, 4);
      ctx.fill();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Тёмный бейдж по центру
      ctx.fillStyle = 'rgba(24, 24, 38, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('x2', 0, 0.5);
      break;
    }
    case 'kfc': {
      // Полосатый красно-белый баскет с золотой окантовкой
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(12, -5);
      ctx.lineTo(9, 13);
      ctx.lineTo(-9, 13);
      ctx.closePath();
      ctx.fill();
      // Красные полоски
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(-7.5, -4.5, 4, 17);
      ctx.fillRect(3.5, -4.5, 4, 17);
      // Ободок баскета
      ctx.fillStyle = '#fbbf24';
      rr(ctx, -13, -7, 26, 3.2, 1.5);
      ctx.fill();
      // Хрустящая верхушка
      ctx.fillStyle = '#d97706';
      for (const [cx, cy, cr] of [
        [-6, -9.5, 4.2],
        [0, -11.5, 4.8],
        [6, -9.5, 4.2],
      ] as const) {
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, 6.283);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}
