export const TRAITS = ["armored", "shielded", "fast", "splitter", "camo", "regen", "boss"] as const;
export type Trait = (typeof TRAITS)[number];

export const TRAIT_BIT: Record<Trait, number> = {
  armored: 1,
  shielded: 2,
  fast: 4,
  splitter: 8,
  camo: 16,
  regen: 32,
  boss: 64,
};

export function traitsToMask(traits: readonly Trait[]): number {
  let mask = 0;
  for (const t of traits) mask |= TRAIT_BIT[t];
  return mask;
}

/** Upgrade tiers as turret.has() names them: path A or B, tier 1 – 3. */
export const TIER_NAMES = ["a1", "a2", "a3", "b1", "b2", "b3"] as const;
export type TierName = (typeof TIER_NAMES)[number];

export const AMMO_TYPES = ["normal", "pierce", "explosive", "cryo"] as const;
export type Ammo = (typeof AMMO_TYPES)[number];

export const SCAN_MODES = ["spin", "sweep", "hold"] as const;
export type ScanMode = (typeof SCAN_MODES)[number];

export const UNLOCK_KEYS = ["health", "traits", "tracking", "thermal", "memory", "predictor", "missile", "purifier", "barricade", "radar_dish", "spotter"] as const;
export type UnlockKey = (typeof UNLOCK_KEYS)[number];

export const TURRET_TYPES = ["gunner", "cannon", "sniper", "cryo", "missile", "purifier", "barricade", "radar", "spotter"] as const;
export type TurretType = (typeof TURRET_TYPES)[number];

/** Upgrade abilities with a code hook: on_<id>(turret, enemies). Order must match HOOKS in runtime.py. */
export const ABILITY_IDS = ["shotgun", "mortar"] as const;
export type AbilityId = (typeof ABILITY_IDS)[number];

/** Every hook Python can be asked to run; "guide" steers one missile. Order must match HOOKS in runtime.py. */
export const HOOK_IDS = [...ABILITY_IDS, "guide"] as const;
export type HookId = (typeof HOOK_IDS)[number];

export const ENEMY_TYPES = ["basic", "fast", "armored", "shielded", "splitter", "runner", "regen", "boss"] as const;
export type EnemyType = (typeof ENEMY_TYPES)[number];

export const DEFAULT_CODE = `def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan(Scan.spin, width=120)
`;
