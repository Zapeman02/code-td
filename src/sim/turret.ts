import type { Action } from "../brain/brain";
import type { TurretDef } from "../data/towers";
import { DEFAULT_WIDTH } from "../data/towers";
import { DEFAULT_CODE } from "../shared/codes";
import type { Enemy } from "./enemy";
import { angleDiff, angleTo, distSq, rangeForWidth } from "./geometry";

export interface TurretStats {
  damage: number;
  rangeMul: number;
  cooldown: number;
  splashRadius: number;
  turnSpeed: number;
  slowDuration: number;
  slowFactor: number;
}

export function computeStats(def: TurretDef, level: number): TurretStats {
  const s: TurretStats = {
    damage: def.damage,
    rangeMul: 1,
    cooldown: def.cooldown,
    splashRadius: def.splashRadius,
    turnSpeed: def.turnSpeed,
    slowDuration: def.slowDuration,
    slowFactor: def.slowFactor,
  };
  for (const up of def.upgrades.slice(0, level)) {
    const m = up.mods;
    if (m.damageAdd !== undefined) s.damage += m.damageAdd;
    if (m.rangeMul !== undefined) s.rangeMul *= m.rangeMul;
    if (m.cooldownMul !== undefined) s.cooldown *= m.cooldownMul;
    if (m.splashMul !== undefined) s.splashRadius *= m.splashMul;
    if (m.turnMul !== undefined) s.turnSpeed *= m.turnMul;
    if (m.slowDurationMul !== undefined) s.slowDuration *= m.slowDurationMul;
    if (m.slowFactor !== undefined) s.slowFactor = m.slowFactor;
  }
  return s;
}

export type TurretAction = Action | { kind: "none" };

export class Turret {
  angle = 0;
  width = DEFAULT_WIDTH;
  heat = 0;
  level = 0;
  cpuLevel = 0;
  coolLevel = 0;
  totalSpent: number;
  code = DEFAULT_CODE;
  /** Deployed during a wave; installed when the wave ends. */
  queuedCode: string | null = null;
  stats: TurretStats;
  action: TurretAction = { kind: "none" };
  needsDecision = true;
  sinceDecision = Infinity;
  cooldownLeft = 0;
  waitLeft = 0;
  stallLeft = 0;
  overheatLeft = 0;
  firedThisAction = false;
  sweepPos = 0;
  sweepDir = 1;
  prevVisible = new Set<number>();
  visible: Enemy[] = [];
  lastDecision = "";
  lastOps = 0;

  constructor(readonly id: number, readonly def: TurretDef, readonly x: number, readonly y: number) {
    this.totalSpent = def.cost;
    this.stats = computeStats(def, 0);
  }

  get range(): number {
    return rangeForWidth(this.def.baseRange, this.stats.rangeMul, this.width);
  }

  canSee(e: Enemy, radar: boolean): boolean {
    return this.canSeeWithin(e, radar, this.range);
  }

  canSeeWithin(e: Enemy, radar: boolean, range: number): boolean {
    if (e.has("camo") && !radar) return false;
    const reach = range + e.def.radius;
    if (distSq(e.x, e.y, this.x, this.y) > reach * reach) return false;
    if (this.width >= 360) return true;
    return Math.abs(angleDiff(this.angle, angleTo(this.x, this.y, e.x, e.y))) <= this.width / 2;
  }

  clearStall(): void {
    this.action = { kind: "none" };
    this.needsDecision = true;
    this.stallLeft = 0;
  }

  resetForBuild(): void {
    this.action = { kind: "none" };
    this.needsDecision = true;
    this.sinceDecision = Infinity;
    this.heat = 0;
    this.cooldownLeft = 0;
    this.waitLeft = 0;
    this.stallLeft = 0;
    this.overheatLeft = 0;
    this.firedThisAction = false;
    this.prevVisible.clear();
    this.visible.length = 0;
  }
}
