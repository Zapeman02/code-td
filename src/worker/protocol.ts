import type { LogLine, ValidationError } from "../brain/brain";
import type { ErrorPause, GameEvent, Phase } from "../sim/world";
import type { SaveState } from "../sim/save";
import type { TurretType, UnlockKey } from "../shared/codes";

export type Speed = 1 | 2 | 3;

export type ToWorker =
  | { type: "init"; watchdog: SharedArrayBuffer | null }
  | { type: "frame"; dt: number }
  | { type: "place"; turretType: TurretType; x: number; y: number }
  | { type: "upgrade"; id: number }
  | { type: "upgradeCpu"; id: number }
  | { type: "upgradeCooling"; id: number }
  | { type: "sell"; id: number }
  | { type: "startWave" }
  | { type: "resume" }
  | { type: "stress" }
  | { type: "newGame" }
  | { type: "load"; state: SaveState }
  | { type: "setSpeed"; speed: Speed }
  | { type: "setAutoStart"; on: boolean }
  | { type: "buyUnlock"; key: UnlockKey }
  | { type: "validate"; reqId: number; source: string }
  | { type: "deploy"; reqId: number; id: number; source: string }
  | { type: "getCode"; reqId: number; id: number };

export type TurretState = "idle" | "scan" | "fire" | "wait" | "stall" | "overheat";

export interface TurretView {
  id: number; type: TurretType; x: number; y: number; angle: number; width: number; range: number;
  heat: number; level: number; cpuLevel: number; cpuBudget: number; coolLevel: number; state: TurretState;
  lastDecision: string; lastOps: number; totalSpent: number; sellValue: number; queued: boolean;
}

export interface Snapshot {
  water: number; hull: number; wave: number; phase: Phase; speed: Speed; autoStart: boolean; won: boolean;
  errorPause: ErrorPause | null;
  unlocks: UnlockKey[]; turrets: TurretView[];
  enemyCount: number; projectileCount: number; effectCount: number;
  simMs: number;
}

export const ENEMY_STRIDE = 7;
export const PROJECTILE_STRIDE = 4;
export const EFFECT_STRIDE = 5;
export const ENEMY_FLAG = { shield: 1, frozen: 2, slowed: 4, camo: 8 } as const;
export const PROJECTILE_KINDS = ["bullet", "shell", "frost"] as const;
export const EFFECT_KINDS = ["tracer", "explosion", "impact", "muzzle"] as const;

export type FromWorker =
  | { type: "progress"; text: string }
  | { type: "ready"; watchdog: boolean }
  | { type: "snapshot"; snap: Snapshot; enemies: Float32Array; projectiles: Float32Array; effects: Float32Array }
  | { type: "commandResult"; command: ToWorker["type"]; ok: boolean; error?: string; turretId?: number }
  | { type: "validateResult"; reqId: number; errors: ValidationError[]; lines: number; cost: number }
  | { type: "deployResult"; reqId: number; ok: boolean; error?: string }
  | { type: "code"; reqId: number; source: string }
  | { type: "logs"; lines: LogLine[] }
  | { type: "events"; events: GameEvent[] }
  | { type: "save"; state: SaveState | null }
  | { type: "fatal"; message: string };
