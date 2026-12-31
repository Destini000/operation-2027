import { shooterText } from '../../config/content';
import { store } from '../../state/store';
import { sound } from '../../audio/soundEngine';
import { fitCanvas, type FitCanvas } from '../../utils/canvas';
import { clamp, isMobile, lerp, pick, rand } from '../../utils/math';
import {
  BONUS_COLORS,
  drawBonusIcon,
  type Bonus,
  type BonusType,
  type Bullet,
  type Enemy,
  type EnemyBullet,
  type Particle,
  type Popup,
} from './entities';

export type ShooterDifficultyId = 'chill' | 'normal' | 'hard';

export interface ShooterDifficultyConfig {
  id: ShooterDifficultyId;
  title: string;
  emoji: string;
  targetScore: number;
  spawnMax: number;
  spawnMin: number;
  speedMul: number;
  maxHpCap: number;
  zigChance: number;
  shotChance: number;
  shotSpeed: number;
}

export const SHOOTER_DIFFICULTIES: Record<ShooterDifficultyId, ShooterDifficultyConfig> = {
  chill: {
    id: 'chill',
    title: 'Чилл',
    emoji: '❄️',
    targetScore: 5000,
    spawnMax: 1.15,
    spawnMin: 0.62,
    speedMul: 0.85,
    maxHpCap: 2,
    zigChance: 0.25,
    shotChance: 0,
    shotSpeed: 0,
  },
  normal: {
    id: 'normal',
    title: 'Норм',
    emoji: '🚀',
    targetScore: 8000,
    spawnMax: 0.95,
    spawnMin: 0.44,
    speedMul: 1.0,
    maxHpCap: 3,
    zigChance: 0.42,
    shotChance: 0.28,
    shotSpeed: 210,
  },
  hard: {
    id: 'hard',
    title: 'Пот',
    emoji: '🔥',
    targetScore: 12000,
    spawnMax: 0.78,
    spawnMin: 0.34,
    speedMul: 1.18,
    maxHpCap: 4,
    zigChance: 0.55,
    shotChance: 0.52,
    shotSpeed: 255,
  },
};

const MAX_HP = 5;

export interface HudState {
  hp: number;
  maxHp: number;
  score: number;
  targetScore: number;
  progress: number; // 0..1
  buffs: string[];
  difficultyTitle: string;
  difficultyEmoji: string;
}

export interface ShooterCallbacks {
  onHud: (s: HudState) => void;
  onRevive: () => void;
  onWin: (score: number) => void;
  onLose: (score: number) => void;
}

const ALL_BONUSES: BonusType[] = ['chocolate', 'mug', 'figurine', 'cola', 'chips', 'kfc'];
const ACH: Record<BonusType, 'chocolate' | 'mug' | 'figurine' | 'cola' | 'chips' | 'kfc'> = {
  chocolate: 'chocolate',
  mug: 'mug',
  figurine: 'figurine',
  cola: 'cola',
  chips: 'chips',
  kfc: 'kfc',
};

function makeUnseenQueue(): BonusType[] {
  const base: BonusType[] = ['chocolate', 'mug', 'figurine', 'cola', 'chips'];
  for (let i = base.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = base[i] as BonusType;
    base[i] = base[j] as BonusType;
    base[j] = tmp;
  }
  // Редкая плюшка из KFC гарантированно выпадает во второй половине очереди
  const kfcPos = 4 + Math.floor(Math.random() * 2);
  base.splice(kfcPos, 0, 'kfc');
  return base;
}

export class ShooterGame {
  private f: FitCanvas;
  private raf = 0;
  private last = 0;
  private running = false;
  private destroyed = false;

  private t = 0; // игровое время
  private score = 0;
  private hp = MAX_HP;
  private revived = false;
  private state: 'playing' | 'won' | 'lost' = 'playing';
  private endTimer = 0;

  private ship = { x: 0, y: 0 };
  private target = { x: 0, y: 0 };
  private keys = new Set<string>();
  private usingKeys = false;

  private diff: ShooterDifficultyConfig;
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private bonuses: Bonus[] = [];
  private parts: Particle[] = [];
  private popups: Popup[] = [];
  private stars: { x: number; y: number; z: number }[] = [];

  private spawnT = 0.6;
  private fireT = 0;
  private unseenBonuses: BonusType[] = makeUnseenQueue();
  private droppedBonuses = 0;
  private nextBonusTime = 5;
  private rapidT = 0;
  private laser2T = 0;
  private score2T = 0;
  private shieldT = 0;
  private shieldGold = false;
  private invuln = 0;
  private shake = 0;
  private timeScale = 1;
  private slowRemain = 0;
  private wave: { r: number; x: number; y: number } | null = null;
  private mobile = isMobile();
  private labelWidths = new Map<string, number>();
  private lastHud = '';

  private cleanups: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    difficulty: ShooterDifficultyId,
    private cb: ShooterCallbacks,
  ) {
    this.diff = SHOOTER_DIFFICULTIES[difficulty];
    this.f = fitCanvas(canvas, (w, h) => {
      this.ship.x = clamp(this.ship.x || w / 2, 20, w - 20);
      this.ship.y = h - Math.min(120, h * 0.2);
      if (!this.target.x) {
        this.target.x = w / 2;
        this.target.y = this.ship.y;
      }
      if (this.stars.length === 0) {
        for (let i = 0; i < 70; i++) this.stars.push({ x: rand(0, w), y: rand(0, h), z: rand(0.3, 1) });
      }
    });
    this.bindInput();
    store.addAttempt('shooter');
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)['__shooterDebug'] = {
        state: () => ({
          diff: this.diff.id,
          score: this.score,
          targetScore: this.diff.targetScore,
          hp: this.hp,
          enemies: this.enemies.map((e) => e.maxHp),
          unseenBonuses: this.unseenBonuses.slice(),
        }),
      };
    }
  }

  // ---------- ввод ----------
  private bindInput(): void {
    const c = this.canvas;
    const setT = (e: PointerEvent): void => {
      const r = c.getBoundingClientRect();
      this.target.x = e.clientX - r.left;
      this.target.y = e.clientY - r.top - (e.pointerType === 'touch' ? 70 : 0);
      this.usingKeys = false;
    };
    const down = (e: PointerEvent): void => {
      e.preventDefault();
      c.setPointerCapture?.(e.pointerId);
      setT(e);
    };
    const move = (e: PointerEvent): void => setT(e);
    const kd = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'ц', 'ф', 'ы', 'в'].includes(k)) {
        e.preventDefault();
        this.keys.add(k);
        this.usingKeys = true;
      }
    };
    const ku = (e: KeyboardEvent): void => {
      this.keys.delete(e.key.toLowerCase());
    };
    const vis = (): void => {
      if (document.hidden) this.pause();
      else this.resume();
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    document.addEventListener('visibilitychange', vis);
    this.cleanups.push(() => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', vis);
    });
  }

  // ---------- жизненный цикл ----------
  start(): void {
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }
  private pause(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
  private resume(): void {
    if (this.destroyed || this.running || this.state !== 'playing') return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy(): void {
    this.destroyed = true;
    this.pause();
    this.cleanups.forEach((c) => c());
    this.f.destroy();
    if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>)['__shooterDebug'];
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(real);
    this.draw();
  };

  // ---------- логика ----------
  private update(real: number): void {
    // slow-mo (1 секунда)
    if (this.slowRemain > 0) {
      this.slowRemain -= real;
      const k = clamp(1 - this.slowRemain / 1.0, 0, 1);
      this.timeScale = lerp(0.2, 1, k * k);
      if (this.slowRemain <= 0) this.timeScale = 1;
    }
    const dt = real * this.timeScale;
    const { width: w, height: h } = this.f;

    // фоновые звёзды
    for (const s of this.stars) {
      s.y += 60 * s.z * dt;
      if (s.y > h) {
        s.y = 0;
        s.x = rand(0, w);
      }
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - real * 30);

    if (this.wave) {
      this.wave.r += 1500 * real;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i] as Enemy;
        if (Math.hypot(e.x - this.wave.x, e.y - this.wave.y) < this.wave.r) {
          this.killEnemy(e, i, false);
        }
      }
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const eb = this.enemyBullets[i] as EnemyBullet;
        if (Math.hypot(eb.x - this.wave.x, eb.y - this.wave.y) < this.wave.r) {
          this.enemyBullets.splice(i, 1);
        }
      }
      if (this.wave.r > Math.hypot(w, h)) this.wave = null;
    }

    this.updateParticles(dt, real);

    if (this.state === 'lost' || this.state === 'won') {
      this.endTimer -= real;
      if (this.state === 'won') {
        // победный салют
        if (Math.random() < 0.15) this.burst(rand(40, w - 40), rand(40, h * 0.5), pick(['#38bdf8', '#a855f7', '#fbbf24', '#6366f1']), 26, 220);
        for (const e of this.enemies) e.y += 200 * dt;
      }
      if (this.endTimer <= 0 && this.endTimer > -5) {
        this.endTimer = -10;
        if (this.state === 'won') this.cb.onWin(this.score);
        else this.cb.onLose(this.score);
      }
      this.emitHud();
      return;
    }

    this.t += dt;

    // движение корабля
    if (this.usingKeys) {
      const sp = 520 * real;
      const k = this.keys;
      if (k.has('a') || k.has('arrowleft') || k.has('ф')) this.target.x -= sp;
      if (k.has('d') || k.has('arrowright') || k.has('в')) this.target.x += sp;
      if (k.has('w') || k.has('arrowup') || k.has('ц')) this.target.y -= sp;
      if (k.has('s') || k.has('arrowdown') || k.has('ы')) this.target.y += sp;
    }
    this.target.x = clamp(this.target.x, 18, w - 18);
    this.target.y = clamp(this.target.y, h * 0.25, h - 24);
    const kf = 1 - Math.exp(-12 * real);
    this.ship.x += (this.target.x - this.ship.x) * kf;
    this.ship.y += (this.target.y - this.ship.y) * kf;

    // баффы
    this.rapidT = Math.max(0, this.rapidT - dt);
    this.laser2T = Math.max(0, this.laser2T - dt);
    this.score2T = Math.max(0, this.score2T - dt);
    this.shieldT = Math.max(0, this.shieldT - dt);
    this.invuln = Math.max(0, this.invuln - dt);

    // стрельба
    this.fireT -= dt;
    const interval = this.rapidT > 0 ? 0.08 : 0.16;
    while (this.fireT <= 0) {
      this.fireT += interval;
      this.fire();
    }

    const prog = clamp(this.score / this.diff.targetScore, 0, 1);

    // спавн врагов (бесконечно до целевого счёта)
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = lerp(this.diff.spawnMax, this.diff.spawnMin, prog) * rand(0.82, 1.18);
      this.spawnEnemy();
    }

    // умный дроп бонусов: сначала гарантированно все 6 невиданных, потом случайно
    const scoreMilestone = ((this.droppedBonuses + 1) / 7.2) * this.diff.targetScore;
    if (this.unseenBonuses.length > 0 && (this.t >= this.nextBonusTime || this.score >= scoreMilestone)) {
      const type = this.unseenBonuses.shift() as BonusType;
      this.spawnBonus(type);
      this.droppedBonuses++;
      this.nextBonusTime = this.t + rand(8.5, 11);
    } else if (this.unseenBonuses.length === 0 && this.t >= this.nextBonusTime) {
      this.spawnBonus(pick(ALL_BONUSES));
      this.droppedBonuses++;
      this.nextBonusTime = this.t + rand(8.5, 11);
    }

    // пули игрока
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i] as Bullet;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > w + 20) this.bullets.splice(i, 1);
    }

    // вражеские снаряды
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i] as EnemyBullet;
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (eb.y > h + 24 || eb.x < -24 || eb.x > w + 24) {
        this.enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(eb.x - this.ship.x, eb.y - this.ship.y) < eb.r + 12) {
        this.enemyBullets.splice(i, 1);
        this.hitShip();
        if (this.state !== 'playing') break;
      }
    }

    // враги
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i] as Enemy;
      e.y += e.vy * dt;
      e.phase += dt * 2;
      e.x = clamp(e.baseX + Math.sin(e.phase) * e.zig, e.w / 2, w - e.w / 2);
      e.flash = Math.max(0, e.flash - dt * 6);
      if (e.shootT > 0 && e.y > 36 && e.y < h * 0.62) {
        e.shootT -= dt;
        if (e.shootT <= 0) {
          this.fireEnemyBullet(e);
          e.shootT = rand(2.2, 3.4);
        }
      }
      if (e.y > h + 50) {
        this.enemies.splice(i, 1);
        continue;
      }
      // пули
      for (let j = this.bullets.length - 1; j >= 0; j--) {
        const b = this.bullets[j] as Bullet;
        if (Math.abs(b.x - e.x) < e.w / 2 + 3 && Math.abs(b.y - e.y) < e.h / 2 + 6) {
          this.bullets.splice(j, 1);
          e.hp--;
          e.flash = 1;
          this.spark(b.x, b.y, '#e0e7ff', 4);
          if (e.hp <= 0) {
            this.killEnemy(e, i, true);
            break;
          }
        }
      }
    }
    // столкновение с кораблём
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i] as Enemy;
      if (Math.abs(this.ship.x - e.x) < e.w / 2 + 12 && Math.abs(this.ship.y - e.y) < e.h / 2 + 14) {
        this.killEnemy(e, i, false);
        this.hitShip();
        if (this.state !== 'playing') break;
      }
    }

    // бонусы
    for (let i = this.bonuses.length - 1; i >= 0; i--) {
      const b = this.bonuses[i] as Bonus;
      b.y += 95 * dt;
      b.phase += dt * 2.5;
      b.x = clamp(b.baseX + Math.sin(b.phase) * 30, 30, w - 30);
      if (b.y > h + 40) {
        this.bonuses.splice(i, 1);
        continue;
      }
      if (Math.hypot(b.x - this.ship.x, b.y - this.ship.y) < 44) {
        this.bonuses.splice(i, 1);
        this.collect(b);
      }
    }

    // попапы
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i] as Popup;
      p.life -= real;
      p.y -= 40 * real;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    // двигатель
    if (Math.random() < 0.6) this.parts.push({ x: this.ship.x + rand(-4, 4), y: this.ship.y + 16, vx: rand(-20, 20), vy: rand(80, 160), life: 0.4, max: 0.4, size: rand(2, 4), color: pick(['#38bdf8', '#a855f7', '#6366f1']) });
    this.emitHud();
  }

  private fire(): void {
    const { x, y } = this.ship;
    if (this.laser2T > 0) {
      this.bullets.push({ x: x - 9, y: y - 16, vx: 0, vy: -700, power: 2 });
      this.bullets.push({ x: x + 9, y: y - 16, vx: 0, vy: -700, power: 2 });
    } else {
      this.bullets.push({ x, y: y - 18, vx: 0, vy: -640 });
    }
    if (this.timeScale === 1) sound.shoot();
  }

  private fireEnemyBullet(e: Enemy): void {
    const dx = this.ship.x - e.x;
    const dy = Math.max(120, this.ship.y - e.y);
    const len = Math.hypot(dx, dy);
    const sp = this.diff.shotSpeed;
    const vx = clamp((dx / len) * sp, -95, 95);
    const vy = Math.max(sp * 0.78, (dy / len) * sp);
    this.enemyBullets.push({ x: e.x, y: e.y + e.h / 2 + 4, vx, vy, r: 6 });
  }

  private spawnEnemy(): void {
    const { width: w } = this.f;
    const p = clamp(this.score / this.diff.targetScore, 0, 1);
    const label = pick(shooterText.enemyLabels);
    let lw = this.labelWidths.get(label);
    if (!lw) {
      this.f.ctx.font = '700 13px system-ui, sans-serif';
      lw = this.f.ctx.measureText(label).width;
      this.labelWidths.set(label, lw);
    }
    const width = lw + 26;
    let hp = 1;
    const r = Math.random();
    if (this.diff.id === 'chill') {
      if (p > 0.25 && r < 0.45) hp = 2;
    } else if (this.diff.id === 'normal') {
      if (p > 0.45 && r < 0.28) hp = 3;
      else if (p > 0.12 && r < 0.52) hp = 2;
    } else {
      if (p > 0.45 && r < 0.25) hp = 4;
      else if (p > 0.2 && r < 0.5) hp = 3;
      else if (r < 0.72) hp = 2;
    }
    hp = Math.min(hp, this.diff.maxHpCap);
    const canShoot =
      this.diff.shotChance > 0 &&
      (this.diff.id === 'hard' || p > 0.12) &&
      Math.random() < this.diff.shotChance * (0.65 + 0.5 * p);
    const baseX = rand(width / 2 + 8, Math.max(width / 2 + 9, w - width / 2 - 8));
    this.enemies.push({
      x: baseX,
      baseX,
      y: -30,
      w: width,
      h: 34,
      hp,
      maxHp: hp,
      vy: ((this.mobile ? 70 : 85) + p * 68 + rand(0, 28)) * this.diff.speedMul,
      zig: Math.random() < this.diff.zigChance ? rand(22, 62) : 0,
      phase: rand(0, 6),
      label,
      hue: pick([250, 270, 200, 290]),
      flash: 0,
      shootT: canShoot ? rand(0.9, 2.2) : 0,
    });
  }

  private spawnBonus(type: BonusType): void {
    const { width: w } = this.f;
    const x = rand(50, w - 50);
    this.bonuses.push({ x, baseX: x, y: -30, type, phase: rand(0, 6) });
  }

  private collect(b: Bonus): void {
    const info = shooterText.bonuses[b.type];
    if (b.type === 'chips') sound.crunch();
    else sound.pickup();
    this.spark(b.x, b.y, BONUS_COLORS[b.type], 18);
    this.popups.push({ x: b.x, y: b.y, text: `${info.label}: ${info.effect}`, life: 1.8, color: '#fff' });
    switch (b.type) {
      case 'chocolate':
        this.hp = Math.min(MAX_HP, this.hp + 1);
        break;
      case 'mug':
        this.shieldT = Math.max(this.shieldT, 5);
        this.shieldGold = false;
        sound.shield();
        break;
      case 'figurine':
        this.laser2T = 7;
        break;
      case 'cola':
        this.rapidT = 6;
        break;
      case 'chips':
        this.score2T = 7;
        break;
      case 'kfc':
        this.score += 500;
        this.shieldT = Math.max(this.shieldT, 3);
        this.shieldGold = false;
        sound.shield();
        break;
    }
    store.unlock(ACH[b.type]);
    if (this.score >= this.diff.targetScore && this.state === 'playing') this.win();
  }

  private hitShip(): void {
    if (this.invuln > 0 || this.shieldT > 0) return;
    this.hp--;
    this.invuln = 1.2;
    this.shake = 12;
    sound.hurt();
    this.spark(this.ship.x, this.ship.y, '#f87171', 16);
    if (this.hp <= 0) {
      if (!this.revived) this.revive();
      else this.lose();
    }
  }

  private revive(): void {
    this.revived = true;
    this.hp = MAX_HP;
    this.slowRemain = 1.0;
    this.timeScale = 0.2;
    this.wave = { r: 10, x: this.ship.x, y: this.ship.y };
    this.shieldT = 4;
    this.shieldGold = true;
    this.invuln = 4;
    this.shake = 18;
    sound.slowmo();
    sound.shield();
    sound.revive();
    store.unlock('secondWind');
    this.cb.onRevive();
  }

  private lose(): void {
    this.state = 'lost';
    this.endTimer = 0.9;
    sound.explosion(true);
    sound.gameOver();
    this.burst(this.ship.x, this.ship.y, '#f87171', 50, 320);
    this.shake = 20;
    store.unlock('dumb');
  }

  private win(): void {
    this.state = 'won';
    this.endTimer = 1.8;
    sound.win();
    this.bullets.length = 0;
    this.enemyBullets.length = 0;
    store.completeMission('shooter');
    store.unlock('shooterWin');
  }

  private killEnemy(e: Enemy, idx: number, scored: boolean): void {
    this.enemies.splice(idx, 1);
    this.burst(e.x, e.y, `hsl(${e.hue},90%,65%)`, 16, 200);
    sound.explosion(false);
    this.shake = Math.max(this.shake, 4);
    if (scored) {
      const mul = this.score2T > 0 ? 2 : 1;
      const gain = e.maxHp * 100 * mul;
      this.score += gain;
      if (e.maxHp >= 2 || mul > 1) {
        this.popups.push({
          x: e.x,
          y: e.y,
          text: mul > 1 ? `+${gain} x2` : `+${gain}`,
          life: 0.9,
          color: mul > 1 ? '#fde047' : '#7dd3fc',
        });
      }
      if (this.score >= this.diff.targetScore && this.state === 'playing') this.win();
    }
  }

  // ---------- частицы ----------
  private spark(x: number, y: number, color: string, n: number): void {
    this.burst(x, y, color, n, 140);
  }
  private burst(x: number, y: number, color: string, n: number, speed: number): void {
    const cnt = this.mobile ? Math.ceil(n / 2) : n;
    for (let i = 0; i < cnt; i++) {
      if (this.parts.length > (this.mobile ? 200 : 400)) return;
      const a = rand(0, 6.283);
      const s = rand(speed * 0.2, speed);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), max: 0.9, size: rand(1.5, 3.5), color });
    }
  }
  private updateParticles(dt: number, _real: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i] as Particle;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this.parts.splice(i, 1);
    }
  }

  private emitHud(): void {
    const buffs: string[] = [];
    if (this.rapidT > 0) buffs.push('🥤 ' + this.rapidT.toFixed(0) + 'с');
    if (this.laser2T > 0) buffs.push('🗿 x2 ' + this.laser2T.toFixed(0) + 'с');
    if (this.score2T > 0) buffs.push('🥔 x2 ' + this.score2T.toFixed(0) + 'с');
    if (this.shieldT > 0) buffs.push('🛡 ' + this.shieldT.toFixed(0) + 'с');
    const s: HudState = {
      hp: this.hp,
      maxHp: MAX_HP,
      score: this.score,
      targetScore: this.diff.targetScore,
      progress: clamp(this.score / this.diff.targetScore, 0, 1),
      buffs,
      difficultyTitle: this.diff.title,
      difficultyEmoji: this.diff.emoji,
    };
    const key = `${s.hp}|${s.score}|${s.progress.toFixed(3)}|${buffs.join(',')}`;
    if (key !== this.lastHud) {
      this.lastHud = key;
      this.cb.onHud(s);
    }
  }

  // ---------- рендер ----------
  private draw(): void {
    const { ctx, width: w, height: h } = this.f;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (this.shake > 0) ctx.translate(rand(-this.shake, this.shake) * 0.5, rand(-this.shake, this.shake) * 0.5);

    // фон
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b0e1a');
    bg.addColorStop(1, '#1b1a3a');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, w + 40, h + 40);
    ctx.fillStyle = '#c7d2fe';
    for (const s of this.stars) {
      ctx.globalAlpha = 0.3 + s.z * 0.6;
      ctx.fillRect(s.x, s.y, s.z * 2, s.z * 2 + 2);
    }
    ctx.globalAlpha = 1;

    // частицы
    for (const p of this.parts) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // пули игрока
    ctx.fillStyle = '#7dd3fc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = this.mobile ? 0 : 10;
    for (const b of this.bullets) {
      ctx.beginPath();
      ctx.roundRect(b.x - 2, b.y - 8, 4, 16, 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // вражеские снаряды
    if (this.enemyBullets.length > 0) {
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = this.mobile ? 4 : 14;
      for (const eb of this.enemyBullets) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.r, 0, 6.283);
        ctx.fill();
        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.r * 0.45, 0, 6.283);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    // враги
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const e of this.enemies) {
      const col = `hsl(${e.hue},85%,${60 + e.flash * 25}%)`;
      ctx.shadowColor = col;
      ctx.shadowBlur = this.mobile ? 4 : 14;
      ctx.fillStyle = `hsla(${e.hue},60%,${14 + e.flash * 40}%,0.92)`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.fillText(e.label, e.x, e.y + 1);
      if (e.maxHp > 1) {
        for (let i = 0; i < e.maxHp; i++) {
          ctx.fillStyle = i < e.hp ? col : 'rgba(255,255,255,0.15)';
          ctx.fillRect(e.x - e.maxHp * 5 + i * 10 + 1, e.y + e.h / 2 - 5, 8, 3);
        }
      }
    }

    // бонусы (в стеклянных капсулах)
    for (const b of this.bonuses) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.sin(b.phase) * 0.14);
      drawBonusIcon(ctx, b.type);
      ctx.restore();
    }

    // корабль
    if (this.state !== 'lost') this.drawShip(ctx);

    // ударная волна
    if (this.wave) {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.8;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(this.wave.x, this.wave.y, this.wave.r, 0, 6.283);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    // попапы
    ctx.font = '700 14px system-ui, sans-serif';
    for (const p of this.popups) {
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.text, clamp(p.x, 90, w - 90), p.y);
      ctx.fillText(p.text, clamp(p.x, 90, w - 90), p.y);
    }
    ctx.globalAlpha = 1;

    // слоу-мо тонировка
    if (this.slowRemain > 0) {
      ctx.fillStyle = `rgba(168,85,247,${0.18 * (this.slowRemain / 1.0)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  private drawShip(ctx: CanvasRenderingContext2D): void {
    const { x, y } = this.ship;
    if (this.invuln > 0 && !this.shieldGold && Math.floor(this.invuln * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(0, -20, 0, 18);
    g.addColorStop(0, '#e0f2fe');
    g.addColorStop(1, '#6366f1');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(15, 16);
    ctx.lineTo(0, 9);
    ctx.lineTo(-15, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b0e1a';
    ctx.beginPath();
    ctx.ellipse(0, -2, 3.5, 6, 0, 0, 6.283);
    ctx.fill();
    if (this.shieldT > 0) {
      const col = this.shieldGold ? '#fbbf24' : '#38bdf8';
      ctx.strokeStyle = col;
      ctx.fillStyle = this.shieldGold ? 'rgba(251,191,36,0.15)' : 'rgba(56,189,248,0.12)';
      ctx.lineWidth = 3;
      ctx.shadowColor = col;
      ctx.shadowBlur = 22;
      ctx.globalAlpha = this.shieldT < 1 ? 0.4 + 0.6 * Math.abs(Math.sin(this.shieldT * 14)) : 1;
      ctx.beginPath();
      ctx.arc(0, 0, 34 + Math.sin(performance.now() / 120) * 2, 0, 6.283);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
