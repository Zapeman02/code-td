import type { Brain } from "../brain/brain";
import { COOLING_LEVELS, CPU_LEVELS } from "../data/towers";
import { migrateCode } from "../shared/migrateCode";
import { TURRET_TYPES, UNLOCK_KEYS, type TurretType, type UnlockKey } from "../shared/codes";
import { World } from "./world";

export const SAVE_VERSION = 1;

export interface SavedTurret {
  id: number;
  type: TurretType;
  x: number;
  y: number;
  angle: number;
  level: number;
  cpuLevel: number;
  coolLevel?: number;
  code: string;
  totalSpent: number;
}

export interface SaveState {
  version: number;
  water: number;
  hull: number;
  wave: number;
  won: boolean;
  autoStart: boolean;
  unlocks: UnlockKey[];
  turrets: SavedTurret[];
  savedAt: number;
}

export function serializeWorld(w: World): SaveState {
  return {
    version: SAVE_VERSION,
    water: w.water,
    hull: w.hull,
    wave: w.wave,
    won: w.won,
    autoStart: w.autoStart,
    unlocks: [...w.unlocks],
    turrets: w.turrets.map((t) => ({
      id: t.id,
      type: t.def.type,
      x: t.x,
      y: t.y,
      angle: t.angle,
      level: t.level,
      cpuLevel: t.cpuLevel,
      coolLevel: t.coolLevel,
      code: t.code,
      totalSpent: t.totalSpent,
    })),
    savedAt: Date.now(),
  };
}

export function restoreWorld(brain: Brain, state: SaveState): World {
  const w = new World(brain);
  w.water = state.water;
  w.hull = state.hull;
  w.wave = state.wave;
  w.won = state.won;
  w.autoStart = state.autoStart;
  for (const key of state.unlocks) w.unlocks.add(key);
  brain.setUnlocks(w.unlocks);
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
    isNum(t.level) &&
    Number.isInteger(t.level) &&
    t.level >= 0 &&
    t.level <= 3 &&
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
    isNum(s.water) &&
    isNum(s.hull) &&
    isNum(s.wave) &&
    typeof s.won === "boolean" &&
    typeof s.autoStart === "boolean" &&
    Array.isArray(s.unlocks) &&
    s.unlocks.every((u) => typeof u === "string" && (UNLOCK_KEYS as readonly string[]).includes(u)) &&
    Array.isArray(s.turrets) &&
    s.turrets.every(isSavedTurret) &&
    isNum(s.savedAt)
  );
}

