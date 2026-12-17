import type { UnlockKey } from "../shared/codes";

export interface UnlockDef {
  key: UnlockKey;
  name: string;
  description: string;
  /** Python snippet shown in the API reference. */
  example: string;
  /** Enemy/turret attribute names this unlock gives access to. */
  attributes: readonly string[];
  /** Game function names this unlock gives access to. */
  functions: readonly string[];
  /** Keyword arguments of fire() this unlock gives access to. */
  fireKeywords: readonly string[];
}

export const UNLOCKS: readonly UnlockDef[] = [
  { key: "health", name: "Health Sensor", description: "Read enemy hit points.", example: "if e.hp > 5: ...", attributes: ["hp", "max_hp"], functions: [], fireKeywords: [] },
  { key: "traits", name: "Trait Scanner", description: "See enemy traits: armored, shielded, fast, splitter, camo, regen, boss.", example: "if Trait.armored in e.traits: ...", attributes: ["traits"], functions: [], fireKeywords: [] },
  { key: "tracking", name: "Tracking", description: "Enemy progress (0-1), speed (px/s) and distance to the turret (px).", example: "best = max(enemies, key=lambda e: e.progress)", attributes: ["progress", "speed", "distance"], functions: [], fireKeywords: [] },
  { key: "thermal", name: "Thermal Sensor", description: "Read turret heat (0-100) and cooling, and set fire rate with rate=.", example: "fire(e, rate=1.5)", attributes: ["heat", "cooling"], functions: [], fireKeywords: ["rate"] },
  { key: "memory", name: "Memory Module", description: "turret.memory is a dict that survives between calls.", example: 'turret.memory["shots"] = turret.memory.get("shots", 0) + 1', attributes: ["memory"], functions: [], fireKeywords: [] },
  { key: "radar", name: "Radar", description: "Camo enemies appear in enemies.", example: "# camo enemies are now visible", attributes: [], functions: [], fireKeywords: [] },
  { key: "missile", name: "Missile Pod", description: "A new turret: homing missiles you steer in flight with guide(missile, enemies).", example: "def guide(missile, enemies):\n    return fire(enemies[0])", attributes: [], functions: [], fireKeywords: [] },
  { key: "predictor", name: "Predictor", description: "predict(e, seconds) returns the (x, y) where e will be.", example: "return fire(predict(e, 0.5))", attributes: [], functions: ["predict"], fireKeywords: [] },
];

/** Always available without unlocks. */
export const BASE_ATTRIBUTES = ["id", "x", "y", "angle", "type", "level", "has", "fuel"] as const;
export const BASE_FUNCTIONS = ["fire", "fire_at", "wait", "scan", "print"] as const;
