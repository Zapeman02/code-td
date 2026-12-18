import type { PyodideAPI } from "pyodide";
import { PyBrain } from "../brain/pyBrain";
import { SELL_RATIO } from "../data/economy";
import { CPU_LEVELS } from "../data/towers";
import { ENDLESS, levelById, practiceLevel } from "../data/levels";
import { ENEMY_TYPES, TURRET_TYPES, UNLOCK_KEYS, type TurretType } from "../shared/codes";
import { DT } from "../sim/constants";
import { angleTo, distSq } from "../sim/geometry";
import { restoreWorld, serializeWorld } from "../sim/save";
import type { Brain } from "../brain/brain";
import { World, type CommandResult } from "../sim/world";
import type { Turret } from "../sim/turret";
import {
  EFFECT_KINDS,
  EFFECT_STRIDE,
  ENEMY_FLAG,
  ENEMY_STRIDE,
  PROJECTILE_KINDS,
  PROJECTILE_STRIDE,
  type FromWorker,
  type LevelSetup,
  type PracticeConfig,
  type Snapshot,
  type Speed,
  type ToWorker,
  type TurretState,
  type TurretView,
} from "./protocol";

const STRESS_TURRETS = 40;
const STRESS_WATER = 1_000_000;
const MAX_STEPS = 12;
const MAX_FRAME_DT = 0.1;
/** Where along the road the practice turret is put, as a share of its length. */
const PRACTICE_SPOT = 0.35;
const PRACTICE_GRID = 20;

let world: World | null = null;
let brain: Brain | null = null;
let speed: Speed = 1;
let paused = false;
let acc = 0;
let started = false;

function post(msg: FromWorker, transfer: Transferable[] = []): void {
  self.postMessage(msg, transfer);
}

function turretState(t: Turret): TurretState {
  if (t.overheatLeft > 0) return "overheat";
  if (t.stallLeft > 0) return "stall";
  switch (t.action.kind) {
    case "none":
      return "idle";
    case "error":
      return "stall";
    default:
      return t.action.kind;
  }
}

function turretView(t: Turret, waveElapsed: number): TurretView {
  return {
    id: t.id,
    type: t.def.type,
    x: t.x,
    y: t.y,
    angle: t.angle,
    home: t.home,
    width: t.width,
    range: t.range,
    heat: t.heat,
    tiers: t.tiers,
    cpuLevel: t.cpuLevel,
    cpuBudget: CPU_LEVELS[t.cpuLevel].budget,
    coolLevel: t.coolLevel,
    state: turretState(t),
    lastDecision: t.lastDecision,
    lastOps: t.lastOps,
    totalSpent: t.totalSpent,
    sellValue: Math.floor(t.totalSpent * SELL_RATIO),
    queued: t.queuedCode !== null,
    dps: waveElapsed > 0 ? t.damageDealt / waveElapsed : 0,
    abilityReady: t.stats.ability !== null && t.abilityLeft <= 0,
  };
}

function buildSnapshot(w: World, simMs: number): FromWorker {
  const enemies = new Float32Array(w.enemies.length * ENEMY_STRIDE);
  let o = 0;
  for (const e of w.enemies) {
    enemies[o++] = ENEMY_TYPES.indexOf(e.def.type);
    enemies[o++] = e.x;
    enemies[o++] = e.y;
    enemies[o++] = e.heading;
    enemies[o++] = e.hp / e.maxHp;
    enemies[o++] =
      (e.shield ? ENEMY_FLAG.shield : 0) |
      (e.frozenLeft > 0 ? ENEMY_FLAG.frozen : 0) |
      (e.slowLeft > 0 || e.auraSlow < 1 ? ENEMY_FLAG.slowed : 0) |
      (e.has("camo") && !e.revealed && e.pingLeft <= 0 ? ENEMY_FLAG.camo : 0) |
      (e.markLeft > 0 ? ENEMY_FLAG.marked : 0) |
      (e.pingLeft > 0 ? ENEMY_FLAG.pinged : 0) |
      (e.designateLeft > 0 ? ENEMY_FLAG.designated : 0) |
      (e.camo ? ENEMY_FLAG.camoSkin : 0);
    enemies[o++] = e.def.radius;
  }

  const projectiles = new Float32Array(w.projectiles.length * PROJECTILE_STRIDE);
  o = 0;
  for (const p of w.projectiles) {
    projectiles[o++] = PROJECTILE_KINDS.indexOf(p.kind as (typeof PROJECTILE_KINDS)[number]);
    projectiles[o++] = p.x;
    projectiles[o++] = p.y;
    projectiles[o++] = p.missile?.heading ?? angleTo(p.x, p.y, p.tx, p.ty);
  }

  const effects = new Float32Array(w.effects.length * EFFECT_STRIDE);
  o = 0;
  for (const f of w.effects) {
    effects[o++] = EFFECT_KINDS.indexOf(f.kind);
    effects[o++] = f.x1;
    effects[o++] = f.y1;
    effects[o++] = f.x2;
    effects[o++] = f.y2;
  }
  const effectCount = w.effects.length;
  w.effects = [];

  const snap: Snapshot = {
    levelId: w.level.id,
    totalWaves: w.level.waves.length,
    endless: w.level.endless,
    water: w.water,
    hull: w.hull,
    wave: w.wave,
    phase: w.phase,
    speed,
    autoStart: w.autoStart,
    won: w.won,
    errorPause: w.errorPause,
    unlocks: [...w.unlocks],
    tierUnlocks: w.tierUnlocks,
    turrets: w.turrets.map((t) => turretView(t, w.waveElapsed)),
    enemyCount: w.enemies.length,
    projectileCount: w.projectiles.length,
    effectCount,
    simMs,
    practice: w.practice,
    paused,
    tick: w.tick,
  };
  return { type: "snapshot", snap, enemies, projectiles, effects };
}

function frame(w: World, dt: number): void {
  const t0 = performance.now();
  acc += paused ? 0 : Math.min(dt, MAX_FRAME_DT) * speed;
  let steps = Math.floor(acc / DT);
  if (steps > MAX_STEPS) {
    steps = MAX_STEPS;
    acc = 0;
  } else {
    acc -= steps * DT;
  }
  for (let i = 0; i < steps; i++) w.step();
  const simMs = performance.now() - t0;

  if (w.logs.length > 0) post({ type: "logs", lines: w.logs.splice(0) });
  if (w.events.length > 0) {
    const events = w.events.splice(0);
    post({ type: "events", events });
    if (events.some((e) => e.type === "gameOver" || e.type === "win")) post({ type: "save", state: null });
    else if (events.some((e) => e.type === "waveEnd")) postSave(w);
  }
  const msg = buildSnapshot(w, simMs);
  if (msg.type === "snapshot") post(msg, [msg.enemies.buffer, msg.projectiles.buffer, msg.effects.buffer]);
}

function postSave(w: World): void {
  if (w.phase === "build" && !w.practice) post({ type: "save", state: serializeWorld(w) });
}

function getTurretCode(w: World, id: number): string {
  const t = w.getTurret(id);
  return t ? (t.queuedCode ?? t.code) : "";
}

function clearBrain(w: World): void {
  for (const t of w.turrets) brain?.remove(t.id);
}

function replaceWorld(next: (b: Brain) => World): void {
  if (!world || !brain) return;
  clearBrain(world);
  world = next(brain);
  acc = 0;
}

function buildStressWorld(b: Brain): World {
  const w = new World(b, ENDLESS, UNLOCK_KEYS);
  w.water = STRESS_WATER;
  const spots: { x: number; y: number; d: number }[] = [];
  for (let x = 30; x < w.map.width; x += 50) {
    for (let y = 30; y < w.map.height; y += 50) spots.push({ x, y, d: w.path.distanceTo(x, y) });
  }
  spots.sort((a, b) => a.d - b.d);
  let placed = 0;
  for (const s of spots) {
    if (placed >= STRESS_TURRETS) break;
    if (w.placeTurret(TURRET_TYPES[placed % TURRET_TYPES.length], s.x, s.y).ok) placed++;
  }
  w.water = STRESS_WATER;
  w.startStress();
  return w;
}

function buildPracticeWorld(b: Brain, config: PracticeConfig, setup: LevelSetup): World {
  const w = withSetup(new World(b, practiceLevel(config.enemies), setup.unlocks), setup);
  w.practice = true;
  const target = w.path.pointAt(w.path.length * PRACTICE_SPOT);
  const spots: { x: number; y: number }[] = [];
  for (let x = PRACTICE_GRID; x < w.map.width; x += PRACTICE_GRID) {
    for (let y = PRACTICE_GRID; y < w.map.height; y += PRACTICE_GRID) {
      if (w.canPlace(config.turretType, x, y)) spots.push({ x, y });
    }
  }
  spots.sort((a, b) => distSq(a.x, a.y, target.x, target.y) - distSq(b.x, b.y, target.x, target.y));
  const spot = spots[0];
  const r = spot ? w.placeTurret(config.turretType, spot.x, spot.y) : null;
  if (r?.turretId !== undefined) w.getTurret(r.turretId)?.setTiers(config.tiers);
  return w;
}

function withSetup(w: World, setup: LevelSetup): World {
  w.starterCode = setup.starterCode;
  w.tierUnlocks = setup.tierUnlocks;
  return w;
}

function replyAndSave(w: World, command: ToWorker["type"], r: CommandResult): void {
  reply(command, r);
  if (r.ok) postSave(w);
}

function reply(command: ToWorker["type"], r: CommandResult, turretId?: number): void {
  post({ type: "commandResult", command, ok: r.ok, error: r.error, turretId });
}

function handle(w: World, msg: ToWorker): void {
  switch (msg.type) {
    case "frame":
      frame(w, msg.dt);
      return;
    case "place": {
      const r = w.placeTurret(msg.turretType as TurretType, msg.x, msg.y);
      reply("place", r, r.turretId);
      if (r.ok) postSave(w);
      return;
    }
    case "upgrade":
      replyAndSave(w, "upgrade", w.upgradeTurret(msg.id, msg.path));
      return;
    case "move":
      replyAndSave(w, "move", w.moveTurret(msg.id, msg.x, msg.y));
      return;
    case "aim":
      replyAndSave(w, "aim", w.aimTurret(msg.id, msg.angle));
      return;
    case "upgradeCpu":
      replyAndSave(w, "upgradeCpu", w.upgradeCpu(msg.id));
      return;
    case "upgradeCooling":
      replyAndSave(w, "upgradeCooling", w.upgradeCooling(msg.id));
      return;
    case "sell":
      replyAndSave(w, "sell", w.sellTurret(msg.id));
      return;
    case "startWave":
      reply("startWave", w.startWave());
      return;
    case "resume":
      reply("resume", w.resume());
      return;
    case "stress":
      replaceWorld(buildStressWorld);
      speed = 3;
      return;
    case "startLevel": {
      const level = levelById(msg.levelId);
      if (!level) {
        reply("startLevel", { ok: false, error: "Unknown level" });
        return;
      }
      replaceWorld((b) => withSetup(new World(b, level, msg.setup.unlocks), msg.setup));
      speed = 1;
      paused = false;
      if (world) postSave(world);
      return;
    }
    case "load":
      replaceWorld((b) => withSetup(restoreWorld(b, msg.state, msg.setup.unlocks), msg.setup));
      paused = false;
      reply("load", { ok: true });
      return;
    case "startPractice":
      replaceWorld((b) => buildPracticeWorld(b, msg.config, msg.setup));
      speed = 1;
      paused = false;
      return;
    case "setPaused":
      paused = msg.paused;
      return;
    case "stepTick":
      if (paused) w.step();
      return;
    case "inspect": {
      const last = w.lastRequests.get(msg.id);
      post({ type: "inspectResult", reqId: msg.reqId, tick: last?.tick ?? 0, request: last?.request ?? null });
      return;
    }
    case "setSpeed":
      speed = msg.speed;
      reply("setSpeed", { ok: true });
      return;
    case "setAutoStart":
      w.setAutoStart(msg.on);
      reply("setAutoStart", { ok: true });
      postSave(w);
      return;
    case "validate": {
      const base = w.getTurret(msg.id)?.code ?? "";
      const { cost, tokens, lines, errors } = w.deployCost(msg.source, base);
      post({ type: "validateResult", reqId: msg.reqId, errors, lines, tokens, cost });
      return;
    }
    case "deploy": {
      const r = w.deploy(msg.id, msg.source);
      post({ type: "deployResult", reqId: msg.reqId, ok: r.ok, error: r.error });
      if (r.ok) postSave(w);
      return;
    }
    case "getCode":
      post({ type: "code", reqId: msg.reqId, source: getTurretCode(w, msg.id) });
      return;
    case "init":
      return;
  }
}

async function boot(watchdog: SharedArrayBuffer | null, pyodideUrl: string): Promise<void> {
  post({ type: "progress", text: "Loading Python…" });
  const mod = (await import(/* @vite-ignore */ `${pyodideUrl}pyodide.mjs`)) as typeof import("pyodide");
  const py: PyodideAPI = await mod.loadPyodide({ indexURL: pyodideUrl });
  post({ type: "progress", text: "Booting turrets…" });
  const pyBrain = new PyBrain(py);
  if (watchdog) pyBrain.setWatchdog(watchdog);
  brain = pyBrain;
  world = new World(pyBrain);
  post({ type: "ready", watchdog: watchdog !== null });
}

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const msg = ev.data;
  if (msg.type === "init") {
    if (started) return;
    started = true;
    boot(msg.watchdog, msg.pyodideUrl).catch((err: unknown) => {
      post({ type: "fatal", message: err instanceof Error ? err.message : String(err) });
    });
    return;
  }
  if (!world) return;
  try {
    handle(world, msg);
  } catch (err) {
    post({ type: "fatal", message: err instanceof Error ? err.message : String(err) });
  }
};
