import type { EnemyType, UnlockKey } from "../shared/codes";
import { START_HULL, START_WATER } from "./economy";
import { ROUNDS, g, type SpawnGroup } from "./rounds";

export interface LevelDef {
  id: string;
  name: string;
  area: string;
  mapIndex: number;
  waves: readonly (readonly SpawnGroup[])[];
  startWater: number;
  startHull: number;
  /** API unlocks this level hands out (available from this level on). */
  introduces: readonly UnlockKey[];
  /** Third star: total lines of distinct deployed code at the end. */
  maxCodeLines: number;
  /** Endless levels never end; waves after the list are generated. */
  endless: boolean;
  /** Node position on the world map (px in a 1280×720 stage). */
  node: { x: number; y: number };
}

const AREA = "Dust Flats";

const level = (
  id: string,
  name: string,
  mapIndex: number,
  startWater: number,
  introduces: UnlockKey[],
  maxCodeLines: number,
  node: { x: number; y: number },
  waves: SpawnGroup[][],
): LevelDef => ({ id, name, area: AREA, mapIndex, waves, startWater, startHull: START_HULL, introduces, maxCodeLines, endless: false, node });

export const LEVELS: readonly LevelDef[] = [
  level("l1", "First Light", 0, START_WATER, [], 6, { x: 470, y: 610 }, [
    [g("basic", 8, 1.0)],
    [g("basic", 12, 0.8)],
    [g("basic", 10, 0.8), g("fast", 3, 1.0, 5)],
    [g("basic", 16, 0.6), g("fast", 5, 0.8, 4)],
    [g("fast", 10, 0.6), g("basic", 14, 0.5, 3)],
  ]),
  level("l2", "Scav Run", 1, 700, ["health"], 8, { x: 610, y: 500 }, [
    [g("basic", 12, 0.8)],
    [g("fast", 8, 0.8), g("basic", 10, 0.6, 3)],
    [g("basic", 20, 0.5), g("fast", 8, 0.7, 4)],
    [g("fast", 18, 0.4)],
    [g("basic", 25, 0.4), g("fast", 12, 0.5, 4)],
  ]),
  level("l3", "Iron Column", 2, 800, ["traits"], 10, { x: 760, y: 590 }, [
    [g("basic", 15, 0.6), g("armored", 2, 2.0, 4)],
    [g("armored", 4, 1.5), g("fast", 10, 0.6, 3)],
    [g("basic", 25, 0.4), g("armored", 5, 1.2, 5)],
    [g("armored", 8, 1.0), g("fast", 15, 0.4, 3)],
    [g("armored", 12, 0.8), g("basic", 25, 0.35, 2)],
    [g("armored", 15, 0.6), g("fast", 20, 0.3, 4)],
  ]),
  level("l4", "Hot Barrels", 0, 900, ["thermal"], 12, { x: 870, y: 450 }, [
    [g("basic", 30, 0.35)],
    [g("fast", 25, 0.3), g("armored", 4, 1.2, 3)],
    [g("basic", 40, 0.25), g("fast", 15, 0.4, 5)],
    [g("armored", 12, 0.7), g("fast", 30, 0.25, 2)],
    [g("basic", 50, 0.2), g("armored", 12, 0.6, 4)],
    [g("fast", 50, 0.15), g("armored", 15, 0.5, 3)],
  ]),
  level("l5", "Shield Wall", 3, 1000, ["tracking"], 14, { x: 1030, y: 520 }, [
    [g("shielded", 8, 0.9), g("basic", 15, 0.5, 2)],
    [g("shielded", 12, 0.7), g("fast", 15, 0.4, 3)],
    [g("shielded", 15, 0.6), g("armored", 8, 1.0, 4)],
    [g("armored", 12, 0.7), g("shielded", 15, 0.5, 3)],
    [g("shielded", 25, 0.4), g("fast", 25, 0.3, 4)],
    [g("shielded", 30, 0.35), g("armored", 15, 0.6, 3)],
  ]),
  level("l6", "Convoy", 1, 1300, ["memory"], 16, { x: 1150, y: 380 }, [
    [g("splitter", 4, 1.4), g("basic", 12, 0.5, 2)],
    [g("splitter", 6, 1.1), g("fast", 10, 0.5, 4)],
    [g("armored", 8, 0.9), g("splitter", 6, 1.0, 4)],
    [g("splitter", 10, 0.8), g("shielded", 10, 0.6, 3)],
    [g("splitter", 14, 0.7), g("armored", 10, 0.7, 3)],
    [g("splitter", 18, 0.6), g("fast", 25, 0.3, 2), g("shielded", 12, 0.5, 5)],
  ]),
  level("l7", "Ghost Dunes", 2, 1400, ["radar"], 18, { x: 990, y: 270 }, [
    [g("camo", 5, 1.1), g("basic", 15, 0.5, 2)],
    [g("camo", 8, 0.8), g("shielded", 10, 0.6, 3)],
    [g("fast", 25, 0.3), g("camo", 8, 0.9, 4)],
    [g("camo", 12, 0.7), g("splitter", 8, 0.8, 3)],
    [g("camo", 18, 0.5), g("armored", 12, 0.6, 3)],
    [g("camo", 24, 0.4), g("splitter", 12, 0.6, 2), g("shielded", 15, 0.5, 5)],
  ]),
  level("l8", "The Warlord", 3, 1800, ["predictor"], 20, { x: 1150, y: 160 }, [
    [g("regen", 6, 1.3), g("armored", 8, 0.7, 3)],
    [g("regen", 6, 1.1), g("splitter", 6, 0.9, 3), g("camo", 5, 0.8, 6)],
    [g("shielded", 20, 0.4), g("regen", 8, 0.9, 4)],
    [g("splitter", 15, 0.6), g("camo", 15, 0.5, 3)],
    [g("regen", 15, 0.7), g("armored", 18, 0.5, 3), g("fast", 30, 0.2, 6)],
    [g("boss", 1, 1), g("armored", 8, 0.7, 3)],
  ]),
];

export const ENDLESS: LevelDef = {
  id: "endless",
  name: "Endless",
  area: AREA,
  mapIndex: 0,
  waves: ROUNDS,
  startWater: START_WATER,
  startHull: START_HULL,
  introduces: [],
  maxCodeLines: 0,
  endless: true,
  node: { x: 0, y: 0 },
};

export const PRACTICE_ID = "practice";
const PRACTICE_WATER = 100_000;
const PRACTICE_INTERVAL = 1.0;

/** A one-wave sandbox level: the wave repeats each time it is started. */
export function practiceLevel(enemies: readonly { type: EnemyType; count: number }[]): LevelDef {
  const wave = enemies.filter((e) => e.count > 0).map((e, i) => g(e.type, e.count, PRACTICE_INTERVAL, i * PRACTICE_INTERVAL / 2));
  return { ...ENDLESS, id: PRACTICE_ID, name: "Practice", waves: [wave], startWater: PRACTICE_WATER, endless: false };
}

export function levelById(id: string): LevelDef | undefined {
  if (id === PRACTICE_ID) return practiceLevel([]);
  return id === ENDLESS.id ? ENDLESS : LEVELS.find((l) => l.id === id);
}

export function nextLevel(id: string): LevelDef | undefined {
  const i = LEVELS.findIndex((l) => l.id === id);
  return i >= 0 ? LEVELS[i + 1] : undefined;
}

/** The level that first hands out an unlock. */
export function levelIntroducing(key: UnlockKey): LevelDef | undefined {
  return LEVELS.find((l) => l.introduces.includes(key));
}

function enemiesIn(level: LevelDef): Set<EnemyType> {
  return new Set(level.waves.flatMap((w) => w.map((grp) => grp.enemy)));
}

/** Enemy types that first appear in this level. */
export function newEnemies(level: LevelDef): EnemyType[] {
  const i = LEVELS.indexOf(level);
  const before = new Set(LEVELS.slice(0, Math.max(0, i)).flatMap((l) => [...enemiesIn(l)]));
  return [...enemiesIn(level)].filter((e) => !before.has(e));
}
