import { TURRET_TYPES, type TurretType } from "../shared/codes";
import type { Tiers } from "../data/towers";
import type { TurretView } from "../worker/protocol";

const S = 2;
const TURRET_SPRITE_SIZE = 80;
const HEAD_SPRITE_SIZE = 160;
const ENEMY_SPRITE_SIZE = 100;
const SHADOW_SIZE = 64;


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
  missile: (ctx) => {
    shadow(ctx, 27);
    box(ctx, -23, -23, 46, 46, "#4a4a36", "#16110d", 2);
    hatch(ctx, -23, 13, 46, 10);
    for (const [x, y] of [[-17, -17], [17, -17], [-17, 7], [17, 7]]) rivet(ctx, x, y);
  },
  purifier: (ctx) => {
    shadow(ctx, 26);
    circle(ctx, 23, "#3b322b", "#16110d");
    circle(ctx, 17, "#2f5f6a", "#16110d");
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      rivet(ctx, Math.cos(t) * 20, Math.sin(t) * 20);
    }
  },
  barricade: (ctx) => {
    shadow(ctx, 26);
    polygon(ctx, [-24, -14, 0, -24, 24, -14, 24, 14, 0, 24, -24, 14], "#4a3e33", "#16110d", 2);
    for (const [x, y] of [[-16, -9], [16, -9], [-16, 9], [16, 9]]) rivet(ctx, x, y);
  },
  radar: (ctx) => {
    shadow(ctx, 25);
    box(ctx, -22, -22, 44, 44, "#3b322b", "#16110d", 2);
    hatch(ctx, -22, -22, 44, 8);
    for (const [x, y] of [[-16, 16], [16, 16]]) rivet(ctx, x, y);
  },
  spotter: (ctx) => {
    shadow(ctx, 22);
    polygon(ctx, [0, -24, 22, 12, -22, 12], "#3b322b", "#16110d", 2);
    for (const [x, y] of [[0, -14], [13, 7], [-13, 7]]) rivet(ctx, x, y);
  },
};

type HeadDraw = (ctx: CanvasRenderingContext2D, a: number, b: number) => void;

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string, lw = 1.5): void {
  ctx.save();
  ctx.translate(x, y);
  circle(ctx, r, fill, stroke, lw);
  ctx.restore();
}

/** Muzzle tip distance from the turret centre, for muzzle flashes. */
export function barrelLength(type: TurretType, tiers: Tiers): number {
  const [a, b] = tiers;
  switch (type) {
    case "gunner":
      return b >= 2 ? 50 : 40;
    case "cannon":
      return a >= 2 ? 34 : 46;
    case "sniper":
      return a >= 1 ? 68 : 62;
    case "cryo":
      return a >= 2 ? 42 : 34;
    case "missile":
      return 30;
    case "purifier":
      return 26;
    case "barricade":
      return 34;
    case "radar":
      return 24;
    case "spotter":
      return 30;
  }
}

/** Heads are drawn pointing right (+x). a/b = tier reached on path A/B; every tier adds a visible part. */
const HEAD_DRAW: Record<TurretType, HeadDraw> = {
  // A: Twin feed → Shotgun → Triple barrel. B: Heavy rounds → Long barrels → AP rounds.
  gunner: (ctx, a, b) => {
    const count = a >= 3 ? 3 : a >= 1 ? 2 : 1;
    const w = b >= 1 ? 9 : 7;
    const len = b >= 2 ? 46 : 36;
    const gap = w + 4;
    for (let i = 0; i < count; i++) {
      const y = (i - (count - 1) / 2) * gap - w / 2;
      box(ctx, 4, y, len, w, "#24201c", "#0e0b09");
      if (a >= 2) box(ctx, 4 + len - 6, y - 1.5, 8, w + 3, "#3a3530", "#0e0b09");
      if (b >= 3) box(ctx, 4 + len - 3, y, 4, w, "#c8642a");
    }
    const bodyH = count === 3 ? 30 : 22;
    box(ctx, -10, -bodyH / 2, 20, bodyH, "#a4441c", "#16110d", 2);
    if (a >= 2) dot(ctx, -6, bodyH / 2 + 2, 6, "#3a3530", "#0e0b09");
    if (b >= 1) box(ctx, -6, -4, 8, 8, "#5a4c3f", "#16110d");
  },
  // A: Wide charge → Mortar → Heavy mortar. B: Scrap shrapnel → Cluster bombs → Auto loader.
  cannon: (ctx, a, b) => {
    if (a >= 2) {
      const r = a >= 3 ? 15 : 12;
      box(ctx, 0, -r, 26, r * 2, "#2a2420", "#0e0b09", 2);
      if (a >= 3) for (const x of [6, 16]) box(ctx, x, -r - 1, 3, r * 2 + 2, "#5a4c3f");
      dot(ctx, 28, 0, r - 2, "#0e0b09", "#3a3530", 2);
    } else {
      box(ctx, 0, -8, 44, 16, "#2a2420", "#0e0b09", 2);
      if (a >= 1) box(ctx, 37, -13, 10, 26, "#1a1612", "#0e0b09");
      else box(ctx, 38, -10, 8, 20, "#1a1612");
    }
    if (b >= 2) for (const y of [-18, 18]) for (const x of [4, 13, 22]) dot(ctx, x, y, 3.5, "#6a5a48", "#16110d", 1);
    if (b >= 3) {
      box(ctx, -26, -9, 12, 18, "#3a3530", "#0e0b09", 1.5);
      box(ctx, -15, -3, 6, 6, "#c9a46a");
    }
    circle(ctx, 15, "#6a5a48", "#16110d");
    if (b >= 1) {
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2 + 0.5;
        const c = Math.cos(t);
        const sn = Math.sin(t);
        polygon(ctx, [c * 13 - sn * 4, sn * 13 + c * 4, c * 20, sn * 20, c * 13 + sn * 4, sn * 13 - c * 4], "#8a7a68", "#16110d", 1);
      }
      circle(ctx, 15, "#6a5a48", "#16110d");
    }
  },
  // A: Hollow points → Greased mount → Rail rifle. B: Scope → Bolt action → Semi-auto.
  sniper: (ctx, a, b) => {
    const len = a >= 1 ? 66 : 62;
    if (a >= 3) {
      box(ctx, 0, -6, len, 3, "#4f8fa8");
      box(ctx, 0, 3, len, 3, "#4f8fa8");
    }
    box(ctx, 0, -3, len, 6, "#1a1612", "#0e0b09");
    if (a >= 1) box(ctx, len - 6, -5, 6, 10, "#3a3530", "#0e0b09");
    if (b >= 1) box(ctx, 14, -10, 22, 7, "#5a4c3f", "#16110d");
    else box(ctx, 18, -8, 14, 5, "#5a4c3f");
    if (b >= 2) box(ctx, 4, 4, 4, 9, "#8a7a68", "#16110d");
    if (b >= 3) box(ctx, 10, 3, 10, 12, "#2a2420", "#0e0b09");
    const body = a >= 2 ? 22 : 18;
    box(ctx, -body / 2, -body / 2, body, body, "#7a6a56", "#16110d", 2);
    if (a >= 2) dot(ctx, 0, 0, 5, "#5a4c3f", "#16110d");
  },
  // A: Thick coolant → Pressure pump → Liquid nitrogen. B: Wide nozzle → Fast pump → Flash freeze.
  cryo: (ctx, a, b) => {
    const len = a >= 2 ? 30 : 22;
    const nozzles = b >= 2 ? [-5, 5] : [0];
    for (const y of nozzles) {
      box(ctx, 12, y - 5, len, 10, "#2a2420", "#0e0b09");
      if (b >= 1) polygon(ctx, [12 + len, y - 5, 12 + len + 6, y - 8, 12 + len + 6, y + 8, 12 + len, y + 5], "#3a3530", "#0e0b09", 1);
    }
    const tank = a >= 1 ? 9 : 6;
    circle(ctx, tank, a >= 3 ? "#c9e3e6" : "#6f9aa0", "#16110d", 1.5);
    if (b >= 3) {
      ctx.strokeStyle = "#c9e3e6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, tank + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  // A: Big warhead → Twin pods → Swarm. B: Long burn → Agile fins → Shaped charge.
  missile: (ctx, a, b) => {
    const tubes = a >= 3 ? 4 : a >= 2 ? 2 : 1;
    const h = tubes === 4 ? 32 : tubes === 2 ? 24 : 16;
    if (b >= 1) for (const y of [-h / 2 - 7, h / 2 + 1]) box(ctx, -12, y, 18, 6, "#c9a46a", "#16110d", 1);
    box(ctx, -16, -h / 2, 46, h, "#8a6a3a", "#16110d", 2);
    box(ctx, -16, -h / 2, 10, h, "#5a4428", "#16110d", 1);
    const pitch = h / tubes;
    for (let i = 0; i < tubes; i++) {
      const y = -h / 2 + pitch * i + pitch / 2;
      dot(ctx, 30, y, pitch / 2 - 1.5, "#0e0b09", "#2a2420", 1);
      dot(ctx, 30, y, Math.max(1.5, pitch / 2 - 4), a >= 1 ? "#e0643a" : "#d9cfbd");
      if (b >= 2) polygon(ctx, [8, y, 2, y - pitch / 2 + 1, 2, y + pitch / 2 - 1], "#8a7a68", "#16110d", 1);
    }
    if (b >= 3) box(ctx, 22, -h / 2 - 2, 4, h + 4, "#e0643a", "#16110d", 1);
    box(ctx, -8, -5, 10, 10, "#3a3530", "#0e0b09");
  },
  // A: Fine mesh → Reverse osmosis → Distillery. B: Wet ground → Coolant line → Scalding mist.
  purifier: (ctx, a, b) => {
    if (b >= 1) for (const [x, y] of [[-18, -14], [-20, 10], [-10, 18]]) dot(ctx, x, y, 3, "#7fc4d8");
    if (b >= 2) for (const y of [-15, 11]) box(ctx, -22, y, 18, 4, "#8a7a68", "#16110d", 1);
    box(ctx, 8, -4, 18, 8, "#2a2420", "#0e0b09");
    dot(ctx, 26, 0, 4, "#7fc4d8", "#16110d", 1);
    if (a >= 2) dot(ctx, -6, -10, 6, "#4f8fa8", "#16110d");
    circle(ctx, 11, "#4f8fa8", "#16110d", 1.5);
    if (a >= 1) {
      ctx.strokeStyle = "#c9e3e6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of [-5, 0, 5]) {
        ctx.moveTo(d, -9);
        ctx.lineTo(d, 9);
        ctx.moveTo(-9, d);
        ctx.lineTo(9, d);
      }
      ctx.stroke();
    }
    if (a >= 3) {
      ctx.strokeStyle = "#c8642a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (b >= 3) box(ctx, -4, 10, 8, 10, "#5a4c3f", "#16110d", 1);
  },
  // A: Spike mat → Razor wire → Kill zone. B: Booby trap → Extra charge → Claymore.
  barricade: (ctx, a, b) => {
    box(ctx, 0, -4, 26, 8, "#2a2420", "#0e0b09", 1.5);
    const w = b >= 2 ? 26 : 20;
    box(ctx, 24, -w / 2, 8, w, "#c9a46a", "#16110d", 1.5);
    for (let y = -w / 2 + 2; y < w / 2 - 2; y += 6) box(ctx, 24, y, 8, 3, "#2a2420");
    if (a >= 1) for (let y = -w / 2 + 3; y < w / 2; y += 6) polygon(ctx, [32, y - 2, 37, y, 32, y + 2], "#d9cfbd", "#16110d", 1);
    if (a >= 2) box(ctx, 22, -w / 2 - 2, 2, w + 4, "#8a7a68");
    box(ctx, -12, -12, 24, 24, "#6a5a48", "#16110d", 2);
    if (a >= 3) dot(ctx, 0, 0, 5, "#c8642a", "#16110d", 1);
    if (b >= 1) dot(ctx, -8, 8, 3.5, "#3a3530", "#e0643a", 1.5);
    if (b >= 3) dot(ctx, -8, -8, 3.5, "#3a3530", "#e0643a", 1.5);
  },
  // A: Big dish → Long echo → Sky sweep. B: Fast cycle → Wide ping → Jammer.
  radar: (ctx, a, b) => {
    const r = a >= 1 ? 20 : 16;
    ctx.fillStyle = "#8a7a68";
    ctx.strokeStyle = "#16110d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-6, 0, r, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    box(ctx, -6, -2, 20, 4, "#2a2420", "#0e0b09", 1);
    dot(ctx, 16, 0, 3.5, a >= 2 ? "#7fc4d8" : "#d9cfbd", "#16110d", 1);
    if (a >= 3) dot(ctx, -10, -r + 2, 3, "#e0643a", "#16110d", 1);
    if (b >= 1) box(ctx, -16, -6, 6, 12, "#3a3530", "#0e0b09", 1);
    if (b >= 2) for (const y of [-r + 4, r - 7]) box(ctx, -4, y, 10, 3, "#c9a46a");
    if (b >= 3) dot(ctx, -13, 0, 4, "#c8642a", "#16110d", 1);
  },
  // A: Rangefinder → Relay → Overwatch. B: Laser mark → Steady hands → Fire plan.
  spotter: (ctx, a, b) => {
    for (const y of [-6, 6]) box(ctx, 0, y - 3.5, a >= 1 ? 24 : 18, 7, "#2a2420", "#0e0b09", 1.5);
    for (const y of [-6, 6]) dot(ctx, a >= 1 ? 24 : 18, y, 3.5, "#7fc4d8", "#16110d", 1);
    box(ctx, -9, -11, 12, 22, "#6a5a48", "#16110d", 2);
    if (a >= 2) box(ctx, -14, -2, 6, 4, "#8a7a68", "#16110d", 1);
    if (a >= 3) dot(ctx, -3, 0, 4, "#c9e3e6", "#16110d", 1);
    if (b >= 1) box(ctx, 4, -1, 26, 2, "#e0643a");
    if (b >= 2) box(ctx, -7, 11, 8, 5, "#3a3530", "#0e0b09", 1);
    if (b >= 3) box(ctx, -7, -16, 8, 5, "#c8642a", "#16110d", 1);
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

const turretSprites = new Map<string, TurretSprite>();
const enemySprites: HTMLCanvasElement[] = [];

/** HP share below which an enemy shows each damage stage (1 = scorched, 2 = wrecked). */
const DAMAGE_STAGES = [0.66, 0.33] as const;
const SPARK_CHANCE = 0.35;

export function damageStage(hp: number): number {
  return hp < DAMAGE_STAGES[1] ? 2 : hp < DAMAGE_STAGES[0] ? 1 : 0;
}

/** Small deterministic noise so every type gets its own fixed scars. */
function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Scorch marks and cracks painted only onto the body (source-atop). */
function drawDamage(ctx: CanvasRenderingContext2D, half: number, stage: number, seed: number): void {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const marks = stage * 3;
  for (let i = 0; i < marks; i++) {
    const x = (noise(seed + i) * 2 - 1) * half * 0.8;
    const y = (noise(seed + i + 50) * 2 - 1) * half * 0.45;
    const r = half * (0.15 + noise(seed + i + 90) * 0.15);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(12,8,5,0.85)");
    g.addColorStop(1, "rgba(12,8,5,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = "rgba(10,6,4,0.9)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < stage * 2; i++) {
    let x = (noise(seed + i + 200) * 2 - 1) * half * 0.6;
    let y = (noise(seed + i + 300) * 2 - 1) * half * 0.35;
    ctx.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      x += (noise(seed + i * 7 + k) - 0.5) * half * 0.5;
      y += (noise(seed + i * 7 + k + 40) - 0.5) * half * 0.4;
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  if (stage >= 2) {
    // A lost armour plate: a dark hole with a bare-metal edge.
    const x = (noise(seed + 400) - 0.5) * half * 0.8;
    const y = (noise(seed + 401) - 0.5) * half * 0.5;
    const w = half * 0.45;
    const h = half * 0.3;
    ctx.fillStyle = "#14100c";
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = "#9a8a76";
    ctx.lineWidth = 1;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  }
  ctx.restore();
}
const CAMO_COLORS = ["rgba(92,98,62,0.75)", "rgba(164,142,98,0.7)", "rgba(48,44,32,0.7)"] as const;
const CAMO_BLOTCHES = 14;

/** Camo blotches painted only onto the body (source-atop). */
function drawCamo(ctx: CanvasRenderingContext2D, half: number, seed: number): void {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < CAMO_BLOTCHES; i++) {
    ctx.fillStyle = CAMO_COLORS[i % CAMO_COLORS.length];
    const x = (noise(seed + i * 3) * 2 - 1) * half;
    const y = (noise(seed + i * 3 + 1) * 2 - 1) * half * 0.6;
    const r = half * (0.12 + noise(seed + i * 3 + 2) * 0.18);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r, noise(seed + i) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

let shadowSprite: HTMLCanvasElement | null = null;

function turretSprite(type: TurretType, tiers: Tiers = [0, 0]): TurretSprite {
  const key = `${type}:${tiers[0]}${tiers[1]}`;
  let s = turretSprites.get(key);
  if (!s) {
    s = { base: makeSprite(TURRET_SPRITE_SIZE, BASE_DRAW[type]), head: makeSprite(HEAD_SPRITE_SIZE, (ctx) => HEAD_DRAW[type](ctx, tiers[0], tiers[1])) };
    turretSprites.set(key, s);
  }
  return s;
}

function enemySprite(index: number, stage = 0, camo = false): HTMLCanvasElement {
  const key = (index * (DAMAGE_STAGES.length + 1) + stage) * 2 + (camo ? 1 : 0);
  let s = enemySprites[key];
  if (!s) {
    const draw = ENEMY_DRAW[index] ?? ENEMY_DRAW[0];
    const half = ENEMY_BODY_HALF_LENGTH[index] ?? ENEMY_BODY_HALF_LENGTH[0];
    s = makeSprite(ENEMY_SPRITE_SIZE, (ctx) => {
      draw(ctx);
      if (camo) drawCamo(ctx, half, index * 31 + 7);
      if (stage > 0) drawDamage(ctx, half, stage, index * 17 + 3);
    });
    enemySprites[key] = s;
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
  for (let i = 0; i < ENEMY_DRAW.length; i++) {
    for (let stage = 0; stage <= DAMAGE_STAGES.length; stage++) {
      enemySprite(i, stage);
      enemySprite(i, stage, true);
    }
  }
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
  const sprite = turretSprite(view.type, view.tiers);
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

export function drawEnemy(ctx: CanvasRenderingContext2D, typeIndex: number, x: number, y: number, heading: number, radius: number, hp = 1, camo = false): void {
  const sh = radius * 3.2;
  ctx.drawImage(getShadow(), x - sh / 2 + 2, y - sh / 2 + 3, sh, sh);
  const a = (heading * Math.PI) / 180;
  const c = Math.cos(a) * dpr;
  const s = Math.sin(a) * dpr;
  ctx.setTransform(c, s, -s, c, x * dpr, y * dpr);
  const size = ENEMY_SPRITE_SIZE * ((radius * ENEMY_HALF_LENGTH_PER_RADIUS) / (ENEMY_BODY_HALF_LENGTH[typeIndex] ?? ENEMY_BODY_HALF_LENGTH[0]));
  const stage = damageStage(hp);
  ctx.drawImage(enemySprite(typeIndex, stage, camo), -size / 2, -size / 2, size, size);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (stage === 2 && Math.random() < SPARK_CHANCE) {
    ctx.fillStyle = Math.random() < 0.5 ? "#ffe2a8" : "#ffb547";
    const r = radius * 0.7;
    ctx.fillRect(x + (Math.random() - 0.5) * r * 2, y + (Math.random() - 0.5) * r * 2, 2, 2);
  }
}

export function drawTurretIcon(ctx: CanvasRenderingContext2D, type: TurretType, cx: number, cy: number): void {
  const sprite = turretSprite(type);
  const b = TURRET_SPRITE_SIZE * ICON_SCALE;
  const h = HEAD_SPRITE_SIZE * ICON_SCALE;
  ctx.drawImage(sprite.base, cx - b / 2, cy - b / 2, b, b);
  ctx.drawImage(sprite.head, cx - h / 2, cy - h / 2, h, h);
}
