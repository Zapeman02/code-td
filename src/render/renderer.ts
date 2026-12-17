import type { GameClient } from "../game/client";
import type { MapDef } from "../data/maps";
import { DEFAULT_WIDTH, TURRETS, TURRET_RADIUS } from "../data/towers";
import { ENEMY_TYPES, type TurretType } from "../shared/codes";
import { ENEMIES } from "../data/enemies";
import {
  EFFECT_STRIDE,
  ENEMY_FLAG,
  ENEMY_STRIDE,
  PROJECTILE_STRIDE,
  type TurretView,
} from "../worker/protocol";
import { renderBackground } from "./background";
import { barrelLength, drawEnemy, drawTurret, setSpriteScale, warmSprites } from "./sprites";

export interface RenderUi {
  selectedId: number | null;
  placement: { type: TurretType; x: number; y: number; valid: boolean } | null;
  showAllCones: boolean;
}

const TRACER = 0;
const EXPLOSION = 1;
const IMPACT = 2;
const MUZZLE = 3;
const DAMAGE = 4;
const REWARD = 5;
const LIFETIME = [0.08, 0.35, 0.15, 0.06, 0.6, 1.0];
const NUMBER_RISE = 22;
const MAX_EFFECTS = 512;
const DEG = Math.PI / 180;
const DASH_CONE: number[] = [2, 5];
const DASH_SHIELD: number[] = [5, 3];
const NO_DASH: number[] = [];
const CONE_RAMP = 0.28;
const MUZZLE_OFFSET = 34;
const BOSS = ENEMY_TYPES.indexOf("boss");
const BOSS_BAR_W = 420;

const ghostView: TurretView = {
  id: -1, type: "gunner", x: 0, y: 0, angle: 0, width: DEFAULT_WIDTH, range: 0,
  heat: 0, tiers: [0, 0], cpuLevel: 0, cpuBudget: 0, coolLevel: 0, state: "idle",
  lastDecision: "", lastOps: 0, totalSpent: 0, sellValue: 0, queued: false, dps: 0, abilityReady: false,
};

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private background: HTMLCanvasElement;
  private dpr: number;
  private readonly canvas: HTMLCanvasElement;
  private map: MapDef;
  private readonly width: number;
  private readonly height: number;
  private readonly fxData = new Float32Array(MAX_EFFECTS * EFFECT_STRIDE);
  private readonly fxKind = new Uint8Array(MAX_EFFECTS);
  private readonly fxTime = new Float64Array(MAX_EFFECTS);
  private fxHead = 0;
  private fxCount = 0;

  constructor(canvas: HTMLCanvasElement, map: MapDef) {
    this.canvas = canvas;
    this.map = map;
    this.dpr = window.devicePixelRatio || 1;
    this.width = map.width;
    this.height = map.height;
    canvas.width = Math.round(map.width * this.dpr);
    canvas.height = Math.round(map.height * this.dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not supported");
    this.ctx = ctx;
    setSpriteScale(this.dpr);
    warmSprites();
    this.background = renderBackground(map);
  }

  setMap(map: MapDef): void {
    if (map === this.map) return;
    this.map = map;
    this.background = renderBackground(map, this.dpr);
  }

  setPixelScale(scale: number): void {
    if (Math.abs(scale - this.dpr) < 0.01) return;
    this.dpr = scale;
    this.canvas.width = Math.round(this.width * scale);
    this.canvas.height = Math.round(this.height * scale);
    setSpriteScale(scale);
    this.background = renderBackground(this.map, scale);
  }

  addEffects(effects: Float32Array): void {
    const t = performance.now() / 1000;
    for (let i = 0; i + EFFECT_STRIDE <= effects.length; i += EFFECT_STRIDE) {
      const slot = this.fxHead;
      this.fxHead = (this.fxHead + 1) % MAX_EFFECTS;
      if (this.fxCount < MAX_EFFECTS) this.fxCount++;
      this.fxKind[slot] = effects[i];
      this.fxTime[slot] = t;
      const o = slot * EFFECT_STRIDE;
      this.fxData[o] = effects[i];
      this.fxData[o + 1] = effects[i + 1];
      this.fxData[o + 2] = effects[i + 2];
      this.fxData[o + 3] = effects[i + 3];
      this.fxData[o + 4] = effects[i + 4];
    }
  }

  render(client: GameClient, ui: RenderUi, now: number): void {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.background, 0, 0, this.width, this.height);

    const snap = client.snapshot;
    if (snap) {
      const turrets = snap.turrets;
      for (let i = 0; i < turrets.length; i++) {
        const t = turrets[i];
        const selected = t.id === ui.selectedId;
        if (selected) this.drawCone(t.x, t.y, t.angle, t.width, t.range, true);
        else if (ui.showAllCones) this.drawCone(t.x, t.y, t.angle, t.width, t.range, false);
      }
      this.drawScorch(now);
      this.drawEnemies(client.enemies);
      for (let i = 0; i < turrets.length; i++) this.drawTurretFull(turrets[i], now);
      this.drawProjectiles(client.projectiles);
    }
    this.drawEffects(now);
    if (ui.placement) this.drawGhost(ui.placement);
  }

  private drawCone(x: number, y: number, angle: number, width: number, range: number, selected: boolean): void {
    const ctx = this.ctx;
    const a = angle * DEG;
    const half = (width * DEG) / 2;
    ctx.beginPath();
    if (width >= 360) {
      ctx.arc(x, y, range, 0, Math.PI * 2);
    } else {
      ctx.moveTo(x, y);
      ctx.arc(x, y, range, a - half, a + half);
      ctx.closePath();
    }
    if (selected) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, range);
      g.addColorStop(0, `rgba(255,242,208,${CONE_RAMP})`);
      g.addColorStop(1, "rgba(255,242,208,0.04)");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,242,208,0.55)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash(DASH_CONE);
      ctx.stroke();
      ctx.setLineDash(NO_DASH);
    } else {
      ctx.fillStyle = "rgba(255,242,208,0.06)";
      ctx.fill();
    }
  }

  private drawScorch(now: number): void {
    const ctx = this.ctx;
    for (let n = 0; n < this.fxCount; n++) {
      const slot = (this.fxHead - 1 - n + MAX_EFFECTS) % MAX_EFFECTS;
      if (this.fxKind[slot] !== EXPLOSION) continue;
      const p = (now - this.fxTime[slot]) / LIFETIME[EXPLOSION];
      if (p < 0 || p >= 1) continue;
      const o = slot * EFFECT_STRIDE;
      ctx.fillStyle = `rgba(40,24,10,${0.3 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(this.fxData[o + 1], this.fxData[o + 2], this.fxData[o + 3] * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawEnemies(buf: Float32Array): void {
    const ctx = this.ctx;
    let bossHp = -1;
    for (let i = 0; i + ENEMY_STRIDE <= buf.length; i += ENEMY_STRIDE) {
      const type = buf[i];
      const x = buf[i + 1];
      const y = buf[i + 2];
      const heading = buf[i + 3];
      const hp = buf[i + 4];
      const flags = buf[i + 5];
      const radius = buf[i + 6];
      if (type === BOSS && hp > bossHp) bossHp = hp;
      const camo = (flags & ENEMY_FLAG.camo) !== 0;
      if (camo) ctx.globalAlpha = 0.45;
      drawEnemy(ctx, type, x, y, heading, radius, hp);
      if ((flags & ENEMY_FLAG.frozen) !== 0) {
        ctx.fillStyle = "rgba(150,210,255,0.45)";
        ctx.beginPath();
        ctx.arc(x, y, radius + 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if ((flags & ENEMY_FLAG.slowed) !== 0) {
        ctx.strokeStyle = "rgba(201,227,230,0.8)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (camo) ctx.globalAlpha = 1;
      if ((flags & ENEMY_FLAG.shield) !== 0) {
        const h = heading * DEG;
        ctx.strokeStyle = "#c9e3e6";
        ctx.lineWidth = 3;
        ctx.setLineDash(DASH_SHIELD);
        ctx.beginPath();
        ctx.arc(x, y, radius + 8, h - 0.9, h + 0.9);
        ctx.stroke();
        ctx.setLineDash(NO_DASH);
      }
      if (hp < 1) {
        const bx = x - 12;
        const by = y - radius - 9;
        ctx.fillStyle = "#14110e";
        ctx.fillRect(bx - 1, by - 1, 26, 5);
        ctx.fillStyle = hp > 0.5 ? "#e8dcc0" : hp > 0.25 ? "#c8642a" : "#a4441c";
        ctx.fillRect(bx, by, 24 * (hp < 0 ? 0 : hp), 3);
      }
    }
    if (bossHp >= 0) this.drawBossBar(bossHp);
  }

  private drawBossBar(hp: number): void {
    const ctx = this.ctx;
    const x = (this.width - BOSS_BAR_W) / 2;
    const y = 14;
    ctx.fillStyle = "rgba(20,14,10,0.85)";
    ctx.fillRect(x - 8, y - 6, BOSS_BAR_W + 16, 34);
    ctx.fillStyle = "#e8dcc0";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(ENEMIES.boss.name.toUpperCase(), x, y + 5);
    ctx.textAlign = "right";
    ctx.fillText(`${Math.ceil(Math.max(0, hp) * 100)}%`, x + BOSS_BAR_W, y + 5);
    ctx.fillStyle = "#14110e";
    ctx.fillRect(x, y + 10, BOSS_BAR_W, 10);
    ctx.fillStyle = "#a4441c";
    ctx.fillRect(x, y + 10, BOSS_BAR_W * Math.max(0, hp), 10);
  }

  private drawTurretFull(t: TurretView, now: number): void {
    const ctx = this.ctx;
    drawTurret(ctx, t);
    if (t.heat > 70) {
      const tip = barrelLength(t.type, t.tiers);
      const a = t.angle * DEG;
      const alpha = Math.min(1, (t.heat - 70) / 30) * 0.7;
      ctx.fillStyle = `rgba(255,70,30,${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * (tip - 6), t.y + Math.sin(a) * (tip - 6), 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.state === "overheat") {
      for (let i = 0; i < 3; i++) {
        const p = (now * 0.8 + i / 3) % 1;
        ctx.fillStyle = `rgba(230,230,225,${0.45 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(t.x + (i - 1) * 7 + Math.sin(now * 3 + i) * 3, t.y - 12 - p * 26, 4 + p * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (t.state === "stall") {
      ctx.fillStyle = "#ffb547";
      ctx.strokeStyle = "#1a0d06";
      ctx.lineWidth = 3;
      ctx.font = "bold 22px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText("!", t.x, t.y - 28);
      ctx.fillText("!", t.x, t.y - 28);
    }
  }

  private drawProjectiles(buf: Float32Array): void {
    const ctx = this.ctx;
    for (let i = 0; i + PROJECTILE_STRIDE <= buf.length; i += PROJECTILE_STRIDE) {
      const kind = buf[i];
      const x = buf[i + 1];
      const y = buf[i + 2];
      if (kind === 0) {
        const a = buf[i + 3] * DEG;
        ctx.strokeStyle = "#ffe2a8";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else if (kind === 1) {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath();
        ctx.arc(x + 2, y + 5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1c1814";
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 3) {
        this.drawMissile(x, y, buf[i + 3] * DEG);
      } else {
        ctx.fillStyle = "#cfe6ee";
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawMissile(x: number, y: number, a: number): void {
    const ctx = this.ctx;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const flame = 5 + Math.random() * 4;
    ctx.fillStyle = "rgba(200,190,170,0.25)";
    ctx.beginPath();
    ctx.arc(x - c * 14, y - s * 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffb547";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - c * 6, y - s * 6);
    ctx.lineTo(x - c * (6 + flame), y - s * (6 + flame));
    ctx.stroke();
    ctx.strokeStyle = "#d9cfbd";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - c * 6, y - s * 6);
    ctx.lineTo(x + c * 6, y + s * 6);
    ctx.stroke();
    ctx.fillStyle = "#a4441c";
    ctx.beginPath();
    ctx.arc(x + c * 6, y + s * 6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawEffects(now: number): void {
    const ctx = this.ctx;
    for (let n = 0; n < this.fxCount; n++) {
      const slot = (this.fxHead - 1 - n + MAX_EFFECTS) % MAX_EFFECTS;
      const kind = this.fxKind[slot];
      const p = (now - this.fxTime[slot]) / LIFETIME[kind];
      if (p < 0 || p >= 1) continue;
      const o = slot * EFFECT_STRIDE;
      const x1 = this.fxData[o + 1];
      const y1 = this.fxData[o + 2];
      const x2 = this.fxData[o + 3];
      const y2 = this.fxData[o + 4];
      const fade = 1 - p;
      if (kind === TRACER) {
        ctx.strokeStyle = `rgba(255,226,168,${0.9 * fade})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      } else if (kind === MUZZLE) {
        const a = Math.atan2(y2 - y1, x2 - x1);
        const dist = MUZZLE_OFFSET;
        ctx.fillStyle = `rgba(255,242,208,${fade})`;
        ctx.beginPath();
        ctx.arc(x1 + Math.cos(a) * dist, y1 + Math.sin(a) * dist, 7 * fade + 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === IMPACT) {
        ctx.strokeStyle = `rgba(255,207,127,${fade})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const base = slot * 1.7;
        const len = 4 + p * 10;
        for (let k = 0; k < 3; k++) {
          const a = base + (k * Math.PI * 2) / 3;
          ctx.moveTo(x1 + Math.cos(a) * 3, y1 + Math.sin(a) * 3);
          ctx.lineTo(x1 + Math.cos(a) * len, y1 + Math.sin(a) * len);
        }
        ctx.stroke();
      } else if (kind === DAMAGE || kind === REWARD) {
        const reward = kind === REWARD;
        const text = reward ? `+${Math.round(x2)}` : x2 >= 1 ? String(Math.round(x2)) : x2.toFixed(1);
        const y = y1 - p * NUMBER_RISE - (reward ? 0 : 4);
        ctx.globalAlpha = fade;
        ctx.font = reward ? "bold 14px sans-serif" : "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#1a0d06";
        ctx.fillStyle = reward ? "#7fc4d8" : "#ffe2a8";
        ctx.strokeText(text, x1 + (reward ? 0 : (slot % 5) - 2), y);
        ctx.fillText(text, x1 + (reward ? 0 : (slot % 5) - 2), y);
        ctx.globalAlpha = 1;
      } else if (kind === EXPLOSION) {
        const r = Math.max(6, x2) * (0.3 + 0.7 * Math.sqrt(p));
        ctx.fillStyle = `rgba(226,201,149,${0.45 * fade})`;
        ctx.beginPath();
        ctx.arc(x1, y1, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255,207,127,${0.9 * fade})`;
        ctx.lineWidth = 3 * fade + 1;
        ctx.beginPath();
        ctx.arc(x1, y1, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  private drawGhost(p: NonNullable<RenderUi["placement"]>): void {
    const ctx = this.ctx;
    const def = TURRETS[p.type];
    this.drawCone(p.x, p.y, 0, DEFAULT_WIDTH, def.baseRange, false);
    ctx.strokeStyle = p.valid ? "rgba(255,242,208,0.5)" : "rgba(220,60,40,0.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, def.baseRange, 0, Math.PI * 2);
    ctx.stroke();
    ghostView.type = p.type;
    ghostView.x = p.x;
    ghostView.y = p.y;
    ctx.globalAlpha = 0.6;
    drawTurret(ctx, ghostView);
    if (!p.valid) {
      ctx.fillStyle = "rgba(210,50,30,0.4)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, TURRET_RADIUS + 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
