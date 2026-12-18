import type { EnemyType } from "../shared/codes";

/** One enemy to spawn: its type, and whether it comes with camo on top of its own traits. */
export interface Spawn {
  enemy: EnemyType;
  camo?: boolean;
}

export interface SpawnGroup extends Spawn {
  count: number;
  /** Seconds between spawns in this group. */
  interval: number;
  /** Seconds after wave start before the first spawn. */
  delay: number;
}

export const g = (enemy: EnemyType, count: number, interval: number, delay = 0, camo = false): SpawnGroup =>
  camo ? { enemy, count, interval, delay, camo } : { enemy, count, interval, delay };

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
  [g("shielded", 12, 0.7), g("basic", 25, 0.35, 2), g("armored", 3, 1.5, 6)],
  [g("shielded", 15, 0.6), g("armored", 8, 1.0, 4), g("fast", 15, 0.3, 8)],
  [g("armored", 12, 0.8), g("shielded", 12, 0.6, 3)],
  [g("splitter", 10, 1.0), g("basic", 25, 0.3, 2), g("armored", 6, 1.2, 6)],
  [g("splitter", 14, 0.8), g("fast", 25, 0.3, 4), g("armored", 6, 1.0, 7)],
  [g("armored", 15, 0.6), g("splitter", 10, 0.8, 5)],
  [g("runner", 7, 0.9, 0, true), g("basic", 30, 0.3, 2), g("armored", 14, 0.6, 3), g("shielded", 15, 0.5, 6)],
  [g("runner", 12, 0.6), g("shielded", 20, 0.5, 3), g("armored", 16, 0.6, 5), g("regen", 6, 1.0, 8)],
  [g("fast", 40, 0.2), g("runner", 7, 0.8, 4, true), g("splitter", 14, 0.6, 6), g("armored", 12, 0.6, 8)],
  [g("regen", 10, 1.0), g("armored", 20, 0.5, 3), g("shielded", 20, 0.4, 5)],
  [g("regen", 12, 0.9), g("splitter", 12, 0.7, 3), g("runner", 11, 0.5, 6), g("armored", 15, 0.5, 8)],
  [g("boss", 1, 1), g("armored", 20, 0.5, 2)],
  [g("shielded", 40, 0.3), g("regen", 16, 0.7, 4), g("armored", 15, 0.5, 6)],
  [g("splitter", 32, 0.45), g("runner", 25, 0.4, 3, true), g("armored", 6, 0.6, 6, true)],
  [g("armored", 27, 0.4, 0, true), g("fast", 54, 0.15, 5)],
  [g("regen", 45, 0.5), g("shielded", 45, 0.3, 3), g("armored", 7, 0.5, 6, true)],
  [g("boss", 3, 6), g("runner", 27, 0.3, 2, true)],
  [g("splitter", 52, 0.4), g("regen", 27, 0.5, 4, true)],
  [g("armored", 74, 0.3), g("runner", 37, 0.3, 3, true), g("fast", 49, 0.15, 6, true)],
  [g("regen", 59, 0.4), g("splitter", 49, 0.4, 3), g("armored", 17, 0.3, 5, true)],
  [g("boss", 4, 5), g("shielded", 55, 0.25, 1, true), g("armored", 62, 0.3, 4)],
  [g("boss", 8, 4), g("regen", 44, 0.3, 2, true), g("runner", 44, 0.3, 4, true), g("splitter", 66, 0.3, 6)],
];

export const FREEPLAY = {
  /** Wave threat grows by this each wave after the last hand-written one. */
  threatGrowth: 1.15,
  /** Freeplay enemies start this much tougher so counts stay sane. */
  startHpMul: 3,
  hpGrowth: 1.1,
  baseInterval: 0.4,
  intervalPerWave: 0.01,
  minInterval: 0.1,
  groupsPerWave: 3,
  bossEvery: 5,
  pool: ["fast", "armored", "shielded", "splitter", "runner", "regen"] as readonly EnemyType[],
  /** Share of Dust runner groups with camo. */
  runnerCamo: 0.5,
  /** Camo chance for other groups: starts here and grows per wave up to camoMax. */
  camoStart: 0.1,
  camoPerWave: 0.015,
  camoMax: 0.4,
};
