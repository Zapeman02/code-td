import type { PyodideAPI } from "pyodide";
import type { PyProxy } from "pyodide/ffi";
import runtimeSource from "./python/runtime.py?raw";
import type {
  Action,
  Brain,
  Decision,
  DecisionRequest,
  LogLevel,
  LogLine,
  Point,
  ValidationError,
  ValidationResult,
} from "./brain";
import { TURRETS } from "../data/towers";
import { AMMO_TYPES, HOOK_IDS, SCAN_MODES, TURRET_TYPES } from "../shared/codes";
import type { UnlockKey } from "../shared/codes";

const HEADER = 11;
const ENEMY_FIELDS = 11;
const RESULT_FIELDS = 9;
/** Added to the scan mode code for counter-clockwise scans. */
const SCAN_CCW = 10;
const LOG_LEVELS: readonly LogLevel[] = ["info", "warn", "error"];
const FALLBACK_STALL = 1;

type PyFn = PyProxy & ((...args: unknown[]) => unknown);
type RawLog = [number, number, string];
type RawError = [number, number, string];

function isProxy(value: unknown): value is PyProxy {
  return typeof value === "object" && value !== null && "toJs" in value && "destroy" in value;
}

function toPlain(value: unknown): unknown {
  if (!isProxy(value)) return value;
  try {
    return value.toJs();
  } finally {
    value.destroy();
  }
}

function toErrors(raw: unknown): ValidationError[] {
  return (raw as RawError[]).map(([line, col, message]) => ({ line, col, message }));
}

export class PyBrain implements Brain {
  private readonly fns: Record<
    "reset" | "set_path" | "set_tiers" | "set_unlocks" | "install" | "set_budget" | "remove" | "validate" | "diff_tokens" | "decide",
    PyFn
  >;

  constructor(private readonly py: PyodideAPI) {
    const ns = py.toPy({});
    try {
      py.runPython(runtimeSource, { globals: ns });
      const get = (name: string): PyFn => ns.get(name) as PyFn;
      this.fns = {
        reset: get("reset"),
        set_path: get("set_path"),
        set_tiers: get("set_tiers"),
        set_unlocks: get("set_unlocks"),
        install: get("install"),
        set_budget: get("set_budget"),
        remove: get("remove"),
        validate: get("validate"),
        diff_tokens: get("diff_tokens"),
        decide: get("decide"),
      };
    } finally {
      ns.destroy();
    }
    this.fns.reset();
    this.setTiers();
  }

  private setTiers(): void {
    const table = Object.fromEntries(TURRET_TYPES.map((type) => [type, TURRETS[type].paths.map((p) => p.tiers.map((t) => t.id))]));
    const proxy = this.py.toPy(table);
    try {
      this.fns.set_tiers(proxy);
    } finally {
      proxy.destroy();
    }
  }

  private interrupt: Int32Array | null = null;
  private busy: Int32Array | null = null;

  setInterruptBuffer(buffer: Int32Array): void {
    this.py.setInterruptBuffer(buffer);
  }

  setWatchdog(shared: SharedArrayBuffer): void {
    this.interrupt = new Int32Array(shared, 0, 1);
    this.busy = new Int32Array(shared, 4, 1);
    this.py.setInterruptBuffer(this.interrupt);
  }

  private enter(): void {
    if (!this.interrupt || !this.busy) return;
    Atomics.store(this.interrupt, 0, 0);
    Atomics.store(this.busy, 0, Date.now() % 1_000_000_000 || 1);
  }

  private leave(): void {
    if (!this.interrupt || !this.busy) return;
    Atomics.store(this.busy, 0, 0);
    Atomics.store(this.interrupt, 0, 0);
  }

  setPath(points: readonly Point[]): void {
    const flat: number[] = [];
    for (const p of points) flat.push(p.x, p.y);
    this.fns.set_path(flat);
  }

  setUnlocks(unlocks: ReadonlySet<UnlockKey>): void {
    this.fns.set_unlocks([...unlocks]);
  }

  install(turretId: number, source: string, cpuBudget: number): ValidationError[] {
    this.enter();
    try {
      return toErrors(toPlain(this.fns.install(turretId, source, cpuBudget)));
    } finally {
      this.leave();
    }
  }

  setCpuBudget(turretId: number, cpuBudget: number): void {
    this.fns.set_budget(turretId, cpuBudget);
  }

  remove(turretId: number): void {
    this.fns.remove(turretId);
  }

  validate(source: string): ValidationResult {
    const [errors, lines] = toPlain(this.fns.validate(source)) as [unknown, number];
    return { errors: toErrors(errors), lines };
  }

  diffTokens(oldSource: string, newSource: string): number {
    return Number(this.fns.diff_tokens(oldSource, newSource));
  }

  decide(requests: readonly DecisionRequest[]): { decisions: Decision[]; logs: LogLine[] } {
    if (requests.length === 0) return { decisions: [], logs: [] };
    const buffer = encode(requests);
    this.enter();
    try {
      const raw = toPlain(this.fns.decide(buffer, requests.length)) as [number[], RawLog[]];
      return decode(raw[0], raw[1]);
    } catch {
      return {
        decisions: requests.map((r) => ({
          turretId: r.turretId,
          action: { kind: "error", stall: FALLBACK_STALL },
          hook: r.hook,
          ops: 0,
        })),
        logs: requests.map((r) => ({ turretId: r.turretId, level: "error", text: "Execution timeout" })),
      };
    } finally {
      this.leave();
    }
  }
}

function encode(requests: readonly DecisionRequest[]): Float64Array {
  let length = 0;
  for (const r of requests) length += HEADER + r.enemies.length * ENEMY_FIELDS;
  const buf = new Float64Array(length);
  let i = 0;
  for (const r of requests) {
    buf[i++] = r.turretId;
    buf[i++] = r.x;
    buf[i++] = r.y;
    buf[i++] = r.angle;
    buf[i++] = r.missile ? r.missile.fuel : r.heat;
    buf[i++] = r.missile ? r.missile.id : r.cooling;
    buf[i++] = r.tiers[0];
    buf[i++] = r.tiers[1];
    buf[i++] = TURRET_TYPES.indexOf(r.type);
    buf[i++] = r.hook ? HOOK_IDS.indexOf(r.hook) + 1 : 0;
    buf[i++] = r.enemies.length;
    for (const e of r.enemies) {
      buf[i++] = e.id;
      buf[i++] = e.hp;
      buf[i++] = e.maxHp;
      buf[i++] = e.traits;
      buf[i++] = e.progress;
      buf[i++] = e.speed;
      buf[i++] = e.distance;
      buf[i++] = e.pathDist;
      buf[i++] = e.x;
      buf[i++] = e.y;
      buf[i++] = e.maxSpeed;
    }
  }
  return buf;
}

function decodeAction(r: number[], o: number): Action {
  const [p1, p2, p3, p4, p5] = [r[o + 2], r[o + 3], r[o + 4], r[o + 5], r[o + 6]];
  switch (r[o + 1]) {
    case 1:
      return { kind: "fire", target: { enemyId: p1 }, ammo: AMMO_TYPES[p2] ?? "normal", rate: p3 };
    case 2:
      return { kind: "fire", target: { x: p1, y: p2 }, ammo: AMMO_TYPES[p3] ?? "normal", rate: p4 };
    case 3:
      return { kind: "wait", seconds: p1 };
    case 4:
      return { kind: "scan", mode: SCAN_MODES[p1 % SCAN_CCW] ?? "spin", width: p2, angle: p3, left: p4, right: p5, clockwise: p1 < SCAN_CCW };
    case 5:
      return { kind: "default" };
    default:
      return { kind: "error", stall: p1 };
  }
}

function decode(results: number[], rawLogs: RawLog[]): { decisions: Decision[]; logs: LogLine[] } {
  const decisions: Decision[] = [];
  for (let o = 0; o + RESULT_FIELDS <= results.length; o += RESULT_FIELDS) {
    const hook = results[o + 8];
    decisions.push({ turretId: results[o], action: decodeAction(results, o), hook: hook > 0 ? HOOK_IDS[hook - 1] ?? null : null, ops: results[o + 7] });
  }
  const logs = rawLogs.map(([turretId, level, text]) => ({
    turretId,
    level: LOG_LEVELS[level] ?? "error",
    text,
  }));
  return { decisions, logs };
}
