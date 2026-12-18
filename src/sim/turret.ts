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
  /** Purifier: water per income tick (0 for other turrets). */
  income: number;
  incomeInterval: number;
  /** Purifier: extra share of reward for kills in range, and for marked kills. */
  killBonus: number;
  markBonus: number;
  /** Purifier aura: enemy speed multiplier (1 = none) and turret cooling multiplier (1 = none). */
  auraSlow: number;
  coolAura: number;
  /** Purifier: extra share of damage enemies in range take from every turret. */
  mistAmp: number;
  /** Heat per shot multiplier. */
  heatMul: number;
  /** Barricade: hit points, how many on the road at once, spike damage per second, kill zone, blast when it breaks. */
  barricadeHp: number;
  barricades: number;
  spikeDps: number;
  killZone: boolean;
  mineDamage: number;
  mineRadius: number;
  /** Radar ping: seconds, area radius, speed multiplier on pinged enemies, camo reveal on the whole map. */
  pingTime: number;
  pingRadius: number;
  pingSlow: number;
  revealAll: boolean;
  /** Spotter link: range share for linked turrets, damage share against its target, designation time, cone ignored, fire rate. */
  allyRange: number;
  designateAmp: number;
  designateTime: number;
  overwatch: boolean;
  allyFire: number;
}

const BASE_PELLETS = 5;
/** Seconds a missile flies before it falls out of the sky. */
export const MISSILE_FUEL = 3.5;
export const PURIFIER_INCOME = 10;
export const PURIFIER_INTERVAL = 5;
export const PURIFIER_KILL_BONUS = 0.25;
export const PURIFIER_MARK_BONUS = 0.5;
/** Seconds a purifier's mark stays on an enemy. */
export const MARK_TIME = 4;
const BARRICADE_HP = 13;
const BARRICADES = 2;
const PING_TIME = 3;
const ALLY_RANGE = 0.2;
const DESIGNATE_AMP = 0.35;
/** Extra damage share a radar-pinged enemy takes from every turret. */
export const PING_AMP = 0.25;
const DESIGNATE_TIME = 3;
const ALLY_FIRE = 1.15;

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
    income: def.type === "purifier" ? PURIFIER_INCOME : 0,
    incomeInterval: PURIFIER_INTERVAL,
    killBonus: def.type === "purifier" ? PURIFIER_KILL_BONUS : 0,
    markBonus: def.type === "purifier" ? PURIFIER_MARK_BONUS : 0,
    auraSlow: 1,
    coolAura: 1,
    mistAmp: 0,
    heatMul: 1,
    barricadeHp: BARRICADE_HP,
    barricades: BARRICADES,
    spikeDps: 0,
    killZone: false,
    mineDamage: 0,
    mineRadius: 0,
    pingTime: PING_TIME,
    pingRadius: 0,
    pingSlow: 1,
    revealAll: false,
    allyRange: def.type === "spotter" ? ALLY_RANGE : 0,
    designateAmp: def.type === "spotter" ? DESIGNATE_AMP : 0,
    designateTime: DESIGNATE_TIME,
    overwatch: false,
    allyFire: def.type === "spotter" ? ALLY_FIRE : 1,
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
    if (m.incomeAdd !== undefined) s.income += m.incomeAdd;
    if (m.incomeIntervalMul !== undefined) s.incomeInterval *= m.incomeIntervalMul;
    if (m.bonusAdd !== undefined) {
      s.killBonus += m.bonusAdd;
      s.markBonus += m.bonusAdd;
    }
    if (m.auraSlow !== undefined) s.auraSlow *= m.auraSlow;
    if (m.coolAura !== undefined) s.coolAura *= m.coolAura;
    if (m.mistAmpAdd !== undefined) s.mistAmp += m.mistAmpAdd;
    if (m.heatMul !== undefined) s.heatMul *= m.heatMul;
    if (m.barricadeHpMul !== undefined) s.barricadeHp *= m.barricadeHpMul;
    if (m.barricadesAdd !== undefined) s.barricades += m.barricadesAdd;
    if (m.spikeDpsAdd !== undefined) s.spikeDps += m.spikeDpsAdd;
    if (m.killZone) s.killZone = true;
    if (m.mineDamageAdd !== undefined) s.mineDamage += m.mineDamageAdd;
    if (m.mineRadiusAdd !== undefined) s.mineRadius += m.mineRadiusAdd;
    if (m.pingTimeMul !== undefined) s.pingTime *= m.pingTimeMul;
    if (m.pingRadiusAdd !== undefined) s.pingRadius += m.pingRadiusAdd;
    if (m.pingSlow !== undefined) s.pingSlow *= m.pingSlow;
    if (m.revealAll) s.revealAll = true;
    if (m.allyRangeAdd !== undefined) s.allyRange += m.allyRangeAdd;
    if (m.designateAmpAdd !== undefined) s.designateAmp += m.designateAmpAdd;
    if (m.designateTimeMul !== undefined) s.designateTime *= m.designateTimeMul;
    if (m.overwatch) s.overwatch = true;
    if (m.allyFireMul !== undefined) s.allyFire *= m.allyFireMul;
  }
  if (s.ability) s.abilityCooldown = s.ability.cooldown * abilityCooldownMul;
  return s;
}

export type TurretAction = Exclude<Action, { kind: "default" }> | { kind: "none" };

export class Turret {
  angle = 0;
  /** Default scan direction: scan() without angle= uses it. Set on placement, changed with AIM. */
  home = 0;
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
  /** Purifier: seconds until the next income tick. */
  incomeLeft = 0;
  /** Buffs from support turrets, set by the world every step. */
  coolBoost = 1;
  rangeBoost = 1;
  fireBoost = 1;
  fullVision = false;
  /** Extra damage share against enemies a linked spotter designated. */
  designateBoost = 0;

  constructor(readonly id: number, readonly def: TurretDef, public x: number, public y: number) {
    this.totalSpent = def.cost;
    this.stats = computeStats(def, this.tiers);
    this.incomeLeft = this.stats.incomeInterval;
  }

  /** Sum of tiers on both paths (turret.level in Python). */
  get level(): number {
    return this.tiers[0] + this.tiers[1];
  }

  setTiers(tiers: Tiers): void {
    this.tiers = [tiers[0], tiers[1]];
    this.stats = computeStats(this.def, this.tiers);
  }

  /** Purifier auras and kill bonus reach this far all around, whatever the vision cone. */
  get auraRange(): number {
    return this.def.baseRange * this.stats.rangeMul;
  }

  get range(): number {
    return rangeForWidth(this.def.baseRange, this.stats.rangeMul, this.width) * this.rangeBoost;
  }

  canSee(e: Enemy, radar: boolean): boolean {
    return this.canSeeWithin(e, radar, this.range);
  }

  canSeeWithin(e: Enemy, radar: boolean, range: number): boolean {
    if (e.has("camo") && !radar && !e.revealed && e.pingLeft <= 0) return false;
    const reach = range + e.def.radius;
    if (distSq(e.x, e.y, this.x, this.y) > reach * reach) return false;
    if (this.width >= 360 || this.fullVision || e.pingLeft > 0) return true;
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
    this.incomeLeft = this.stats.incomeInterval;
    this.prevVisible.clear();
    this.visible.length = 0;
  }
}
