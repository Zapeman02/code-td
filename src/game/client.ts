import type { DecisionRequest, LogLine, ValidationError } from "../brain/brain";
import type { GameEvent } from "../sim/world";
import type { SaveState } from "../sim/save";
import type { FromWorker, LevelSetup, PracticeConfig, Snapshot, ToWorker } from "../worker/protocol";

type CommandMsg = Exclude<ToWorker, { reqId: number } | { type: "init" } | { type: "frame" }>;
type CommandResult = Extract<FromWorker, { type: "commandResult" }>;

const WATCHDOG_INTERVAL_MS = 10;
const WATCHDOG_LIMIT_MS = 50;
const SIGINT = 2;

export class GameClient {
  snapshot: Snapshot | null = null;
  enemies: Float32Array = new Float32Array(0);
  projectiles: Float32Array = new Float32Array(0);
  onReady?: (watchdog: boolean) => void;
  onProgress?: (text: string) => void;
  onFatal?: (message: string) => void;
  onSnapshot?: () => void;
  onEffects?: (effects: Float32Array) => void;
  onLogs?: (lines: LogLine[]) => void;
  onEvents?: (events: GameEvent[]) => void;
  onSave?: (state: SaveState | null) => void;
  onCommandResult?: (r: CommandResult) => void;
  onDeployed?: (id: number, source: string) => void;

  private worker: Worker | null = null;
  private watchdogTimer = 0;
  private rafId = 0;
  private ready = false;
  private inFlight = false;
  private lastTs = 0;
  private pendingDt = 0;
  private nextReqId = 1;
  private readonly pending = new Map<number, (value: never) => void>();

  start(): void {
    const worker = new Worker(new URL("../worker/gameWorker.ts", import.meta.url), { type: "module" });
    this.worker = worker;
    worker.onmessage = (ev: MessageEvent<FromWorker>) => this.handle(ev.data);
    worker.onerror = (ev) => this.onFatal?.(ev.message || "Worker crashed");

    let shared: SharedArrayBuffer | null = null;
    if (crossOriginIsolated && typeof SharedArrayBuffer !== "undefined") {
      shared = new SharedArrayBuffer(8);
      this.startWatchdog(shared);
    } else {
      console.warn("Watchdog disabled: not cross-origin isolated");
    }
    // Resolved against the page, so the game also runs from a sub-folder (itch.io).
    const pyodideUrl = new URL("pyodide/", document.baseURI).href;
    worker.postMessage({ type: "init", watchdog: shared, pyodideUrl } satisfies ToWorker);
    this.rafId = requestAnimationFrame(this.tick);
  }

  send(msg: CommandMsg): void {
    this.worker?.postMessage(msg);
  }

  startLevel(levelId: string, setup: LevelSetup): void {
    this.send({ type: "startLevel", levelId, setup });
  }

  load(state: SaveState, setup: LevelSetup): void {
    this.send({ type: "load", state, setup });
  }

  startPractice(config: PracticeConfig, setup: LevelSetup): void {
    this.send({ type: "startPractice", config, setup });
  }

  /** The turret and enemies as turret `id`'s code last saw them. */
  inspect(id: number): Promise<{ tick: number; request: DecisionRequest | null }> {
    return this.request((reqId) => ({ type: "inspect", reqId, id }));
  }

  /** Validates source and prices it as a deploy onto turret `id`. */
  validate(source: string, id: number): Promise<{ errors: ValidationError[]; lines: number; tokens: number; cost: number }> {
    return this.request((reqId) => ({ type: "validate", reqId, source, id }));
  }

  async deploy(id: number, source: string): Promise<{ ok: boolean; error?: string }> {
    const r = await this.request<{ ok: boolean; error?: string }>((reqId) => ({ type: "deploy", reqId, id, source }));
    if (r.ok) this.onDeployed?.(id, source);
    return r;
  }

  getCode(id: number): Promise<string> {
    return this.request<{ source: string }>((reqId) => ({ type: "getCode", reqId, id })).then((r) => r.source);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    clearInterval(this.watchdogTimer);
    this.worker?.terminate();
    this.worker = null;
    this.pending.clear();
  }

  private request<R>(build: (reqId: number) => ToWorker): Promise<R> {
    return new Promise<R>((resolve) => {
      const reqId = this.nextReqId++;
      this.pending.set(reqId, resolve as (value: never) => void);
      this.worker?.postMessage(build(reqId));
    });
  }

  private startWatchdog(shared: SharedArrayBuffer): void {
    const interrupt = new Int32Array(shared, 0, 1);
    const busy = new Int32Array(shared, 4, 1);
    this.watchdogTimer = window.setInterval(() => {
      const start = Atomics.load(busy, 0);
      if (start !== 0 && (Date.now() % 1_000_000_000) - start > WATCHDOG_LIMIT_MS) Atomics.store(interrupt, 0, SIGINT);
    }, WATCHDOG_INTERVAL_MS);
  }

  private tick = (ts: number): void => {
    this.rafId = requestAnimationFrame(this.tick);
    const dt = this.lastTs === 0 ? 0 : (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    this.pendingDt += dt;
    if (!this.ready || this.inFlight) return;
    this.inFlight = true;
    this.worker?.postMessage({ type: "frame", dt: this.pendingDt } satisfies ToWorker);
    this.pendingDt = 0;
  };

  private resolve(reqId: number, value: unknown): void {
    const fn = this.pending.get(reqId);
    if (!fn) return;
    this.pending.delete(reqId);
    fn(value as never);
  }

  private handle(msg: FromWorker): void {
    switch (msg.type) {
      case "progress":
        this.onProgress?.(msg.text);
        return;
      case "ready":
        this.ready = true;
        this.onReady?.(msg.watchdog);
        return;
      case "snapshot":
        this.inFlight = false;
        this.snapshot = msg.snap;
        this.enemies = msg.enemies;
        this.projectiles = msg.projectiles;
        if (msg.effects.length > 0) this.onEffects?.(msg.effects);
        this.onSnapshot?.();
        return;
      case "commandResult":
        this.onCommandResult?.(msg);
        return;
      case "validateResult":
        this.resolve(msg.reqId, { errors: msg.errors, lines: msg.lines, tokens: msg.tokens, cost: msg.cost });
        return;
      case "deployResult":
        this.resolve(msg.reqId, { ok: msg.ok, error: msg.error });
        return;
      case "code":
        this.resolve(msg.reqId, { source: msg.source });
        return;
      case "inspectResult":
        this.resolve(msg.reqId, { tick: msg.tick, request: msg.request });
        return;
      case "logs":
        this.onLogs?.(msg.lines);
        return;
      case "events":
        this.onEvents?.(msg.events);
        return;
      case "save":
        this.onSave?.(msg.state);
        return;
      case "fatal":
        this.onFatal?.(msg.message);
        return;
    }
  }
}
