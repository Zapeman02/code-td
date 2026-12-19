import type { Ammo, HookId, ScanMode, TurretType, UnlockKey } from "../shared/codes";

export interface Point {
  x: number;
  y: number;
}

/** An enemy as seen by one turret. `traits` is a bitmask (see TRAIT_BIT). */
export interface DecisionEnemy {
  id: number;
  hp: number;
  maxHp: number;
  traits: number;
  /** 0..1, share of the path completed. */
  progress: number;
  /** Current effective speed in px/s (after slow/freeze). */
  speed: number;
  /** Normal speed in px/s, without slows. */
  maxSpeed: number;
  /** Distance from the turret in px. */
  distance: number;
  /** Distance travelled along the path in px (used by predict()). */
  pathDist: number;
  x: number;
  y: number;
}

export interface DecisionRequest {
  turretId: number;
  type: TurretType;
  x: number;
  y: number;
  /** Degrees, 0 = right, 90 = down, normalized to [0, 360). */
  angle: number;
  /** Turret's home direction (degrees): scan() without angle= aims here. */
  home: number;
  /** Road point closest to the turret: turret.nearest_road. */
  road: Point;
  heat: number;
  /** Heat removed per second (COOLING upgrades). */
  cooling: number;
  /** Upgrade tier reached on each path. */
  tiers: readonly [number, number];
  /** Set: call on_<hook>(turret, enemies), or guide(missile, enemies), instead of action(). */
  hook: HookId | null;
  /** guide only: the missile being steered (x, y and angle above are the missile's). */
  missile?: { id: number; fuel: number };
  /** Visible enemies sorted by pathDist descending (first = closest to exit). Global abilities see the whole map. */
  enemies: DecisionEnemy[];
}

export type Action =
  | { kind: "fire"; target: { enemyId: number } | Point; ammo: Ammo; rate: number }
  | { kind: "wait"; seconds: number }
  | { kind: "scan"; mode: ScanMode; width: number; angle: number; left: number; right: number; clockwise?: boolean }
  | { kind: "error"; stall: number }
  /** Hooks only: the hook is missing or empty, run the ability's default. */
  | { kind: "default" };

export interface Decision {
  turretId: number;
  action: Action;
  /** The hook this decision answers, null for action(). */
  hook: HookId | null;
  /** CPU ops used by this call. */
  ops: number;
}

export type LogLevel = "info" | "warn" | "error";

export interface LogLine {
  turretId: number;
  level: LogLevel;
  text: string;
  /** Simulation tick the line was printed on. */
  tick?: number;
}

export interface ValidationError {
  line: number;
  col: number;
  message: string;
}

export interface ValidationResult {
  errors: ValidationError[];
  /** Lines that hold code (blank and comment-only lines are free). */
  lines: number;
}

/**
 * The sim talks to player code only through this interface.
 * Implementations: PyBrain (Pyodide) and FakeBrain (tests).
 * All methods are synchronous.
 */
export interface Brain {
  setPath(points: readonly Point[]): void;
  setUnlocks(unlocks: ReadonlySet<UnlockKey>): void;
  /** Compiles and installs code for a turret. Returns validation errors; installs only when there are none. */
  install(turretId: number, source: string, cpuBudget: number): ValidationError[];
  setCpuBudget(turretId: number, cpuBudget: number): void;
  remove(turretId: number): void;
  validate(source: string): ValidationResult;
  /** Tokens inserted or replaced going from oldSource to newSource (comments, blank lines and deletions are free). */
  diffTokens(oldSource: string, newSource: string): number;
  decide(requests: readonly DecisionRequest[]): { decisions: Decision[]; logs: LogLine[] };
}
