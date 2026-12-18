import type { AbilityId, Ammo, TurretType, UnlockKey } from "../shared/codes";

export type ProjectileKind = "bullet" | "shell" | "hitscan" | "frost" | "missile" | "mark" | "barricade" | "ping" | "designate";

export interface UpgradeMods {
  damageAdd?: number;
  rangeMul?: number;
  cooldownMul?: number;
  splashMul?: number;
  turnMul?: number;
  slowDurationMul?: number;
  /** Overrides the speed multiplier applied by slows (0.5 = half speed). */
  slowFactor?: number;
  pelletsAdd?: number;
  /** Bomblets each shell drops on impact. */
  clusterAdd?: number;
  abilityCooldownMul?: number;
  /** Sees camo enemies. */
  camoSight?: boolean;
  /** Missiles launched per shot. */
  salvoAdd?: number;
  /** Missile flight time. */
  fuelMul?: number;
  /** Missile turn rate and speed. */
  agilityMul?: number;
  /** Purifier: water added per income tick. */
  incomeAdd?: number;
  /** Purifier: seconds between income ticks. */
  incomeIntervalMul?: number;
  /** Purifier: added to the kill bonus and the marked-kill bonus (0.25 = +25% water). */
  bonusAdd?: number;
  /** Purifier: speed multiplier on enemies in range. */
  auraSlow?: number;
  /** Purifier: cooling multiplier for turrets in range. */
  coolAura?: number;
  /** Purifier: extra share of damage enemies in range take from every turret (0.2 = +20%). */
  mistAmpAdd?: number;
  /** Heat per shot multiplier. */
  heatMul?: number;
  /** Barricade: hit points, barricades on the road at once, spike damage per second on blocked enemies. */
  barricadeHpMul?: number;
  barricadesAdd?: number;
  spikeDpsAdd?: number;
  /** Barricade: blocked enemies take extra damage from every turret. */
  killZone?: boolean;
  /** Barricade: blast when it breaks. */
  mineDamageAdd?: number;
  mineRadiusAdd?: number;
  /** Radar: ping duration, ping area around the target, slow on pinged enemies, camo reveal on the whole map. */
  pingTimeMul?: number;
  pingRadiusAdd?: number;
  pingSlow?: number;
  revealAll?: boolean;
  /** Spotter: range share added to linked turrets, damage share added against its target, designation time, cone ignored, fire rate of linked turrets. */
  allyRangeAdd?: number;
  designateAmpAdd?: number;
  designateTimeMul?: number;
  overwatch?: boolean;
  allyFireMul?: number;
}

export interface AbilityDef {
  id: AbilityId;
  /** Seconds between uses. */
  cooldown: number;
  /** How the hook works, one comment line each in the stub. */
  guide: readonly string[];
  /** Python body of the default behaviour (what runs when the hook is missing or empty). */
  defaultCode: string;
  /** Hook sees every enemy on the map, not only the vision cone. */
  global: boolean;
}

export interface UpgradeTier {
  name: string;
  /** Water to buy it on a turret in a level. */
  cost: number;
  /** Stars to unlock it in the workshop. */
  stars: number;
  description: string;
  mods: UpgradeMods;
  ability?: AbilityDef;
}

export interface UpgradePath {
  name: string;
  tiers: readonly [UpgradeTier, UpgradeTier, UpgradeTier];
}

export type Tiers = readonly [number, number];

export const MAX_TIER = 3;
/** Both paths may reach this tier; past it a turret specializes in one path. */
export const CROSSPATH_CAP = 1;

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
  paths: readonly [UpgradePath, UpgradePath];
  /** Can't be built until this unlock is earned. */
  unlock?: UnlockKey;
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

const tier = (name: string, cost: number, stars: number, description: string, mods: UpgradeMods, ability?: AbilityDef): UpgradeTier => ({
  name,
  cost,
  stars,
  description,
  mods,
  ability,
});

const SHOTGUN: AbilityDef = {
  id: "shotgun",
  cooldown: 3,
  guide: [
    "Runs instead of action() when the shotgun is loaded (every 3 s).",
    "enemies: what the turret sees, enemies[0] is furthest along the road.",
    "Return fire(e) to blast e and the enemies around it, or None to wait.",
  ],
  defaultCode: "return fire(enemies[0])",
  global: false,
};

const MORTAR: AbilityDef = {
  id: "mortar",
  cooldown: 2.5,
  guide: [
    "Runs instead of action() when the mortar is loaded (every 4 s).",
    "enemies: every enemy on the map, enemies[0] is furthest along the road.",
    "Return fire_at(x, y) to drop a shell anywhere, or None to wait.",
  ],
  defaultCode: "e = enemies[0]\nreturn fire_at(e.x, e.y)",
  global: true,
};

export const TURRETS: Record<TurretType, TurretDef> = {
  gunner: {
    type: "gunner",
    name: "Gunner",
    description: "Fast machine gun. Cheap, reliable, weak against armor.",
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
    paths: [
      {
        name: "Multi-barrel",
        tiers: [
          tier("Twin feed", 150, 1, "Fires 50% faster; two barrels share the heat, so it runs no hotter.", { cooldownMul: 2 / 3, heatMul: 2 / 3 }),
          tier("Shotgun", 350, 2, "Every 3 s: a blast of 5 pellets. Hook: on_shotgun.", {}, SHOTGUN),
          tier("Triple barrel", 800, 3, "A third barrel: fires 25% faster with no extra heat, shotgun gets 10 pellets and reloads in 1.5 s.", { cooldownMul: 0.8, heatMul: 0.8, pelletsAdd: 5, abilityCooldownMul: 0.5 }),
        ],
      },
      {
        name: "Heavy rounds",
        tiers: [
          tier("Heavy rounds", 120, 1, "+1 damage.", { damageAdd: 1 }),
          tier("Long barrels", 240, 2, "+20% range. A scope on the barrel sees camo enemies.", { rangeMul: 1.2, camoSight: true }),
          tier("AP rounds", 700, 3, "+2 damage.", { damageAdd: 2 }),
        ],
      },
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
    paths: [
      {
        name: "Mortar",
        tiers: [
          tier("Wide charge", 250, 1, "+50% splash radius.", { splashMul: 1.5 }),
          tier("Mortar", 500, 2, "Every 4 s: a shell anywhere on the map. Hook: on_mortar.", {}, MORTAR),
          tier("Heavy mortar", 1000, 3, "+2 damage, mortar reloads in 1.5 s.", { damageAdd: 2, abilityCooldownMul: 0.6 }),
        ],
      },
      {
        name: "Cluster",
        tiers: [
          tier("Scrap shrapnel", 300, 1, "+2 damage.", { damageAdd: 2 }),
          tier("Cluster bombs", 600, 2, "Shells drop 3 bomblets on impact.", { clusterAdd: 3 }),
          tier("Auto loader", 1000, 3, "Fires 30% faster, 5 bomblets.", { cooldownMul: 0.7, clusterAdd: 2 }),
        ],
      },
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
    paths: [
      {
        name: "Precision",
        tiers: [
          tier("Hollow points", 210, 1, "+4 damage.", { damageAdd: 4 }),
          tier("Greased mount", 420, 2, "Turns 60% faster, +2 damage.", { turnMul: 1.6, damageAdd: 2 }),
          tier("Rail rifle", 875, 3, "+10 damage.", { damageAdd: 10 }),
        ],
      },
      {
        name: "Marksman",
        tiers: [
          tier("Thermal scope", 250, 1, "+20% range. Sees camo enemies.", { rangeMul: 1.2, camoSight: true }),
          tier("Bolt action", 450, 2, "Reloads 25% faster.", { cooldownMul: 0.75 }),
          tier("Semi-auto", 900, 3, "Reloads twice as fast.", { cooldownMul: 0.5 }),
        ],
      },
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
    paths: [
      {
        name: "Deep freeze",
        tiers: [
          tier("Thick coolant", 180, 1, "Slows last 50% longer.", { slowDurationMul: 1.5 }),
          tier("Flash freeze", 360, 2, "Slows last twice as long.", { slowDurationMul: 2 }),
          tier("Liquid nitrogen", 750, 3, "+1 damage, slows to half speed.", { damageAdd: 1, slowFactor: 0.5 }),
        ],
      },
      {
        name: "Rapid spray",
        tiers: [
          tier("Wide nozzle", 200, 1, "+15% range.", { rangeMul: 1.15 }),
          tier("Fast pump", 400, 2, "Sprays 30% faster.", { cooldownMul: 0.7 }),
          tier("High pressure", 800, 3, "+25% range, +1 damage.", { rangeMul: 1.25, damageAdd: 1 }),
        ],
      },
    ],
  },
  missile: {
    type: "missile",
    name: "Missile pod",
    description: "Launches homing missiles. Steer them in flight with guide(missile, enemies).",
    cost: 500,
    damage: 5,
    cooldown: 1.6,
    baseRange: 150,
    turnSpeed: 150,
    heatPerShot: 18,
    projectile: "missile",
    projectileSpeed: 200,
    splashRadius: 32,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal", "explosive"],
    unlock: "missile",
    paths: [
      {
        name: "Payload",
        tiers: [
          tier("Big warhead", 300, 1, "+3 damage.", { damageAdd: 3 }),
          tier("Twin pods", 600, 2, "Launches 2 missiles per shot.", { salvoAdd: 1 }),
          tier("Swarm", 1200, 3, "Launches 4 missiles per shot.", { salvoAdd: 2 }),
        ],
      },
      {
        name: "Guidance",
        tiers: [
          tier("Long burn", 250, 1, "Missiles fly 60% longer, +20% launch range.", { fuelMul: 1.6, rangeMul: 1.2 }),
          tier("Agile fins", 550, 2, "Missiles turn and fly 40% faster, pod reloads 40% faster.", { agilityMul: 1.4, cooldownMul: 0.6 }),
          tier("Shaped charge", 1000, 3, "+50% blast radius, +3 damage.", { splashMul: 1.5, damageAdd: 3 }),
        ],
      },
    ],
  },
  purifier: {
    type: "purifier",
    name: "Purifier",
    description: "Makes water during waves. Kills in range give +25% water; fire(e) marks an enemy for +50%.",
    cost: 300,
    damage: 0,
    cooldown: 1.5,
    baseRange: 110,
    turnSpeed: 240,
    heatPerShot: 8,
    projectile: "mark",
    projectileSpeed: 0,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal"],
    unlock: "purifier",
    paths: [
      {
        name: "Filters",
        tiers: [
          tier("Fine mesh", 200, 1, "+8 water per tick.", { incomeAdd: 8 }),
          tier("Reverse osmosis", 400, 2, "Ticks every 3 s instead of 5 s.", { incomeIntervalMul: 0.6 }),
          tier("Distillery", 800, 3, "Kill bonuses +25% more.", { bonusAdd: 0.25 }),
        ],
      },
      {
        name: "Pressure",
        tiers: [
          tier("Wet ground", 250, 1, "Enemies in range move 15% slower.", { auraSlow: 0.85 }),
          tier("Coolant line", 450, 2, "Turrets in range cool 40% faster.", { coolAura: 1.4 }),
          tier("Scalding mist", 900, 3, "Enemies in range take +20% damage from every turret.", { mistAmpAdd: 0.2 }),
        ],
      },
    ],
  },
  barricade: {
    type: "barricade",
    name: "Barricade layer",
    description: "Blocks the road. fire(e) puts a barricade just ahead of e, fire_at(x, y) on the road there. Enemies stop until they chew through it.",
    cost: 250,
    damage: 0,
    cooldown: 3.5,
    baseRange: 110,
    turnSpeed: 180,
    heatPerShot: 14,
    projectile: "barricade",
    projectileSpeed: 0,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal", "pierce"],
    unlock: "barricade",
    paths: [
      {
        name: "Spikes",
        tiers: [
          tier("Spike mat", 200, 1, "Blocked enemies take 2 damage a second.", { spikeDpsAdd: 2 }),
          tier("Razor wire", 450, 2, "+3 spike damage a second, barricades twice as tough.", { spikeDpsAdd: 3, barricadeHpMul: 2 }),
          tier("Kill zone", 900, 3, "Blocked enemies take +25% damage from every turret.", { killZone: true }),
        ],
      },
      {
        name: "Mines",
        tiers: [
          tier("Booby trap", 220, 1, "A barricade blows up when it breaks: 6 damage around it.", { mineDamageAdd: 6, mineRadiusAdd: 50 }),
          tier("Extra charge", 450, 2, "One more barricade on the road, +6 blast damage.", { barricadesAdd: 1, mineDamageAdd: 6 }),
          tier("Claymore", 950, 3, "+12 blast damage, +30 px blast radius.", { mineDamageAdd: 12, mineRadiusAdd: 30 }),
        ],
      },
    ],
  },
  radar: {
    type: "radar",
    name: "Radar",
    description: "Reveals camo enemies in range to every turret. fire(e) pings e: for 3 s every turret in range sees it, whatever its cone, and it takes +25% damage.",
    cost: 250,
    damage: 0,
    cooldown: 1,
    baseRange: 150,
    turnSpeed: 240,
    heatPerShot: 8,
    projectile: "ping",
    projectileSpeed: 0,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal"],
    unlock: "radar_dish",
    paths: [
      {
        name: "Array",
        tiers: [
          tier("Big dish", 200, 1, "+25% range.", { rangeMul: 1.25 }),
          tier("Long echo", 400, 2, "Pings last twice as long.", { pingTimeMul: 2 }),
          tier("Sky sweep", 850, 3, "Reveals camo enemies on the whole map.", { revealAll: true }),
        ],
      },
      {
        name: "Signal",
        tiers: [
          tier("Fast cycle", 220, 1, "Pings 40% faster.", { cooldownMul: 0.6 }),
          tier("Wide ping", 450, 2, "A ping also hits enemies within 50 px of the target.", { pingRadiusAdd: 50 }),
          tier("Jammer", 900, 3, "Pinged enemies move 25% slower.", { pingSlow: 0.75 }),
        ],
      },
    ],
  },
  spotter: {
    type: "spotter",
    name: "Spotter",
    description: "Linked turrets in range get +20% range and fire 15% faster. fire(e) designates e: linked turrets deal +35% damage to it for 3 s.",
    cost: 200,
    damage: 0,
    cooldown: 2,
    baseRange: 170,
    turnSpeed: 240,
    heatPerShot: 8,
    projectile: "designate",
    projectileSpeed: 0,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    ammo: ["normal"],
    unlock: "spotter",
    paths: [
      {
        name: "Optics",
        tiers: [
          tier("Rangefinder", 200, 1, "Linked turrets get +35% range instead of +20%.", { allyRangeAdd: 0.15 }),
          tier("Relay", 400, 2, "+30% link range.", { rangeMul: 1.3 }),
          tier("Overwatch", 900, 3, "Linked turrets see all around, their cone no longer limits them.", { overwatch: true }),
        ],
      },
      {
        name: "Fire control",
        tiers: [
          tier("Laser mark", 250, 1, "Designated enemies take +60% instead of +35%.", { designateAmpAdd: 0.25 }),
          tier("Steady hands", 450, 2, "Designates last twice as long, designates 30% faster.", { designateTimeMul: 2, cooldownMul: 0.7 }),
          tier("Fire plan", 850, 3, "Linked turrets fire 30% faster instead of 15%.", { allyFireMul: 1.3 / 1.15 }),
        ],
      },
    ],
  },
};

/** Tiers owned on a turret: every tier up to the reached one on each path. */
export function ownedTiers(def: TurretDef, tiers: Tiers): UpgradeTier[] {
  return [...def.paths[0].tiers.slice(0, tiers[0]), ...def.paths[1].tiers.slice(0, tiers[1])];
}

/** Why the next tier on a path can't be bought, ignoring water, or null if it can. */
/** "A2 · SHOTGUN": the name turret.has(Tier.a2) uses, then the tier's name. */
export function tierLabel(path: 0 | 1, index: number, name: string): string {
  return `${"AB"[path]}${index + 1} · ${name.toUpperCase()}`;
}

export function tierBlock(tiers: Tiers, path: 0 | 1, unlocked: Tiers): string | null {
  const next = tiers[path] + 1;
  if (next > MAX_TIER) return "Maxed";
  const other = tiers[1 - path];
  if (next > CROSSPATH_CAP && other > CROSSPATH_CAP) return "Specialized in the other path";
  if (next > unlocked[path]) return "Unlock in the workshop";
  return null;
}

/** Inactive hook stub inserted into a turret type's script when its tier is unlocked. */
/** PEP 8: comment lines stay within 72 characters. */
const COMMENT_WIDTH = 72;

/** Word-wraps one paragraph into indented `# ` comment lines. */
function commentLines(text: string, indent = "    "): string[] {
  const prefix = `${indent}# `;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && prefix.length + line.length + 1 + word.length > COMMENT_WIDTH) {
      lines.push(prefix + line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(prefix + line);
  return lines;
}

export function hookStub(ability: AbilityDef): string {
  return [
    `def on_${ability.id}(turret, enemies):`,
    ...commentLines(`${ability.id.toUpperCase()} HOOK. Greyed out until you buy the upgrade on this turret.`),
    ...ability.guide.flatMap((g) => commentLines(g)),
    ...commentLines("Below is the default behaviour. Change it to pick other targets."),
    ...ability.defaultCode.split("\n").map((l) => `    ${l}`),
    "",
  ].join("\n");
}
