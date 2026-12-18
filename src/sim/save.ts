import type { Brain } from "../brain/brain";
import { COOLING_LEVELS, CPU_LEVELS, CROSSPATH_CAP, MAX_TIER, type Tiers } from "../data/towers";
import { migrateCode } from "../shared/migrateCode";
import { levelById } from "../data/levels";
import { TURRET_TYPES, type TurretType, type UnlockKey } from "../shared/codes";
import { World } from "./world";

export const SAVE_VERSION = 3;

export interface SavedTurret {
  id: number;
  type: TurretType;
  x: number;
  y: number;
  angle: number;
  home?: number;
  tiers: Tiers;
  cpuLevel: number;
  coolLevel?: number;
  code: string;
  totalSpent: number;
}

export interface SaveState {
  version: number;
  levelId: string;
  water: number;
  leaks: number;
  hull: number;
  wave: number;
  won: boolean;
  autoStart: boolean;
  turrets: SavedTurret[];
  savedAt: number;
}

export function serializeWorld(w: World): SaveState {
  return {
    version: SAVE_VERSION,
    levelId: w.level.id,
    water: w.water,
    leaks: w.leaks,
    hull: w.hull,
    wave: w.wave,
    won: w.won,
    autoStart: w.autoStart,
    turrets: w.turrets.map((t) => ({
      id: t.id,
      type: t.def.type,
      x: t.x,
      y: t.y,
      angle: t.angle,
      home: t.home,
      tiers: t.tiers,
      cpuLevel: t.cpuLevel,
      coolLevel: t.coolLevel,
      code: t.code,
      totalSpent: t.totalSpent,
    })),
    savedAt: Date.now(),
  };
}

const isTier = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_TIER;

function isTiers(v: unknown): v is Tiers {
  return Array.isArray(v) && v.length === 2 && v.every(isTier) && Math.min(v[0], v[1]) <= CROSSPATH_CAP;
}

export function restoreWorld(brain: Brain, state: SaveState, unlocks: Iterable<UnlockKey>): World {
  const level = levelById(state.levelId);
  if (!level) throw new Error(`Unknown level ${state.levelId}`);
  const w = new World(brain, level, unlocks);
  w.water = state.water;
  w.leaks = state.leaks;
  w.hull = state.hull;
  w.wave = state.wave;
  w.won = state.won;
  w.autoStart = state.autoStart;
  for (const t of state.turrets) w.restoreTurret({ ...t, code: migrateCode(t.code) });
  return w;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isSavedTurret(v: unknown): v is SavedTurret {
  if (typeof v !== "object" || v === null) return false;
  const t = v as Record<string, unknown>;
  return (
    isNum(t.id) &&
    typeof t.type === "string" &&
    (TURRET_TYPES as readonly string[]).includes(t.type) &&
    isNum(t.x) &&
    isNum(t.y) &&
    isNum(t.angle) &&
    (t.home === undefined || isNum(t.home)) &&
    isTiers(t.tiers) &&
    isNum(t.cpuLevel) &&
    Number.isInteger(t.cpuLevel) &&
    t.cpuLevel >= 0 &&
    t.cpuLevel < CPU_LEVELS.length &&
    (t.coolLevel === undefined || (isNum(t.coolLevel) && Number.isInteger(t.coolLevel) && t.coolLevel >= 0 && t.coolLevel < COOLING_LEVELS.length)) &&
    typeof t.code === "string" &&
    isNum(t.totalSpent)
  );
}

export function isSaveState(x: unknown): x is SaveState {
  if (typeof x !== "object" || x === null) return false;
  const s = x as Record<string, unknown>;
  return (
    s.version === SAVE_VERSION &&
    typeof s.levelId === "string" &&
    levelById(s.levelId) !== undefined &&
    isNum(s.water) &&
    isNum(s.leaks) &&
    isNum(s.hull) &&
    isNum(s.wave) &&
    typeof s.won === "boolean" &&
    typeof s.autoStart === "boolean" &&
    Array.isArray(s.turrets) &&
    s.turrets.every(isSavedTurret) &&
    isNum(s.savedAt)
  );
}

