import type { EnemyType, Trait } from "../shared/codes";
import { ENEMIES, SPLIT_CHILD, SPLIT_COUNT } from "./enemies";
import type { SpawnGroup } from "./rounds";

/** How much harder a trait makes an enemy to kill than its hit points say. */
const TRAIT_MUL: Record<Trait, number> = { armored: 2, shielded: 1.5, fast: 1, splitter: 1, camo: 1.5, regen: 1.3, boss: 1 };

/** Threat of one enemy, in basic-bike units scaled by hit points, traits and speed. */
export function enemyThreat(type: EnemyType, hpMul = 1, camo = false): number {
  const def = ENEMIES[type];
  const traitMul = def.traits.reduce((m, t) => m * TRAIT_MUL[t], camo ? TRAIT_MUL.camo : 1);
  const speedMul = Math.sqrt(def.speed / ENEMIES.basic.speed);
  const children = def.traits.includes("splitter") ? SPLIT_COUNT * enemyThreat(SPLIT_CHILD, hpMul, camo) : 0;
  return def.hp * hpMul * traitMul * speedMul + children;
}

export function waveThreat(wave: readonly SpawnGroup[], hpMul = 1): number {
  return wave.reduce((sum, group) => sum + group.count * enemyThreat(group.enemy, hpMul, group.camo), 0);
}
