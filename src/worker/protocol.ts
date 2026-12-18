import type { DecisionRequest, LogLine, ValidationError } from "../brain/brain";
import type { ErrorPause, GameEvent, Phase } from "../sim/world";
import type { SaveState } from "../sim/save";
import type { Tiers } from "../data/towers";
import type { EnemyType, TurretType, UnlockKey } from "../shared/codes";

export type Speed = 1 | 2 | 3;

export type ToWorker =
  | { type: "init"; watchdog: SharedArrayBuffer | null; pyodideUrl: string }
  | { type: "frame"; dt: number }
  | { type: "place"; turretType: TurretType; x: number; y: number }
  | { type: "upgrade"; id: number; path: 0 | 1 }
  | { type: "move"; id: number; x: number; y: number }
  | { type: "aim"; id: number; angle: number }
  | { type: "upgradeCpu"; id: number }
  | { type: "upgradeCooling"; id: number }
  | { type: "sell"; id: number }
  | { type: "startWave" }
  | { type: "resume" }
  | { type: "stress" }
  | { type: "startLevel"; levelId: string; setup: LevelSetup }
  | { type: "load"; state: SaveState; setup: LevelSetup }
  | { type: "startPractice"; config: PracticeConfig; setup: LevelSetup }
  | { type: "setPaused"; paused: boolean }
  | { type: "stepTick" }
  | { type: "inspect"; reqId: number; id: number }
  | { type: "setSpeed"; speed: Speed }
  | { type: "setAutoStart"; on: boolean }
  | { type: "validate"; reqId: number; source: string; id: number }
  | { type: "deploy"; reqId: number; id: number; source: string }
  | { type: "getCode"; reqId: number; id: number };

export interface LevelSetup {
  unlocks: UnlockKey[];
  starterCode: Partial<Record<TurretType, string>>;
  /** Highest buyable tier per path, from the workshop. */
  tierUnlocks: Record<TurretType, Tiers>;
}

export interface PracticeConfig {
  turretType: TurretType;
  tiers: Tiers;
  enemies: { type: EnemyType; count: number; camo?: boolean }[];
}

export type TurretState = "idle" | "scan" | "fire" | "wait" | "stall" | "overheat";

export interface TurretView {
  id: number; type: TurretType; x: number; y: number; angle: number; home: number; width: number; range: number;
  heat: number; tiers: Tiers; cpuLevel: number; cpuBudget: number; coolLevel: number; state: TurretState;
  lastDecision: string; lastOps: number; totalSpent: number; sellValue: number; queued: boolean;
  /** Damage per second over the current (or last) wave. */
  dps: number; abilityReady: boolean;
}

export interface Snapshot {
  levelId: string; totalWaves: number; endless: boolean;
  tierUnlocks: Record<TurretType, Tiers>;
  water: number; hull: number; wave: number; phase: Phase; speed: Speed; autoStart: boolean; won: boolean;
  errorPause: ErrorPause | null;
  unlocks: UnlockKey[]; turrets: TurretView[];
  enemyCount: number; projectileCount: number; effectCount: number;
  simMs: number;
  practice: boolean; paused: boolean; tick: number;
}

export const ENEMY_STRIDE = 7;
export const PROJECTILE_STRIDE = 4;
export const EFFECT_STRIDE = 5;
export const ENEMY_FLAG = { shield: 1, frozen: 2, slowed: 4, camo: 8, marked: 16, pinged: 32, designated: 64, camoSkin: 128 } as const;
export const PROJECTILE_KINDS = ["bullet", "shell", "frost", "missile", "barricade"] as const;
export const EFFECT_KINDS = ["tracer", "explosion", "impact", "muzzle", "damage", "reward"] as const;

export type FromWorker =
  | { type: "progress"; text: string }
  | { type: "ready"; watchdog: boolean }
  | { type: "snapshot"; snap: Snapshot; enemies: Float32Array; projectiles: Float32Array; effects: Float32Array }
  | { type: "commandResult"; command: ToWorker["type"]; ok: boolean; error?: string; turretId?: number }
  | { type: "validateResult"; reqId: number; errors: ValidationError[]; lines: number; tokens: number; cost: number }
  | { type: "deployResult"; reqId: number; ok: boolean; error?: string }
  | { type: "code"; reqId: number; source: string }
  | { type: "inspectResult"; reqId: number; tick: number; request: DecisionRequest | null }
  | { type: "logs"; lines: LogLine[] }
  | { type: "events"; events: GameEvent[] }
  | { type: "save"; state: SaveState | null }
  | { type: "fatal"; message: string };
