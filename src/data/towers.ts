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
  /** Sees camo enemies without the Radar unlock. */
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
  /** Purifier: damage of a steam pulse on every enemy in range. */
  ventDamage?: number;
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
  /** snake_case name used by turret.has(). */
  id: string;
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

const tier = (id: string, name: string, cost: number, stars: number, description: string, mods: UpgradeMods, ability?: AbilityDef): UpgradeTier => ({
  id,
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
  cooldown: 4,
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
          tier("twin_feed", "Twin feed", 150, 1, "Fires 25% faster.", { cooldownMul: 0.8 }),
          tier("shotgun", "Shotgun", 350, 1, "Every 3 s: a blast of 5 pellets. Hook: on_shotgun.", {}, SHOTGUN),
          tier("triple_barrel", "Triple barrel", 800, 1, "Shotgun gets 8 pellets and reloads in 1.8 s.", { pelletsAdd: 3, abilityCooldownMul: 0.6 }),
        ],
      },
      {
        name: "Heavy rounds",
        tiers: [
          tier("heavy_rounds", "Heavy rounds", 120, 1, "+1 damage.", { damageAdd: 1 }),
          tier("long_barrels", "Long barrels", 240, 1, "+20% range.", { rangeMul: 1.2 }),
          tier("ap_rounds", "AP rounds", 600, 1, "+2 damage.", { damageAdd: 2 }),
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
          tier("wide_charge", "Wide charge", 240, 1, "+30% splash radius.", { splashMul: 1.3 }),
          tier("mortar", "Mortar", 500, 1, "Every 4 s: a shell anywhere on the map. Hook: on_mortar.", {}, MORTAR),
          tier("heavy_mortar", "Heavy mortar", 1000, 1, "+2 damage, mortar reloads in 2 s.", { damageAdd: 2, abilityCooldownMul: 0.5 }),
        ],
      },
      {
        name: "Cluster",
        tiers: [
          tier("scrap_shrapnel", "Scrap shrapnel", 300, 1, "+2 damage.", { damageAdd: 2 }),
          tier("cluster_bombs", "Cluster bombs", 600, 1, "Shells drop 3 bomblets on impact.", { clusterAdd: 3 }),
          tier("auto_loader", "Auto loader", 1000, 1, "Fires 30% faster, 5 bomblets.", { cooldownMul: 0.7, clusterAdd: 2 }),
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
          tier("hollow_points", "Hollow points", 210, 1, "+4 damage.", { damageAdd: 4 }),
          tier("greased_mount", "Greased mount", 420, 1, "Turns 60% faster.", { turnMul: 1.6 }),
          tier("rail_rifle", "Rail rifle", 875, 1, "+10 damage.", { damageAdd: 10 }),
        ],
      },
      {
        name: "Marksman",
        tiers: [
          tier("thermal_scope", "Thermal scope", 250, 1, "+20% range. Sees camo enemies.", { rangeMul: 1.2, camoSight: true }),
          tier("bolt_action", "Bolt action", 450, 1, "Reloads 25% faster.", { cooldownMul: 0.75 }),
          tier("semi_auto", "Semi-auto", 900, 1, "Reloads 30% faster.", { cooldownMul: 0.7 }),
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
          tier("thick_coolant", "Thick coolant", 180, 1, "Slows last 50% longer.", { slowDurationMul: 1.5 }),
          tier("pressure_pump", "Pressure pump", 360, 1, "+25% range.", { rangeMul: 1.25 }),
          tier("liquid_nitrogen", "Liquid nitrogen", 750, 1, "+1 damage, slows to half speed.", { damageAdd: 1, slowFactor: 0.5 }),
        ],
      },
      {
        name: "Rapid spray",
        tiers: [
          tier("wide_nozzle", "Wide nozzle", 200, 1, "+15% range.", { rangeMul: 1.15 }),
          tier("fast_pump", "Fast pump", 400, 1, "Sprays 30% faster.", { cooldownMul: 0.7 }),
          tier("flash_freeze", "Flash freeze", 800, 1, "Slows last twice as long.", { slowDurationMul: 2 }),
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
          tier("big_warhead", "Big warhead", 300, 1, "+3 damage.", { damageAdd: 3 }),
          tier("twin_pods", "Twin pods", 600, 1, "Launches 2 missiles per shot.", { salvoAdd: 1 }),
          tier("swarm", "Swarm", 1200, 1, "Launches 4 missiles per shot.", { salvoAdd: 2 }),
        ],
      },
      {
        name: "Guidance",
        tiers: [
          tier("long_burn", "Long burn", 250, 1, "Missiles fly 60% longer, +20% launch range.", { fuelMul: 1.6, rangeMul: 1.2 }),
          tier("agile_fins", "Agile fins", 500, 1, "Missiles turn and fly 40% faster, pod reloads 25% faster.", { agilityMul: 1.4, cooldownMul: 0.75 }),
          tier("shaped_charge", "Shaped charge", 1000, 1, "+50% blast radius, +3 damage.", { splashMul: 1.5, damageAdd: 3 }),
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
          tier("fine_mesh", "Fine mesh", 200, 1, "+8 water per tick.", { incomeAdd: 8 }),
          tier("reverse_osmosis", "Reverse osmosis", 400, 1, "Ticks every 3.5 s instead of 5 s.", { incomeIntervalMul: 0.7 }),
          tier("distillery", "Distillery", 800, 1, "Kill bonuses +25% more.", { bonusAdd: 0.25 }),
        ],
      },
      {
        name: "Pressure",
        tiers: [
          tier("wet_ground", "Wet ground", 250, 1, "Enemies in range move 15% slower.", { auraSlow: 0.85 }),
          tier("coolant_line", "Coolant line", 450, 1, "Turrets in range cool 40% faster.", { coolAura: 1.4 }),
          tier("steam_vent", "Steam vent", 900, 1, "Every 3 s: 3 damage to every enemy in range.", { ventDamage: 3 }),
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
          tier("spike_mat", "Spike mat", 200, 1, "Blocked enemies take 2 damage a second.", { spikeDpsAdd: 2 }),
          tier("razor_wire", "Razor wire", 450, 1, "+3 spike damage a second, barricades 50% tougher.", { spikeDpsAdd: 3, barricadeHpMul: 1.5 }),
          tier("kill_zone", "Kill zone", 900, 1, "Blocked enemies take +25% damage from every turret.", { killZone: true }),
        ],
      },
      {
        name: "Mines",
        tiers: [
          tier("booby_trap", "Booby trap", 220, 1, "A barricade blows up when it breaks: 6 damage around it.", { mineDamageAdd: 6, mineRadiusAdd: 50 }),
          tier("reinforced", "Reinforced", 450, 1, "Barricades twice as tough, one more on the road.", { barricadeHpMul: 2, barricadesAdd: 1 }),
          tier("claymore", "Claymore", 950, 1, "+12 blast damage, +30 px blast radius.", { mineDamageAdd: 12, mineRadiusAdd: 30 }),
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
          tier("big_dish", "Big dish", 200, 1, "+25% range.", { rangeMul: 1.25 }),
          tier("long_echo", "Long echo", 400, 1, "Pings last twice as long.", { pingTimeMul: 2 }),
          tier("sky_sweep", "Sky sweep", 850, 1, "Reveals camo enemies on the whole map.", { revealAll: true }),
        ],
      },
      {
        name: "Signal",
        tiers: [
          tier("fast_cycle", "Fast cycle", 220, 1, "Pings 40% faster.", { cooldownMul: 0.6 }),
          tier("wide_ping", "Wide ping", 450, 1, "A ping also hits enemies within 50 px of the target.", { pingRadiusAdd: 50 }),
          tier("jammer", "Jammer", 900, 1, "Pinged enemies move 25% slower.", { pingSlow: 0.75 }),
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
          tier("rangefinder", "Rangefinder", 200, 1, "Linked turrets get +35% range instead of +20%.", { allyRangeAdd: 0.15 }),
          tier("relay", "Relay", 400, 1, "+30% link range.", { rangeMul: 1.3 }),
          tier("overwatch", "Overwatch", 900, 1, "Linked turrets see all around, their cone no longer limits them.", { overwatch: true }),
        ],
      },
      {
        name: "Fire control",
        tiers: [
          tier("laser_mark", "Laser mark", 250, 1, "Designated enemies take +60% instead of +35%.", { designateAmpAdd: 0.25 }),
          tier("steady_hands", "Steady hands", 450, 1, "Designates last twice as long, designates 30% faster.", { designateTimeMul: 2, cooldownMul: 0.7 }),
          tier("fire_plan", "Fire plan", 850, 1, "Linked turrets fire 30% faster instead of 15%.", { allyFireMul: 1.3 / 1.15 }),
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
