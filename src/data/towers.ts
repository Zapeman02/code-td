import type { Ammo, TurretType } from "../shared/codes";

export type ProjectileKind = "bullet" | "shell" | "hitscan" | "frost";

export interface UpgradeMods {
  damageAdd?: number;
  rangeMul?: number;
  cooldownMul?: number;
  splashMul?: number;
  turnMul?: number;
  slowDurationMul?: number;
  /** Overrides the speed multiplier applied by slows (0.5 = half speed). */
  slowFactor?: number;
}

export interface UpgradeLevel {
  name: string;
  cost: number;
  mods: UpgradeMods;
}

export interface TurretDef {
  type: TurretType;
  name: string;
  description: string;
  cost: number;
  damage: number;
  /** Seconds between shots at rate 1.0. */
  cooldown: number;
  /** Range in px at vision width DEFAULT_WIDTH. */
  baseRange: number;
  /** Degrees per second. */
  turnSpeed: number;
  heatPerShot: number;
  projectile: ProjectileKind;
  /** px/s, 0 for hitscan. */
  projectileSpeed: number;
  /** 0 = single target. */
  splashRadius: number;
  /** Speed multiplier applied on hit (1 = no slow). */
  slowFactor: number;
  slowDuration: number;
  ammo: readonly Ammo[];
  upgrades: readonly [UpgradeLevel, UpgradeLevel, UpgradeLevel];
}

export const MAX_HEAT = 100;
export const OVERHEAT_TIME = 3;
/** Cooling is multiplied by this while the turret runs wait(). */
export const WAIT_COOL_MUL = 2;
export const TURRET_RADIUS = 22;
export const AIM_TOLERANCE_DEG = 5;
export const DEFAULT_WIDTH = 120;
export const MIN_WIDTH = 20;
export const MAX_WIDTH = 360;
export const MAX_RANGE_MUL = 2.5;
export const MIN_RATE = 0.25;
export const MAX_RATE = 3;
/** Scan "spin"/"sweep" rotate at this share of the turret's turn speed. */
export const SCAN_SPEED_MUL = 0.5;
/** Minimum seconds between two Python calls for the same turret. */
export const MIN_DECISION_INTERVAL = 0.1;
export const ERROR_STALL = 1;
export const CPU_STALL = 0.5;

/** Heat removed per second. */
export const COOLING_LEVELS: readonly { rate: number; cost: number }[] = [
  { rate: 10, cost: 0 },
  { rate: 15, cost: 120 },
  { rate: 22, cost: 300 },
  { rate: 30, cost: 600 },
];

export const CPU_LEVELS: readonly { budget: number; cost: number }[] = [
  { budget: 150, cost: 0 },
  { budget: 400, cost: 120 },
  { budget: 1000, cost: 300 },
  { budget: 2500, cost: 600 },
];

export const TURRETS: Record<TurretType, TurretDef> = {
  gunner: {
    type: "gunner",
    name: "Gunner",
    description: "Fast twin guns. Cheap, reliable, weak against armor.",
    cost: 200,
    damage: 1,
    cooldown: 0.4,
    baseRange: 120,
    turnSpeed: 360,
    heatPerShot: 6,
    projectile: "bullet",
    projectileSpeed: 600,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal", "pierce"],
    upgrades: [
      { name: "Heavy rounds", cost: 120, mods: { damageAdd: 1 } },
      { name: "Long barrels", cost: 240, mods: { rangeMul: 1.2 } },
      { name: "Belt feed", cost: 500, mods: { cooldownMul: 0.6 } },
    ],
  },
  cannon: {
    type: "cannon",
    name: "Cannon",
    description: "Lobs shells at a point. Splash damage, can miss fast targets.",
    cost: 400,
    damage: 2,
    cooldown: 1.2,
    baseRange: 110,
    turnSpeed: 120,
    heatPerShot: 15,
    projectile: "shell",
    projectileSpeed: 350,
    splashRadius: 40,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal", "explosive"],
    upgrades: [
      { name: "Wide charge", cost: 240, mods: { splashMul: 1.3 } },
      { name: "Scrap shrapnel", cost: 480, mods: { damageAdd: 2 } },
      { name: "Auto loader", cost: 1000, mods: { cooldownMul: 0.7 } },
    ],
  },
  sniper: {
    type: "sniper",
    name: "Sniper",
    description: "Instant long-range shots. Slow to turn and reload.",
    cost: 350,
    damage: 6,
    cooldown: 1.8,
    baseRange: 200,
    turnSpeed: 90,
    heatPerShot: 20,
    projectile: "hitscan",
    projectileSpeed: 0,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal", "pierce"],
    upgrades: [
      { name: "Hollow points", cost: 210, mods: { damageAdd: 4 } },
      { name: "Greased mount", cost: 420, mods: { turnMul: 1.6 } },
      { name: "Rail rifle", cost: 875, mods: { damageAdd: 10 } },
    ],
  },
  cryo: {
    type: "cryo",
    name: "Cryo",
    description: "Sprays coolant that slows enemies. Little damage.",
    cost: 300,
    damage: 0.5,
    cooldown: 1,
    baseRange: 90,
    turnSpeed: 180,
    heatPerShot: 8,
    projectile: "frost",
    projectileSpeed: 450,
    splashRadius: 0,
    slowFactor: 0.7,
    slowDuration: 1.5,
    ammo: ["normal", "cryo"],
    upgrades: [
      { name: "Thick coolant", cost: 180, mods: { slowDurationMul: 1.5 } },
      { name: "Pressure pump", cost: 360, mods: { rangeMul: 1.25 } },
      { name: "Liquid nitrogen", cost: 750, mods: { damageAdd: 1, slowFactor: 0.5 } },
    ],
  },
};
