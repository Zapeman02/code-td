import type { EnemyType } from "../shared/codes";

export interface SpawnGroup {
  enemy: EnemyType;
  count: number;
  /** Seconds between spawns in this group. */
  interval: number;
  /** Seconds after wave start before the first spawn. */
  delay: number;
}

export const g = (enemy: EnemyType, count: number, interval: number, delay = 0): SpawnGroup => ({ enemy, count, interval, delay });

/** ROUNDS[0] is wave 1. */
export const ROUNDS: readonly (readonly SpawnGroup[])[] = [
  [g("basic", 10, 1.0)],
  [g("basic", 16, 0.8)],
  [g("basic", 12, 0.8), g("fast", 5, 1.0, 6)],
  [g("basic", 20, 0.6), g("fast", 8, 0.8, 5)],
  [g("fast", 15, 0.5), g("basic", 15, 0.5, 3)],
  [g("basic", 20, 0.5), g("armored", 3, 2.0, 4)],
  [g("armored", 6, 1.5), g("fast", 12, 0.5, 3)],
  [g("basic", 30, 0.35), g("armored", 5, 1.2, 6)],
  [g("shielded", 10, 0.8), g("basic", 20, 0.4, 2)],
  [g("shielded", 15, 0.6), g("armored", 8, 1.0, 4), g("fast", 15, 0.3, 8)],
  [g("armored", 12, 0.8), g("shielded", 12, 0.6, 3)],
  [g("splitter", 8, 1.2), g("basic", 25, 0.3, 2)],
  [g("splitter", 12, 0.9), g("fast", 20, 0.3, 4)],
  [g("armored", 15, 0.6), g("splitter", 10, 0.8, 5)],
  [g("camo", 8, 1.0), g("basic", 30, 0.3, 2)],
  [g("camo", 12, 0.7), g("shielded", 15, 0.5, 3)],
  [g("fast", 40, 0.2), g("camo", 10, 0.8, 4)],
  [g("regen", 8, 1.2), g("armored", 12, 0.6, 3)],
  [g("regen", 12, 0.9), g("splitter", 12, 0.7, 3), g("camo", 10, 0.6, 6)],
  [g("boss", 1, 1), g("armored", 20, 0.5, 2)],
  [g("shielded", 34, 0.3), g("regen", 11, 0.8, 4)],
  [g("splitter", 25, 0.5), g("camo", 25, 0.4, 3)],
  [g("armored", 41, 0.4), g("fast", 54, 0.15, 5)],
  [g("regen", 30, 0.6), g("shielded", 37, 0.35, 3)],
  [g("boss", 3, 6), g("camo", 40, 0.3, 2)],
  [g("splitter", 52, 0.4), g("regen", 26, 0.6, 4)],
  [g("armored", 74, 0.3), g("camo", 55, 0.3, 3), g("fast", 74, 0.15, 6)],
  [g("regen", 59, 0.4), g("splitter", 49, 0.4, 3)],
  [g("boss", 4, 5), g("shielded", 83, 0.25, 1), g("armored", 62, 0.3, 4)],
  [g("boss", 8, 4), g("regen", 66, 0.3, 2), g("camo", 66, 0.3, 4), g("splitter", 66, 0.3, 6)],
];

export const FREEPLAY = {
  hpGrowth: 1.12,
  baseCount: 20,
  countPerWave: 3,
  baseInterval: 0.4,
  intervalPerWave: 0.01,
  minInterval: 0.1,
  groupsPerWave: 3,
  bossEvery: 5,
  pool: ["fast", "armored", "shielded", "splitter", "camo", "regen"] as readonly EnemyType[],
};
