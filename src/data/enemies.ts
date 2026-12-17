import type { EnemyType, Trait } from "../shared/codes";

export interface EnemyDef {
  type: EnemyType;
  name: string;
  /** One sentence for intro cards. */
  description: string;
  hp: number;
  /** px/s */
  speed: number;
  reward: number;
  traits: readonly Trait[];
  /** Hit radius in px. */
  radius: number;
}

export const REGEN_DELAY = 1.5;
export const REGEN_RATE = 2;
export const SPLIT_COUNT = 3;
export const SPLIT_CHILD: EnemyType = "basic";
/** Path distance offsets for split children, relative to the parent. */
export const SPLIT_OFFSETS = [-10, 0, 10] as const;
export const MAX_LEAK_DAMAGE = 50;
/** Armored enemies take this share of damage from non-piercing ammo. */
export const ARMOR_MUL = 0.25;

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  basic: { type: "basic", name: "Scav bike", description: "Slow and fragile. Anything kills it.", hp: 3, speed: 60, reward: 2, traits: [], radius: 9 },
  fast: { type: "fast", name: "Dune buggy", description: "Twice as fast as a bike. Turn speed and lead matter.", hp: 2, speed: 130, reward: 3, traits: ["fast"], radius: 10 },
  armored: { type: "armored", name: "War rig", description: "Takes a quarter damage unless you shoot pierce ammo.", hp: 10, speed: 45, reward: 6, traits: ["armored"], radius: 14 },
  shielded: { type: "shielded", name: "Shield crawler", description: "A shield eats the first hit. Hit it twice.", hp: 4, speed: 70, reward: 4, traits: ["shielded"], radius: 11 },
  splitter: { type: "splitter", name: "Convoy hauler", description: "Breaks into three bikes when destroyed. Explosives hit it harder.", hp: 6, speed: 55, reward: 5, traits: ["splitter"], radius: 13 },
  camo: { type: "camo", name: "Dust runner", description: "Invisible to your code. Only a Sniper with Thermal Scope or a Radar turret can see it.", hp: 3, speed: 75, reward: 5, traits: ["camo"], radius: 9 },
  regen: { type: "regen", name: "Patch truck", description: "Repairs itself if you stop hitting it.", hp: 12, speed: 50, reward: 7, traits: ["regen"], radius: 12 },
  boss: { type: "boss", name: "Warlord", description: "Armored, regenerating and huge. Focus fire.", hp: 200, speed: 30, reward: 100, traits: ["armored", "regen", "boss"], radius: 20 },
};
