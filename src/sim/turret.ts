import type { Action } from "../brain/brain";
import { DEFAULT_WIDTH, ownedTiers, type AbilityDef, type Tiers, type TurretDef } from "../data/towers";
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
  pellets: number;
  cluster: number;
  ability: AbilityDef | null;
  abilityCooldown: number;
  seesCamo: boolean;
  salvo: number;
  fuel: number;
  /** Missile turn rate (deg/s) and speed multiplier both scale with this. */
  agility: number;
}

const BASE_PELLETS = 5;
/** Seconds a missile flies before it falls out of the sky. */
export const MISSILE_FUEL = 3.5;

export function computeStats(def: TurretDef, tiers: Tiers): TurretStats {
  const s: TurretStats = {
    damage: def.damage,
    rangeMul: 1,
    cooldown: def.cooldown,
    splashRadius: def.splashRadius,
    turnSpeed: def.turnSpeed,
    slowDuration: def.slowDuration,
    slowFactor: def.slowFactor,
    pellets: BASE_PELLETS,
    cluster: 0,
    ability: null,
    abilityCooldown: 0,
    seesCamo: false,
    salvo: 1,
    fuel: MISSILE_FUEL,
    agility: 1,
  };
  let abilityCooldownMul = 1;
  for (const up of ownedTiers(def, tiers)) {
    if (up.ability) s.ability = up.ability;
    const m = up.mods;
    if (m.damageAdd !== undefined) s.damage += m.damageAdd;
    if (m.rangeMul !== undefined) s.rangeMul *= m.rangeMul;
    if (m.cooldownMul !== undefined) s.cooldown *= m.cooldownMul;
    if (m.splashMul !== undefined) s.splashRadius *= m.splashMul;
    if (m.turnMul !== undefined) s.turnSpeed *= m.turnMul;
    if (m.slowDurationMul !== undefined) s.slowDuration *= m.slowDurationMul;
    if (m.slowFactor !== undefined) s.slowFactor = m.slowFactor;
    if (m.pelletsAdd !== undefined) s.pellets += m.pelletsAdd;
    if (m.clusterAdd !== undefined) s.cluster += m.clusterAdd;
    if (m.abilityCooldownMul !== undefined) abilityCooldownMul *= m.abilityCooldownMul;
    if (m.camoSight) s.seesCamo = true;
    if (m.salvoAdd !== undefined) s.salvo += m.salvoAdd;
    if (m.fuelMul !== undefined) s.fuel *= m.fuelMul;
    if (m.agilityMul !== undefined) s.agility *= m.agilityMul;
  }
  if (s.ability) s.abilityCooldown = s.ability.cooldown * abilityCooldownMul;
  return s;
}

export type TurretAction = Exclude<Action, { kind: "default" }> | { kind: "none" };

export class Turret {
  angle = 0;
  width = DEFAULT_WIDTH;
  heat = 0;
  tiers: [number, number] = [0, 0];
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
  abilityLeft = 0;
  /** Damage dealt this wave, for the panel's DPS. */
  damageDealt = 0;

  constructor(readonly id: number, readonly def: TurretDef, public x: number, public y: number) {
    this.totalSpent = def.cost;
    this.stats = computeStats(def, this.tiers);
  }

  /** Sum of tiers on both paths (turret.level in Python). */
  get level(): number {
    return this.tiers[0] + this.tiers[1];
  }

  setTiers(tiers: Tiers): void {
    this.tiers = [tiers[0], tiers[1]];
    this.stats = computeStats(this.def, this.tiers);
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
    this.abilityLeft = 0;
    this.prevVisible.clear();
    this.visible.length = 0;
  }
}
