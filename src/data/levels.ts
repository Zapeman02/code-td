import { TURRET_TYPES, type EnemyType, type TurretType, type UnlockKey } from "../shared/codes";
import { TURRETS } from "./towers";
import { START_HULL, START_WATER } from "./economy";
import { MAP_STYLES, generateMap } from "./mapGen";
import { MAPS, type MapDef, type MapTheme } from "./maps";
import { mulberry32 } from "../sim/freeplay";
import { ROUNDS, g, type SpawnGroup } from "./rounds";
import { enemyThreat, waveThreat } from "./threat";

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
  /** The boss level's extra enemy hit points, for chapters whose boss level comes out easy. */
  bossHpMul?: number;
  /** Levels (0-based) whose map or draw came out too hard: they get fewer enemies. */
  easier?: readonly number[];
  /** Share of groups that get camo on top of their own traits. */
  camo?: number;
}

const CHAPTERS: readonly ChapterSpec[] = [
  { chapter: 3, prefix: "a", theme: "ash", unlock: "purifier", names: ["Cinder Gate", "Soot Road", "Ember Run", "Black Drift", "Smoke Line", "The Ash Baron"],
    pool: ["basic", "fast", "shielded", "splitter", "armored"], startWater: 2000, size: 1.1, hpMul: 1.6 },
  { chapter: 4, prefix: "r", theme: "rust", unlock: "missile", names: ["Red Mouth", "Oxide Pass", "Scrap Gulch", "Iron Teeth", "Rust Falls", "The Scrap Tyrant"],
    pool: ["basic", "fast", "splitter", "shielded", "regen"], startWater: 2200, size: 1.2, hpMul: 2.1, bossHpMul: 1.1, easier: [2] },
  { chapter: 5, prefix: "g", theme: "glass", unlock: "radar_dish", names: ["Shard Field", "Mirror Flats", "Prism Road", "Glare Basin", "Crystal Wash", "The Glass Ghost"],
    pool: ["fast", "runner", "regen", "runner", "armored"], startWater: 2400, size: 1.2, hpMul: 2.45, bossHpMul: 1.6, easier: [0, 1, 3, 5], camo: 0.3 },
  { chapter: 6, prefix: "t", theme: "toxic", unlock: "spotter", names: ["Sludge Gate", "Bile Run", "Fume Pits", "Rot Basin", "Acid Line", "The Last Warlord"],
    pool: ["shielded", "splitter", "runner", "regen", "armored"], startWater: 2600, size: 1.2, hpMul: 2.5, bossHpMul: 1.2, easier: [0, 4, 5], camo: 0.3 },
];

/** Pools per level in a chapter: some levels leave little room to build. */
const CHAPTER_POOLS = [1, 2, 0, 3, 1, 2] as const;
/** Waves on an area's first level: area 1 eases in, later areas start longer. */
const FIRST_AREA_WAVES = 6;
const LATER_AREA_WAVES = 8;
/** Share of a level's first-wave threat added by every wave after it. */
const WAVE_GROWTH = 0.22;
/** Extra waves on an area's last (boss) level. */
const BOSS_LEVEL_WAVES = 2;

/** Every level in an area has one more wave than the one before it; the boss level gets extra. */
function waveCount(chapter: number, index: number, levelsInArea: number): number {
  const first = chapter === 1 ? FIRST_AREA_WAVES : LATER_AREA_WAVES;
  return first + index + (index === levelsInArea - 1 ? BOSS_LEVEL_WAVES : 0);
}
const EASIER = 0.75;
/** Seconds between the groups of one wave. */
const GROUP_GAP = 3;

/** Wave threat grows within a level and from level to level; the chapter's last level ends with a boss. */
function chapterWaves(spec: ChapterSpec, index: number): SpawnGroup[][] {
  const rnd = mulberry32(spec.chapter * 1000 + index * 37);
  // Its own stream, so adding camo never changes which enemies a level draws.
  const camoRnd = mulberry32(spec.chapter * 1000 + index * 37 + 1);
  const waves: SpawnGroup[][] = [];
  const total = waveCount(spec.chapter, index, CHAPTER_NODES.length);
  for (let w = 0; w < total; w++) {
    const scale = spec.size * (spec.easier?.includes(index) ? EASIER : 1) * (1 + 0.12 * index) * (1 + WAVE_GROWTH * w);
    const groups = w >= 4 ? 3 : 2;
    const wave: SpawnGroup[] = [];
    for (let k = 0; k < groups; k++) {
      const open = Math.min(spec.pool.length, 3 + Math.floor(w / 2));
      const enemy = spec.pool[Math.floor(rnd() * open)];
      const camo = camoRnd() < (spec.camo ?? 0);
      const count = Math.max(2, Math.round((GROUP_THREAT * scale) / enemyThreat(enemy, 1, camo)));
      wave.push(g(enemy, count, Math.max(0.15, BASE_INTERVAL[enemy] / (1 + 0.12 * w)), k * GROUP_GAP, camo));
    }
    waves.push(wave);
  }
  if (index === CHAPTER_NODES.length - 1) waves[total - 1].unshift(g("boss", 1, 1));
  return waves;
}

/** Area 2 was built around the Missile Pod; with the Barricade Layer there instead it fields fewer enemies. */
const AREA_2_COUNT_MUL = 0.8;

/** Each added wave of a hand-written level is this much tougher than the one before. */
const EXTRA_WAVE_GROWTH = 1.12;

/**
 * Lengthens a hand-written level to `total` waves with waves drawn from its own enemies.
 * A boss in the last wave stays in the last wave.
 */
function extendWaves(waves: readonly (readonly SpawnGroup[])[], total: number, seed: number): (readonly SpawnGroup[])[] {
  const rnd = mulberry32(seed);
  const bossWave = waves[waves.length - 1].some((gr) => gr.enemy === "boss") ? waves[waves.length - 1] : null;
  const out = bossWave ? waves.slice(0, -1) : [...waves];
  // Added waves never carry camo, so camo stays a small part of early areas.
  const pool = [...new Set(waves.flat().map((gr) => gr.enemy))].filter((e) => e !== "boss");
  const groupsFor = (threat: number, groups: number, w: number): SpawnGroup[] =>
    Array.from({ length: groups }, (_, k) => {
      const enemy = pool[Math.floor(rnd() * pool.length)];
      const count = Math.max(2, Math.ceil(threat / groups / enemyThreat(enemy)));
      return g(enemy, count, Math.max(0.15, BASE_INTERVAL[enemy] / (1 + 0.05 * w)), k * GROUP_GAP);
    });
  const fill = total - (bossWave ? 1 : 0);
  while (out.length < fill) out.push(groupsFor(waveThreat(out[out.length - 1]) * EXTRA_WAVE_GROWTH, out.length >= 6 ? 3 : 2, out.length));
  if (bossWave) {
    const boss = bossWave.filter((gr) => gr.enemy === "boss");
    const escort = waveThreat(out[out.length - 1]) * EXTRA_WAVE_GROWTH - waveThreat(boss);
    out.push(waves.length === total ? bossWave : [...boss, ...groupsFor(Math.max(escort, 0), 2, out.length).map((gr) => ({ ...gr, delay: gr.delay + GROUP_GAP }))]);
  }
  return out;
}

/** Hand-written levels of one area, lengthened to the area's wave counts; `countMul` scales every group but bosses. */
function lengthened(levels: LevelDef[], countMul = 1): LevelDef[] {
  const scale = (waves: LevelDef["waves"]) => waves.map((w) => w.map((gr) => (gr.enemy === "boss" ? gr : { ...gr, count: Math.max(1, Math.round(gr.count * countMul)) })));
  return levels.map((l, i) => ({ ...l, waves: extendWaves(scale(l.waves), waveCount(l.chapter, i, levels.length), l.chapter * 1000 + i * 37 + 2) }));
}

/** Threat of one group at scale 1: tough enemies come fewer, so every draw weighs the same. */
const GROUP_THREAT = 60;
/** Seconds between spawns: tough enemies come slower. */
const BASE_INTERVAL: Record<EnemyType, number> = { basic: 0.4, fast: 0.35, armored: 0.8, shielded: 0.6, splitter: 0.9, runner: 0.6, regen: 0.9, boss: 4 };

function generatedChapter(spec: ChapterSpec): LevelDef[] {
  const make = levelIn(spec.chapter);
  return spec.names.map((name, i) => ({
    ...make(`${spec.prefix}${i + 1}`, name, 0, spec.startWater + i * 100, i === 0 ? [spec.unlock] : [], 22 + i * 2, CHAPTER_NODES[i], chapterWaves(spec, i)),
    map: generateMap(spec.chapter * 100 + i * 7 + 3, { theme: spec.theme, style: MAP_STYLES[(i + spec.chapter) % MAP_STYLES.length], pools: CHAPTER_POOLS[i] }),
    hpMul: spec.hpMul * (i === spec.names.length - 1 ? (spec.bossHpMul ?? 1) : 1),
  }));
}

const level = levelIn(1);
const level2 = levelIn(2);

export const LEVELS: readonly LevelDef[] = [
  ...lengthened([
  { ...level("l1", "First Light", 0, 550, [], 6, { x: 470, y: 610 }, [
    [g("basic", 8, 1.0)],
    [g("basic", 12, 0.8)],
    [g("basic", 10, 0.8), g("fast", 3, 1.0, 5)],
    [g("basic", 16, 0.6), g("fast", 5, 0.8, 4)],
    [g("fast", 10, 0.6), g("basic", 14, 0.5, 3)],
  ]), hpMul: 1.1 },
  level("l2", "Scav Run", 1, 550, ["health"], 8, { x: 610, y: 500 }, [
    [g("basic", 12, 0.8)],
    [g("fast", 8, 0.8), g("basic", 10, 0.6, 3)],
    [g("basic", 20, 0.5), g("fast", 8, 0.7, 4)],
    [g("fast", 30, 0.3)],
    [g("basic", 25, 0.4), g("fast", 12, 0.5, 4)],
  ]),
  level("l3", "Iron Column", 2, 650, ["traits"], 10, { x: 760, y: 590 }, [
    [g("basic", 15, 0.6), g("armored", 2, 2.0, 4)],
    [g("armored", 4, 1.5), g("fast", 10, 0.6, 3)],
    [g("basic", 25, 0.4), g("armored", 5, 1.2, 5)],
    [g("armored", 8, 1.0), g("fast", 15, 0.4, 3)],
    [g("armored", 12, 0.8), g("basic", 25, 0.35, 2)],
    [g("armored", 15, 0.6), g("fast", 20, 0.3, 4)],
  ]),
  level("l4", "Hot Barrels", 0, 700, ["thermal"], 12, { x: 870, y: 450 }, [
    [g("basic", 30, 0.35)],
    [g("fast", 25, 0.3), g("armored", 4, 1.2, 3)],
    [g("basic", 40, 0.25), g("fast", 15, 0.4, 5)],
    [g("armored", 12, 0.7), g("fast", 30, 0.25, 2)],
    [g("basic", 50, 0.2), g("armored", 12, 0.6, 4)],
    [g("fast", 50, 0.15), g("armored", 15, 0.5, 3)],
  ]),
  level("l5", "Shield Wall", 3, 800, ["tracking"], 14, { x: 1030, y: 520 }, [
    [g("shielded", 8, 0.9), g("basic", 15, 0.5, 2)],
    [g("shielded", 12, 0.7), g("fast", 15, 0.4, 3)],
    [g("shielded", 15, 0.6), g("armored", 8, 1.0, 4)],
    [g("armored", 12, 0.7), g("shielded", 15, 0.5, 3)],
    [g("shielded", 35, 0.35), g("fast", 30, 0.3, 4)],
    [g("shielded", 30, 0.35), g("armored", 15, 0.6, 3)],
  ]),
  level("l6", "Convoy", 1, 1200, ["memory"], 16, { x: 1150, y: 380 }, [
    [g("splitter", 4, 1.4), g("basic", 12, 0.5, 2)],
    [g("splitter", 6, 1.1), g("fast", 10, 0.5, 4)],
    [g("armored", 8, 0.9), g("splitter", 6, 1.0, 4)],
    [g("splitter", 11, 0.8), g("shielded", 12, 0.6, 3)],
    [g("splitter", 14, 0.7), g("armored", 10, 0.7, 3)],
    [g("splitter", 18, 0.6), g("fast", 25, 0.3, 2), g("shielded", 12, 0.5, 5)],
  ]),
  level("l7", "Ghost Dunes", 2, 1250, [], 18, { x: 990, y: 270 }, [
    [g("runner", 3, 1.1, 0, true), g("basic", 15, 0.5, 2)],
    [g("runner", 4, 0.9, 0, true), g("shielded", 10, 0.6, 3)],
    [g("fast", 25, 0.3), g("runner", 4, 0.9, 4, true)],
    [g("runner", 5, 0.8, 0, true), g("splitter", 9, 0.8, 3)],
    [g("runner", 7, 0.7, 0, true), g("armored", 13, 0.6, 3)],
    [g("runner", 8, 0.6, 0, true), g("splitter", 13, 0.6, 2), g("shielded", 16, 0.5, 5)],
  ]),
  level("l8", "The Warlord", 3, 2000, ["predictor"], 20, { x: 1150, y: 160 }, [
    [g("regen", 6, 1.3), g("armored", 6, 0.8, 3)],
    [g("regen", 6, 1.1), g("splitter", 6, 0.9, 3), g("runner", 3, 0.8, 6, true)],
    [g("shielded", 20, 0.4), g("regen", 8, 0.9, 4)],
    [g("splitter", 15, 0.6), g("runner", 5, 0.7, 3, true)],
    [g("regen", 15, 0.7), g("armored", 11, 0.5, 3), g("fast", 30, 0.2, 6)],
    [g("boss", 1, 1), g("armored", 8, 0.7, 3)],
  ]),
  ]),
  ...lengthened([
  level2("m1", "Salt Gate", 4, 2000, ["barricade"], 22, { x: 470, y: 610 }, [
    [g("armored", 10, 0.8), g("fast", 20, 0.3, 3)],
    [g("splitter", 10, 0.8), g("shielded", 15, 0.5, 4)],
    [g("regen", 14, 0.7), g("runner", 10, 0.55, 3, true)],
    [g("fast", 50, 0.15), g("regen", 14, 0.6, 3)],
    [g("armored", 20, 0.5), g("splitter", 12, 0.6, 4)],
    [g("armored", 25, 0.4), g("shielded", 25, 0.35, 3), g("runner", 10, 0.5, 6, true)],
  ]),
  { ...level2("m2", "Brine Run", 5, 2200, [], 22, { x: 610, y: 470 }, [
    [g("basic", 30, 0.3), g("fast", 12, 0.4, 4)],
    [g("runner", 13, 0.5, 0, true), g("fast", 20, 0.3, 3)],
    [g("splitter", 6, 1.0), g("regen", 4, 1.2, 4)],
    [g("shielded", 14, 0.55), g("armored", 6, 0.9, 4)],
    [g("splitter", 8, 0.9), g("shielded", 16, 0.45, 3), g("regen", 4, 1.1, 6)],
    [g("regen", 10, 0.8), g("armored", 12, 0.6, 3)],
  ]), hpMul: 1.1 },
  level2("m3", "Crust Line", 6, 2000, [], 24, { x: 770, y: 600 }, [
    [g("splitter", 8, 0.8), g("basic", 20, 0.35, 3)],
    [g("fast", 35, 0.2), g("splitter", 6, 0.8, 4)],
    [g("splitter", 14, 0.6), g("regen", 6, 0.9, 3)],
    [g("armored", 12, 0.7), g("splitter", 8, 0.7, 4)],
    [g("shielded", 28, 0.35), g("splitter", 12, 0.55, 3)],
    [g("splitter", 18, 0.5), g("armored", 15, 0.55, 3), g("fast", 25, 0.2, 6)],
  ]),
  { ...level2("m4", "White Out", 4, 2200, [], 24, { x: 900, y: 440 }, [
    [g("runner", 10, 0.6, 0, true), g("basic", 25, 0.3, 3)],
    [g("runner", 13, 0.5, 0, true), g("shielded", 15, 0.5, 4)],
    [g("regen", 14, 0.6), g("runner", 17, 0.35, 3, true)],
    [g("runner", 17, 0.4, 0, true), g("armored", 12, 0.6, 3)],
    [g("runner", 23, 0.3, 0, true), g("splitter", 14, 0.5, 3)],
    [g("runner", 30, 0.25, 0, true), g("armored", 20, 0.4, 3), g("regen", 14, 0.6, 6)],
  ]), hpMul: 1.2 },
  level2("m5", "Reed Hunt", 6, 2400, [], 26, { x: 1060, y: 560 }, [
    [g("regen", 6, 1.1), g("armored", 6, 0.9, 3)],
    [g("regen", 10, 0.8), g("shielded", 16, 0.45, 3)],
    [g("armored", 14, 0.65), g("fast", 20, 0.3, 4)],
    [g("regen", 14, 0.6), g("splitter", 10, 0.7, 3), g("runner", 8, 0.6, 5, true)],
    [g("boss", 1, 1), g("armored", 8, 0.8, 3)],
    [g("armored", 20, 0.45), g("regen", 14, 0.6, 3), g("shielded", 20, 0.4, 6)],
  ]),
  { ...level2("m6", "The Salt King", 5, 3200, [], 28, { x: 1100, y: 300 }, [
    [g("armored", 12, 0.6), g("runner", 4, 0.6, 3, true)],
    [g("splitter", 10, 0.75), g("regen", 8, 0.8, 3)],
    [g("regen", 12, 0.6), g("shielded", 14, 0.5, 4)],
    [g("fast", 45, 0.18), g("armored", 15, 0.55, 3)],
    [g("regen", 16, 0.55), g("runner", 12, 0.5, 3, true), g("splitter", 12, 0.65, 5)],
    [g("boss", 1, 1), g("armored", 18, 0.5, 3), g("regen", 14, 0.6, 5)],
  ]), hpMul: 1.55 },
  ], AREA_2_COUNT_MUL),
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
export function practiceLevel(enemies: readonly { type: EnemyType; count: number; camo?: boolean }[]): LevelDef {
  const wave = enemies.filter((e) => e.count > 0).map((e, i) => g(e.type, e.count, PRACTICE_INTERVAL, i * PRACTICE_INTERVAL / 2, e.camo));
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

/** Enemies a daily draws from, in the order its waves open them up. */
const DAILY_POOL: readonly EnemyType[] = ["basic", "fast", "armored", "shielded", "splitter", "runner", "regen"];
const DAILY_RUNNER_CAMO = 0.5;
/** Other groups can come in camo from this wave (0-based) on. */
const DAILY_CAMO_FROM = 8;
const DAILY_CAMO = 0.15;
/** Each daily wave is at least this much tougher than the one before. */
const DAILY_MIN_GROWTH = 1.08;

/**
 * Waves drawn from the day's seed: as tough as endless's first waves, but a different mix every day.
 * Exported for tests.
 */
export function dailyWaves(seed: number): SpawnGroup[][] {
  const rnd = mulberry32(seed * 7 + 1);
  const waves: SpawnGroup[][] = [];
  let prev = 0;
  for (let w = 0; w < DAILY_WAVES; w++) {
    const target = Math.max(waveThreat(ROUNDS[w]), prev * DAILY_MIN_GROWTH);
    const groups = 1 + Math.floor(w / 5);
    const open = Math.min(DAILY_POOL.length, 2 + Math.floor(w / 2));
    const wave = Array.from({ length: groups }, (_, k) => {
      const enemy = DAILY_POOL[Math.floor(rnd() * open)];
      const camo = rnd() < (enemy === "runner" ? DAILY_RUNNER_CAMO : w >= DAILY_CAMO_FROM ? DAILY_CAMO : 0);
      const count = Math.max(2, Math.ceil(target / groups / enemyThreat(enemy, 1, camo)));
      return g(enemy, count, Math.max(0.15, BASE_INTERVAL[enemy] / (1 + 0.05 * w)), k * GROUP_GAP, camo);
    });
    prev = waveThreat(wave);
    waves.push(wave);
  }
  return waves;
}

/** Daily challenge: a map and waves generated from the date, new every day. */
export function dailyLevel(key = dailyKey()): LevelDef {
  const map = generateMap(Number(key));
  return {
    ...ENDLESS,
    id: DAILY_PREFIX + key,
    name: `Daily · ${map.name}`,
    waves: dailyWaves(Number(key)),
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

const hasCamo = (level: LevelDef): boolean => level.waves.some((w) => w.some((grp) => grp.camo));

/** True on the first campaign level with camo enemies. */
export function introducesCamo(level: LevelDef): boolean {
  const i = LEVELS.indexOf(level);
  return i >= 0 && hasCamo(level) && !LEVELS.slice(0, i).some(hasCamo);
}

/** Chapter whose level hands out this turret, or null if no chapter does yet. */
export function turretChapter(type: TurretType): number | null {
  const key = TURRETS[type].unlock;
  if (!key) return 1;
  return levelIntroducing(key)?.chapter ?? null;
}

/** Turrets some chapter hands out, in chapter order; the rest are built but wait for a later chapter and stay out of menus. */
export const RELEASED_TURRETS: readonly TurretType[] = TURRET_TYPES.filter((t) => turretChapter(t) !== null).sort((a, b) => turretChapter(a)! - turretChapter(b)!);
