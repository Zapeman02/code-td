import { TURRET_TYPES, type TurretType } from "../shared/codes";
import type { TurretView } from "../worker/protocol";

const S = 2;
const TURRET_SPRITE_SIZE = 80;
const HEAD_SPRITE_SIZE = 160;
const ENEMY_SPRITE_SIZE = 100;
const SHADOW_SIZE = 64;

export const BARREL_LENGTH: Record<TurretType, number> = { gunner: 40, cannon: 46, sniper: 62, cryo: 34 };

const ENEMY_BODY_HALF_LENGTH = [11, 13, 22, 14, 28, 12, 18, 36] as const;
const ENEMY_HALF_LENGTH_PER_RADIUS = 1.4;
const ICON_SCALE = 0.42;

let dpr = 1;
export function spriteScale(): number {
  return dpr;
}

export function setSpriteScale(value: number): void {
  dpr = value;
}

type Draw = (ctx: CanvasRenderingContext2D) => void;

function makeSprite(size: number, draw: Draw): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size * S;
  canvas.height = size * S;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(S, S);
    ctx.translate(size / 2, size / 2);
    draw(ctx);
  }
  return canvas;
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, stroke?: string, lw = 1): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeRect(x, y, w, h);
  }
}

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = "#8a7a68";
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1a1410";
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function hatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = "#2a1a0c";
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = -h; k < w + h; k += 6) {
    ctx.moveTo(x + k, y);
    ctx.lineTo(x + k + h, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

function polygon(ctx: CanvasRenderingContext2D, pts: readonly number[], fill: string, stroke: string, lw: number): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function circle(ctx: CanvasRenderingContext2D, r: number, fill: string, stroke?: string, lw = 2): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function shadow(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.arc(3, 4, r, 0, Math.PI * 2);
  ctx.fill();
}

const BASE_DRAW: Record<TurretType, Draw> = {
  gunner: (ctx) => {
    shadow(ctx, 27);
    polygon(ctx, [-22, -9, -9, -22, 9, -22, 22, -9, 22, 9, 9, 22, -9, 22, -22, 9], "#3b322b", "#16110d", 2);
    rivet(ctx, -15, -15);
    rivet(ctx, 15, -15);
    rivet(ctx, -15, 15);
    rivet(ctx, 15, 15);
  },
  cannon: (ctx) => {
    shadow(ctx, 30);
    box(ctx, -26, -26, 52, 52, "#4a3e33", "#16110d", 2);
    hatch(ctx, -26, -26, 52, 10);
    rivet(ctx, -20, 20);
    rivet(ctx, 20, 20);
  },
  sniper: (ctx) => {
    shadow(ctx, 24);
    polygon(ctx, [-18, -18, 18, -18, 22, 0, 18, 18, -18, 18, -22, 0], "#3b322b", "#16110d", 2);
    rivet(ctx, -14, -13);
    rivet(ctx, 14, -13);
  },
  cryo: (ctx) => {
    shadow(ctx, 24);
    circle(ctx, 21, "#3b322b", "#16110d");
    circle(ctx, 12, "#6f9aa0", "#16110d");
    circle(ctx, 5, "#c9e3e6");
  },
};

const HEAD_DRAW: Record<TurretType, Draw> = {
  gunner: (ctx) => {
    box(ctx, 4, -9, 36, 7, "#24201c", "#0e0b09");
    box(ctx, 4, 2, 36, 7, "#24201c", "#0e0b09");
    box(ctx, -10, -11, 20, 22, "#a4441c", "#16110d", 2);
  },
  cannon: (ctx) => {
    box(ctx, 0, -8, 44, 16, "#2a2420", "#0e0b09", 2);
    box(ctx, 38, -10, 8, 20, "#1a1612");
    circle(ctx, 15, "#6a5a48", "#16110d");
  },
  sniper: (ctx) => {
    box(ctx, 0, -3, 62, 6, "#1a1612", "#0e0b09");
    box(ctx, 18, -8, 14, 5, "#5a4c3f");
    box(ctx, -9, -9, 18, 18, "#7a6a56", "#16110d", 2);
  },
  cryo: (ctx) => {
    box(ctx, 12, -5, 22, 10, "#2a2420", "#0e0b09");
    circle(ctx, 6, "#6f9aa0", "#16110d", 1.5);
  },
};

const ENEMY_DRAW: readonly Draw[] = [
  (ctx) => {
    box(ctx, -11, -4, 22, 8, "#5a2a14");
    box(ctx, -14, -2, 5, 4, "#111");
    box(ctx, 9, -2, 5, 4, "#111");
    circle(ctx, 3.5, "#d9c7a0", "#3a2a18", 1);
  },
  (ctx) => {
    ctx.strokeStyle = "rgba(226,201,149,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-17, -4);
    ctx.lineTo(-33, -4);
    ctx.moveTo(-17, 4);
    ctx.lineTo(-39, 4);
    ctx.stroke();
    box(ctx, -13, -8, 26, 16, "#c8642a", "#1a0d06", 1.5);
    box(ctx, -16, -11, 7, 5, "#111");
    box(ctx, 9, -11, 7, 5, "#111");
    box(ctx, -16, 6, 7, 5, "#111");
    box(ctx, 9, 6, 7, 5, "#111");
    box(ctx, 2, -4, 7, 8, "#3a1a0a");
  },
  (ctx) => {
    box(ctx, -22, -13, 44, 26, "#55504a", "#16110d", 2);
    hatch(ctx, -22, -13, 44, 26);
    box(ctx, 10, -11, 10, 22, "#3a3530");
    for (const [x, y] of [[-16, -8], [-16, 8], [0, -8], [0, 8]]) rivet(ctx, x, y);
  },
  (ctx) => {
    box(ctx, -15, -12, 30, 5, "#1c1713");
    box(ctx, -15, 7, 30, 5, "#1c1713");
    box(ctx, -14, -9, 28, 18, "#7a4a2a", "#16110d", 1.5);
    box(ctx, 4, -6, 8, 12, "#5a331b");
    rivet(ctx, -9, -5);
    rivet(ctx, -9, 5);
  },
  (ctx) => {
    box(ctx, -28, -9, 38, 18, "#4c4339", "#16110d", 1.5);
    box(ctx, -26, -7, 10, 14, "#8a6a46", "#16110d", 1);
    box(ctx, -14, -7, 10, 14, "#9a7a4e", "#16110d", 1);
    box(ctx, -2, -7, 10, 14, "#8a6a46", "#16110d", 1);
    box(ctx, 10, -8, 16, 16, "#6e5236", "#16110d", 1.5);
    box(ctx, 18, -6, 6, 12, "#2a2420");
    box(ctx, -24, -12, 8, 4, "#111");
    box(ctx, -24, 8, 8, 4, "#111");
    box(ctx, 12, -12, 8, 4, "#111");
    box(ctx, 12, 8, 8, 4, "#111");
  },
  (ctx) => {
    box(ctx, -12, -6, 24, 12, "#c2a572", "#8a6a40", 1.5);
    box(ctx, -14, -9, 6, 4, "#3a2e20");
    box(ctx, 8, -9, 6, 4, "#3a2e20");
    box(ctx, -14, 5, 6, 4, "#3a2e20");
    box(ctx, 8, 5, 6, 4, "#3a2e20");
    box(ctx, 3, -4, 6, 8, "#8a6a40");
  },
  (ctx) => {
    box(ctx, -18, -11, 36, 22, "#5d6650", "#16110d", 2);
    box(ctx, 8, -9, 9, 18, "#3a3f30");
    box(ctx, -15, -8, 20, 16, "#e8dcc0", "#16110d", 1);
    box(ctx, -9, -2.5, 8, 5, "#3f9a3a");
    box(ctx, -7.5, -6, 5, 12, "#3f9a3a");
    rivet(ctx, -16, -9);
    rivet(ctx, -16, 9);
  },
  (ctx) => {
    ctx.fillStyle = "#1a1612";
    for (let x = -26; x <= 18; x += 11) {
      polygon(ctx, [x, -17, x + 5, -24, x + 10, -17], "#8a7a68", "#0e0b09", 1);
      polygon(ctx, [x, 17, x + 5, 24, x + 10, 17], "#8a7a68", "#0e0b09", 1);
    }
    polygon(ctx, [32, -10, 42, 0, 32, 10], "#8a7a68", "#0e0b09", 1.5);
    box(ctx, -34, -17, 66, 34, "#2a2420", "#0e0b09", 2.5);
    hatch(ctx, -34, -17, 66, 34);
    box(ctx, 8, -14, 20, 28, "#a4441c", "#16110d", 2);
    box(ctx, -26, -11, 28, 22, "#1a1612", "#0e0b09", 1.5);
    box(ctx, -38, -21, 12, 7, "#111");
    box(ctx, -38, 14, 12, 7, "#111");
    box(ctx, 14, -21, 12, 7, "#111");
    box(ctx, 14, 14, 12, 7, "#111");
    for (const [x, y] of [[-30, -13], [-30, 13], [2, -13], [2, 13], [22, -10], [22, 10]]) rivet(ctx, x, y);
  },
];

interface TurretSprite {
  base: HTMLCanvasElement;
  head: HTMLCanvasElement;
}

const turretSprites = new Map<TurretType, TurretSprite>();
const enemySprites: HTMLCanvasElement[] = [];
let shadowSprite: HTMLCanvasElement | null = null;

function turretSprite(type: TurretType): TurretSprite {
  let s = turretSprites.get(type);
  if (!s) {
    s = { base: makeSprite(TURRET_SPRITE_SIZE, BASE_DRAW[type]), head: makeSprite(HEAD_SPRITE_SIZE, HEAD_DRAW[type]) };
    turretSprites.set(type, s);
  }
  return s;
}

function enemySprite(index: number): HTMLCanvasElement {
  let s = enemySprites[index];
  if (!s) {
    s = makeSprite(ENEMY_SPRITE_SIZE, ENEMY_DRAW[index] ?? ENEMY_DRAW[0]);
    enemySprites[index] = s;
  }
  return s;
}

function getShadow(): HTMLCanvasElement {
  shadowSprite ??= makeSprite(SHADOW_SIZE, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, SHADOW_SIZE / 2);
    g.addColorStop(0, "rgba(0,0,0,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-SHADOW_SIZE / 2, -SHADOW_SIZE / 2, SHADOW_SIZE, SHADOW_SIZE);
  });
  return shadowSprite;
}

export function warmSprites(): void {
  for (const t of TURRET_TYPES) turretSprite(t);
  for (let i = 0; i < ENEMY_DRAW.length; i++) enemySprite(i);
  getShadow();
}

const MODULE_OFFSET = 27;
const MODULE_W = 7;
const MODULE_STEP = 8;
const COOLING_FIN = "#7fb8c0";
const CPU_LED = "#8fd46a";

/** Upgrade pips under a turret: path A, then path B. */
const PATH_PIP = ["#a4441c", "#4f8fa8"] as const;

/** Side add-ons that show upgrades: coolant fins on the left, CPU lights on the right. */
function drawModuleStack(ctx: CanvasRenderingContext2D, x: number, cy: number, count: number, color: string): void {
  if (count <= 0) return;
  const h = count * MODULE_STEP + 2;
  const top = cy - h / 2;
  ctx.fillStyle = "#16110d";
  ctx.fillRect(x - 1, top - 1, MODULE_W + 2, h + 2);
  ctx.fillStyle = "#3b322b";
  ctx.fillRect(x, top, MODULE_W, h);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) ctx.fillRect(x + 1, top + 2 + i * MODULE_STEP, MODULE_W - 2, MODULE_STEP - 3);
}

export function drawTurret(ctx: CanvasRenderingContext2D, view: TurretView): void {
  const sprite = turretSprite(view.type);
  const half = TURRET_SPRITE_SIZE / 2;
  ctx.drawImage(sprite.base, view.x - half, view.y - half, TURRET_SPRITE_SIZE, TURRET_SPRITE_SIZE);
  const [a0, b0] = view.tiers;
  const pips = a0 + b0;
  for (let i = 0; i < pips; i++) {
    ctx.fillStyle = i < a0 ? PATH_PIP[0] : PATH_PIP[1];
    ctx.fillRect(view.x - (pips * 8 - 2) / 2 + i * 8, view.y + 30, 6, 6);
  }
  drawModuleStack(ctx, view.x - MODULE_OFFSET - MODULE_W, view.y, view.coolLevel, COOLING_FIN);
  drawModuleStack(ctx, view.x + MODULE_OFFSET, view.y, view.cpuLevel, CPU_LED);
  const a = (view.angle * Math.PI) / 180;
  const c = Math.cos(a) * dpr;
  const s = Math.sin(a) * dpr;
  ctx.setTransform(c, s, -s, c, view.x * dpr, view.y * dpr);
  const hh = HEAD_SPRITE_SIZE / 2;
  ctx.drawImage(sprite.head, -hh, -hh, HEAD_SPRITE_SIZE, HEAD_SPRITE_SIZE);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function drawEnemy(ctx: CanvasRenderingContext2D, typeIndex: number, x: number, y: number, heading: number, radius: number): void {
  const sh = radius * 3.2;
  ctx.drawImage(getShadow(), x - sh / 2 + 2, y - sh / 2 + 3, sh, sh);
  const a = (heading * Math.PI) / 180;
  const c = Math.cos(a) * dpr;
  const s = Math.sin(a) * dpr;
  ctx.setTransform(c, s, -s, c, x * dpr, y * dpr);
  const size = ENEMY_SPRITE_SIZE * ((radius * ENEMY_HALF_LENGTH_PER_RADIUS) / (ENEMY_BODY_HALF_LENGTH[typeIndex] ?? ENEMY_BODY_HALF_LENGTH[0]));
  ctx.drawImage(enemySprite(typeIndex), -size / 2, -size / 2, size, size);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function drawTurretIcon(ctx: CanvasRenderingContext2D, type: TurretType, cx: number, cy: number): void {
  const sprite = turretSprite(type);
  const b = TURRET_SPRITE_SIZE * ICON_SCALE;
  const h = HEAD_SPRITE_SIZE * ICON_SCALE;
  ctx.drawImage(sprite.base, cx - b / 2, cy - b / 2, b, b);
  ctx.drawImage(sprite.head, cx - h / 2, cy - h / 2, h, h);
}
