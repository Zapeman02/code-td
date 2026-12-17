import { TURRET_TYPES, type EnemyType, type TurretType, type UnlockKey } from "../shared/codes";
import { TURRETS } from "./towers";
import { START_HULL, START_WATER } from "./economy";
import { MAP_STYLES, generateMap } from "./mapGen";
import { MAPS, type MapDef, type MapTheme } from "./maps";
import { mulberry32 } from "../sim/freeplay";
import { ROUNDS, g, type SpawnGroup } from "./rounds";
import { enemyThreat } from "./threat";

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
  /** 1-based chapter; each chapter is one area on the world map. */
  chapter: number;
  /** Generated levels carry their own map instead of an index into MAPS. */
  map?: MapDef;
  /** Enemy hit points multiplier: later chapters field tougher enemies. */
  hpMul: number;
}

export const AREAS = ["Dust Flats", "Salt Marsh", "Ash Fields", "Rust Canyon", "Glass Desert", "Toxic Wastes"] as const;

const levelIn =
  (chapter: number) =>
  (
    id: string,
    name: string,
    mapIndex: number,
    startWater: number,
    introduces: UnlockKey[],
    maxCodeLines: number,
    node: { x: number; y: number },
    waves: SpawnGroup[][],
  ): LevelDef => ({
    id,
    name,
    area: AREAS[chapter - 1],
    mapIndex,
    waves,
    startWater,
    startHull: START_HULL,
    introduces,
    maxCodeLines,
    endless: false,
    node,
    chapter,
    hpMul: 1,
  });
/** Node positions shared by every chapter after the first. */
const CHAPTER_NODES = [
  { x: 470, y: 610 },
  { x: 610, y: 470 },
  { x: 770, y: 600 },
  { x: 900, y: 440 },
  { x: 1060, y: 560 },
  { x: 1100, y: 300 },
] as const;

interface ChapterSpec {
  chapter: number;
  prefix: string;
  theme: MapTheme;
  /** The new turret this chapter hands out on its first level. */
  unlock: UnlockKey;
  names: readonly string[];
  /** Enemies the waves draw from, easiest first: early waves only use the first few. */
  pool: readonly EnemyType[];
  startWater: number;
  /** Wave threat multiplier for the chapter's first level. */
  size: number;
  hpMul: number;
  /** Levels (0-based) whose map or draw came out too hard: they get fewer enemies. */
  easier?: readonly number[];
}

const CHAPTERS: readonly ChapterSpec[] = [
  { chapter: 3, prefix: "a", theme: "ash", unlock: "purifier", names: ["Cinder Gate", "Soot Road", "Ember Run", "Black Drift", "Smoke Line", "The Ash Baron"],
    pool: ["basic", "fast", "shielded", "splitter", "armored"], startWater: 2000, size: 1.1, hpMul: 1.1 },
  { chapter: 4, prefix: "r", theme: "rust", unlock: "barricade", names: ["Red Mouth", "Oxide Pass", "Scrap Gulch", "Iron Teeth", "Rust Falls", "The Scrap Tyrant"],
    pool: ["basic", "fast", "splitter", "shielded", "regen"], startWater: 2200, size: 1.2, hpMul: 1.2, easier: [2] },
  { chapter: 5, prefix: "g", theme: "glass", unlock: "radar_dish", names: ["Shard Field", "Mirror Flats", "Prism Road", "Glare Basin", "Crystal Wash", "The Glass Ghost"],
    pool: ["fast", "camo", "regen", "camo", "armored"], startWater: 2400, size: 1.2, hpMul: 1.3, easier: [0, 1, 5] },
  { chapter: 6, prefix: "t", theme: "toxic", unlock: "spotter", names: ["Sludge Gate", "Bile Run", "Fume Pits", "Rot Basin", "Acid Line", "The Last Warlord"],
    pool: ["shielded", "splitter", "camo", "regen", "armored"], startWater: 2600, size: 1.2, hpMul: 1.4, easier: [0, 5] },
];

/** Pools per level in a chapter: some levels leave little room to build. */
const CHAPTER_POOLS = [1, 2, 0, 3, 1, 2] as const;
const WAVES_PER_LEVEL = 6;
const EASIER = 0.75;
/** Seconds between the groups of one wave. */
const GROUP_GAP = 3;

/** Wave threat grows within a level and from level to level; the chapter's last level ends with a boss. */
function chapterWaves(spec: ChapterSpec, index: number): SpawnGroup[][] {
  const rnd = mulberry32(spec.chapter * 1000 + index * 37);
  const waves: SpawnGroup[][] = [];
  for (let w = 0; w < WAVES_PER_LEVEL; w++) {
    const scale = spec.size * (spec.easier?.includes(index) ? EASIER : 1) * (1 + 0.12 * index) * (1 + 0.3 * w);
    const groups = w >= 4 ? 3 : 2;
    const wave: SpawnGroup[] = [];
    for (let k = 0; k < groups; k++) {
      const open = Math.min(spec.pool.length, 3 + Math.floor(w / 2));
      const enemy = spec.pool[Math.floor(rnd() * open)];
      const count = Math.max(2, Math.round((GROUP_THREAT * scale) / enemyThreat(enemy)));
      wave.push(g(enemy, count, Math.max(0.15, BASE_INTERVAL[enemy] / (1 + 0.12 * w)), k * GROUP_GAP));
    }
    waves.push(wave);
  }
  if (index === CHAPTER_NODES.length - 1) waves[WAVES_PER_LEVEL - 1].unshift(g("boss", 1, 1));
  return waves;
}

/** Threat of one group at scale 1: tough enemies come fewer, so every draw weighs the same. */
const GROUP_THREAT = 60;
/** Seconds between spawns: tough enemies come slower. */
const BASE_INTERVAL: Record<EnemyType, number> = { basic: 0.4, fast: 0.35, armored: 0.8, shielded: 0.6, splitter: 0.9, camo: 0.6, regen: 0.9, boss: 4 };

function generatedChapter(spec: ChapterSpec): LevelDef[] {
  const make = levelIn(spec.chapter);
  return spec.names.map((name, i) => ({
    ...make(`${spec.prefix}${i + 1}`, name, 0, spec.startWater + i * 100, i === 0 ? [spec.unlock] : [], 22 + i * 2, CHAPTER_NODES[i], chapterWaves(spec, i)),
    map: generateMap(spec.chapter * 100 + i * 7 + 3, { theme: spec.theme, style: MAP_STYLES[(i + spec.chapter) % MAP_STYLES.length], pools: CHAPTER_POOLS[i] }),
    hpMul: spec.hpMul,
  }));
}

const level = levelIn(1);
const level2 = levelIn(2);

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
    [g("fast", 30, 0.3)],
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
    [g("shielded", 35, 0.35), g("fast", 30, 0.3, 4)],
    [g("shielded", 30, 0.35), g("armored", 15, 0.6, 3)],
  ]),
  level("l6", "Convoy", 1, 1300, ["memory"], 16, { x: 1150, y: 380 }, [
    [g("splitter", 4, 1.4), g("basic", 12, 0.5, 2)],
    [g("splitter", 6, 1.1), g("fast", 10, 0.5, 4)],
    [g("armored", 8, 0.9), g("splitter", 6, 1.0, 4)],
    [g("splitter", 11, 0.8), g("shielded", 12, 0.6, 3)],
    [g("splitter", 14, 0.7), g("armored", 10, 0.7, 3)],
    [g("splitter", 18, 0.6), g("fast", 25, 0.3, 2), g("shielded", 12, 0.5, 5)],
  ]),
  level("l7", "Ghost Dunes", 2, 1400, [], 18, { x: 990, y: 270 }, [
    [g("camo", 5, 1.1), g("basic", 15, 0.5, 2)],
    [g("camo", 8, 0.8), g("shielded", 10, 0.6, 3)],
    [g("fast", 25, 0.3), g("camo", 8, 0.9, 4)],
    [g("camo", 12, 0.7), g("splitter", 8, 0.8, 3)],
    [g("camo", 18, 0.5), g("armored", 12, 0.6, 3)],
    [g("camo", 24, 0.4), g("splitter", 12, 0.6, 2), g("shielded", 15, 0.5, 5)],
  ]),
  level("l8", "The Warlord", 3, 2000, ["predictor"], 20, { x: 1150, y: 160 }, [
    [g("regen", 6, 1.3), g("armored", 6, 0.8, 3)],
    [g("regen", 6, 1.1), g("splitter", 6, 0.9, 3), g("camo", 5, 0.8, 6)],
    [g("shielded", 20, 0.4), g("regen", 8, 0.9, 4)],
    [g("splitter", 15, 0.6), g("camo", 8, 0.7, 3)],
    [g("regen", 15, 0.7), g("armored", 11, 0.5, 3), g("fast", 30, 0.2, 6)],
    [g("boss", 1, 1), g("armored", 8, 0.7, 3)],
  ]),
  level2("m1", "Salt Gate", 4, 2000, ["missile"], 22, { x: 470, y: 610 }, [
    [g("armored", 10, 0.8), g("fast", 20, 0.3, 3)],
    [g("splitter", 10, 0.8), g("shielded", 15, 0.5, 4)],
    [g("regen", 14, 0.7), g("camo", 12, 0.55, 3)],
    [g("fast", 50, 0.15), g("regen", 14, 0.6, 3)],
    [g("armored", 20, 0.5), g("splitter", 12, 0.6, 4)],
    [g("armored", 25, 0.4), g("shielded", 25, 0.35, 3), g("camo", 15, 0.5, 6)],
  ]),
  level2("m2", "Brine Run", 5, 2200, [], 22, { x: 610, y: 470 }, [
    [g("basic", 30, 0.3), g("fast", 12, 0.4, 4)],
    [g("camo", 14, 0.55), g("fast", 20, 0.3, 3)],
    [g("splitter", 6, 1.0), g("regen", 4, 1.2, 4)],
    [g("shielded", 14, 0.55), g("armored", 6, 0.9, 4)],
    [g("splitter", 8, 0.9), g("shielded", 16, 0.45, 3), g("regen", 4, 1.1, 6)],
    [g("regen", 10, 0.8), g("armored", 12, 0.6, 3)],
  ]),
  level2("m3", "Crust Line", 6, 2000, [], 24, { x: 770, y: 600 }, [
    [g("splitter", 8, 0.8), g("basic", 20, 0.35, 3)],
    [g("fast", 35, 0.2), g("splitter", 6, 0.8, 4)],
    [g("splitter", 14, 0.6), g("regen", 6, 0.9, 3)],
    [g("armored", 12, 0.7), g("splitter", 8, 0.7, 4)],
    [g("shielded", 28, 0.35), g("splitter", 12, 0.55, 3)],
    [g("splitter", 18, 0.5), g("armored", 15, 0.55, 3), g("fast", 25, 0.2, 6)],
  ]),
  level2("m4", "White Out", 4, 2200, [], 24, { x: 900, y: 440 }, [
    [g("camo", 15, 0.6), g("basic", 25, 0.3, 3)],
    [g("camo", 20, 0.5), g("shielded", 15, 0.5, 4)],
    [g("regen", 14, 0.6), g("camo", 25, 0.35, 3)],
    [g("camo", 25, 0.4), g("armored", 12, 0.6, 3)],
    [g("camo", 35, 0.3), g("splitter", 14, 0.5, 3)],
    [g("camo", 45, 0.25), g("armored", 20, 0.4, 3), g("regen", 14, 0.6, 6)],
  ]),
  level2("m5", "Reed Hunt", 6, 2400, [], 26, { x: 1060, y: 560 }, [
    [g("regen", 6, 1.1), g("armored", 6, 0.9, 3)],
    [g("regen", 10, 0.8), g("shielded", 16, 0.45, 3)],
    [g("armored", 14, 0.65), g("fast", 20, 0.3, 4)],
    [g("regen", 14, 0.6), g("splitter", 10, 0.7, 3), g("camo", 12, 0.6, 5)],
    [g("boss", 1, 1), g("armored", 8, 0.8, 3)],
    [g("armored", 20, 0.45), g("regen", 14, 0.6, 3), g("shielded", 20, 0.4, 6)],
  ]),
  level2("m6", "The Salt King", 5, 3200, [], 28, { x: 1100, y: 300 }, [
    [g("armored", 12, 0.6), g("camo", 10, 0.6, 3)],
    [g("splitter", 10, 0.75), g("regen", 8, 0.8, 3)],
    [g("regen", 12, 0.6), g("shielded", 14, 0.5, 4)],
    [g("fast", 45, 0.18), g("armored", 15, 0.55, 3)],
    [g("regen", 16, 0.55), g("camo", 18, 0.5, 3), g("splitter", 12, 0.65, 5)],
    [g("boss", 1, 1), g("armored", 18, 0.5, 3), g("regen", 14, 0.6, 5)],
  ]),
  ...generatedChapter(CHAPTERS[0]),
  ...generatedChapter(CHAPTERS[1]),
  ...generatedChapter(CHAPTERS[2]),
  ...generatedChapter(CHAPTERS[3]),
];

export const ENDLESS: LevelDef = {
  id: "endless",
  name: "Endless",
  area: AREAS[0],
  mapIndex: 0,
  waves: ROUNDS,
  startWater: START_WATER,
  startHull: START_HULL,
  introduces: [],
  maxCodeLines: 0,
  endless: true,
  node: { x: 0, y: 0 },
  chapter: 1,
  hpMul: 1,
};

export const PRACTICE_ID = "practice";
const PRACTICE_WATER = 100_000;
const PRACTICE_INTERVAL = 1.0;

/** A one-wave sandbox level: the wave repeats each time it is started. */
export function practiceLevel(enemies: readonly { type: EnemyType; count: number }[]): LevelDef {
  const wave = enemies.filter((e) => e.count > 0).map((e, i) => g(e.type, e.count, PRACTICE_INTERVAL, i * PRACTICE_INTERVAL / 2));
  return { ...ENDLESS, id: PRACTICE_ID, name: "Practice", waves: [wave], startWater: PRACTICE_WATER, endless: false };
}

export function levelMap(level: LevelDef): MapDef {
  return level.map ?? MAPS[level.mapIndex];
}

const DAILY_PREFIX = "daily-";
const DAILY_WAVES = 15;
const DAILY_WATER = 1200;

/** Local date as YYYYMMDD: everyone playing on the same day gets the same map. */
export function dailyKey(date = new Date()): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

/** Daily challenge: a generated map and the first endless waves, new every day. */
export function dailyLevel(key = dailyKey()): LevelDef {
  const map = generateMap(Number(key));
  return {
    ...ENDLESS,
    id: DAILY_PREFIX + key,
    name: `Daily · ${map.name}`,
    waves: ROUNDS.slice(0, DAILY_WAVES),
    startWater: DAILY_WATER,
    endless: false,
    maxCodeLines: 20,
    map,
  };
}

export function isDaily(level: LevelDef): boolean {
  return level.id.startsWith(DAILY_PREFIX);
}

export function levelById(id: string): LevelDef | undefined {
  if (id === PRACTICE_ID) return practiceLevel([]);
  if (id.startsWith(DAILY_PREFIX) && /^\d{8}$/.test(id.slice(DAILY_PREFIX.length))) return dailyLevel(id.slice(DAILY_PREFIX.length));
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

/** Chapter whose level hands out this turret, or null if no chapter does yet. */
export function turretChapter(type: TurretType): number | null {
  const key = TURRETS[type].unlock;
  if (!key) return 1;
  return levelIntroducing(key)?.chapter ?? null;
}

/** Turrets some chapter hands out; the rest are built but wait for a later chapter and stay out of menus. */
export const RELEASED_TURRETS: readonly TurretType[] = TURRET_TYPES.filter((t) => turretChapter(t) !== null);
