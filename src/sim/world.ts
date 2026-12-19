import type { Action, Brain, DecisionEnemy, DecisionRequest, LogLine, ValidationError } from "../brain/brain";
import { AMMO } from "../data/ammo";
import { AUTO_START_DELAY, DEPLOY_COST_PER_TOKEN, MOVE_COST_RATIO, SELL_RATIO, WAVE_BONUS_BASE } from "../data/economy";
import { ENEMIES, MAX_LEAK_DAMAGE, SPLIT_CHILD, SPLIT_OFFSETS } from "../data/enemies";
import { ENDLESS, levelMap, type LevelDef } from "../data/levels";
import { inPool, type MapDef } from "../data/maps";
import {
  AIM_TOLERANCE_DEG,
  COOLING_LEVELS,
  CPU_LEVELS,
  ERROR_STALL,
  MAX_HEAT,
  MAX_RATE,
  MAX_WIDTH,
  MIN_DECISION_INTERVAL,
  MIN_RATE,
  MIN_WIDTH,
  OVERHEAT_TIME,
  WAIT_COOL_MUL,
  SCAN_SPEED_MUL,
  TURRETS,
  TURRET_RADIUS,
  DEFAULT_WIDTH,
  MAX_TIER,
  tierBlock,
  type AbilityDef,
  type Tiers,
} from "../data/towers";
import { DEFAULT_CODE, TURRET_TYPES, type Ammo, type EnemyType, type TurretType, type UnlockKey } from "../shared/codes";
import { DT } from "./constants";
import { damageMultiplier } from "./damage";
import { Enemy, updateEnemy } from "./enemy";
import { freeplayWave } from "./freeplay";
import { angleDiff, angleTo, clamp, distSq, normAngle, rotateToward } from "./geometry";
import { Path } from "./path";
import type { Projectile } from "./projectile";
import { StressSpawner, WaveSpawner, type Spawner } from "./spawner";
import { MARK_TIME, PING_AMP, Turret } from "./turret";

export type Phase = "build" | "wave" | "gameover";
export interface LevelResult {
  levelId: string;
  /** cleared, no leaks, compact code */
  stars: [boolean, boolean, boolean];
  leaks: number;
  codeLines: number;
  maxCodeLines: number;
}
export interface LeakReport {
  type: EnemyType;
  reason: string;
}
/** What happened during one wave, for the post-wave card. */
export interface WaveStats {
  shots: number;
  misses: number;
  /** Damage past what was needed to kill. */
  overkill: number;
  /** Turret-seconds spent scanning. */
  scanSeconds: number;
  leaks: LeakReport[];
  /** Kills by enemy type, split children included. */
  kills: Partial<Record<EnemyType, number>>;
}
const emptyStats = (): WaveStats => ({ shots: 0, misses: 0, overkill: 0, scanSeconds: 0, leaks: [], kills: {} });

export type GameEvent =
  | { type: "waveStart" | "gameOver"; wave: number }
  | { type: "waveEnd"; wave: number; stats: WaveStats }
  | { type: "win"; wave: number; result: LevelResult };
/** damage/reward: x2 holds the amount. */
export type EffectKind = "tracer" | "explosion" | "impact" | "muzzle" | "damage" | "reward";
export interface Effect {
  kind: EffectKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
export interface CommandResult {
  ok: boolean;
  error?: string;
}

const HITSCAN_POINT_RADIUS = 12;
/** Shotgun pellets go to enemies within this distance of the chosen target. */
const SHOTGUN_SPREAD = 70;
/** Seconds before asking a hook again after it held the ability. */
const HOOK_HOLD_RETRY = 0.5;
const BOMBLET_DISTANCE = 35;
const BOMBLET_SPLASH = 22;
const BOMBLET_DAMAGE_MUL = 0.5;
const BOMBLET_SPEED = 200;
/** px between a targeted enemy's front and the barricade put down for it. */
const BARRICADE_AHEAD = 40;
/** An enemy whose front is this close behind a barricade is pressed against it. */
const BARRICADE_DEPTH = 6;
/** Barricade hit points an enemy chews per second: a base plus a share of its max HP. */
const CHEW_BASE = 2;
const CHEW_PER_HP = 0.25;
/** Spike damage is dealt in ticks, not every step. */
const SPIKE_TICK = 0.5;
/** Kill zone: blocked enemies take this much extra damage. */
const KILL_ZONE_AMP = 0.25;
/** Missiles turn this many degrees per second (before Agile fins). */
const MISSILE_TURN = 220;
/** Seconds between guide() calls for one missile. */
const GUIDE_INTERVAL = 0.2;
/** A missile goes off when it passes this close to an enemy's edge. */
const MISSILE_FUSE = 6;
/** Degrees between missiles of one salvo at launch. */
const SALVO_SPREAD = 18;

export const moveCost = (type: TurretType): number => Math.round(TURRETS[type].cost * MOVE_COST_RATIO);

/** Leak reason when nothing on the map could see a camo enemy. */
export const CAMO_LEAK = "Camo: no turret could see it";

const ALL_TIERS = (): Record<TurretType, Tiers> =>
  Object.fromEntries(TURRET_TYPES.map((t) => [t, [MAX_TIER, MAX_TIER] as const])) as Record<TurretType, Tiers>;

function compactAlive(items: { alive: boolean }[]): void {
  let n = 0;
  for (let i = 0; i < items.length; i++) {
    if (items[i].alive) items[n++] = items[i];
  }
  items.length = n;
}
export interface ErrorPause {
  turretId: number;
  text: string;
}

const OK: CommandResult = { ok: true };
const fail = (error: string): CommandResult => ({ ok: false, error });

export class World {
  readonly level: LevelDef;
  readonly map: MapDef;
  readonly path: Path;
  water: number;
  hull: number;
  leaks = 0;
  wave = 0;
  phase: Phase = "build";
  time = 0;
  autoStart = false;
  won = false;
  stress = false;
  /** Sandbox: free instant deploys, no hull damage, the one wave repeats. */
  practice = false;
  /** Latest decision request per turret, kept in practice for the debugger. */
  readonly lastRequests = new Map<number, { tick: number; request: DecisionRequest }>();
  readonly unlocks: ReadonlySet<UnlockKey>;
  /** Code new turrets of a type start with (carried over from earlier levels). */
  starterCode: Partial<Record<TurretType, string>> = {};
  /** Highest tier per path that may be bought, from stars spent in the workshop. */
  tierUnlocks: Record<TurretType, Tiers> = ALL_TIERS();
  turrets: Turret[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  effects: Effect[] = [];
  logs: LogLine[] = [];
  events: GameEvent[] = [];
  errorPause: ErrorPause | null = null;

  private waveStartTime = 0;
  private stats = emptyStats();
  /** Enemies each hook request was given, to resolve the hook's answer. */
  private readonly hookEnemies = new Map<number, Enemy[]>();
  private nextEnemyId = 1;
  private nextTurretId = 1;
  private nextMissileId = 1;
  private spawner: Spawner | null = null;
  private autoStartLeft = -1;
  private readonly enemyById = new Map<number, Enemy>();
  private enemiesDirty = false;
  private projectilesDirty = false;

  constructor(
    private readonly brain: Brain,
    level: LevelDef = ENDLESS,
    unlocks: Iterable<UnlockKey> = [],
  ) {
    this.level = level;
    this.map = levelMap(level);
    this.path = new Path(this.map.path);
    this.water = level.startWater;
    this.hull = level.startHull;
    this.unlocks = new Set(unlocks);
    brain.setPath(this.path.points);
    brain.setUnlocks(this.unlocks);
  }

  getTurret(id: number): Turret | undefined {
    return this.turrets.find((t) => t.id === id);
  }

  canPlace(_type: TurretType, x: number, y: number, ignoreId = -1): boolean {
    if (this.phase === "gameover") return false;
    const r = TURRET_RADIUS;
    if (x < r || x > this.map.width - r || y < r || y > this.map.height - r) return false;
    if (this.path.distanceTo(x, y) < this.map.pathWidth / 2 + r) return false;
    if (inPool(this.map, x, y, r)) return false;
    return this.turrets.every((t) => t.id === ignoreId || distSq(t.x, t.y, x, y) >= 4 * r * r);
  }

  placeTurret(type: TurretType, x: number, y: number): CommandResult & { turretId?: number } {
    if (!this.canPlace(type, x, y)) return fail("Can't build here");
    const def = TURRETS[type];
    if (def.unlock && !this.unlocks.has(def.unlock) && !this.practice) return fail(`${def.name} isn't unlocked yet`);
    if (this.water < def.cost) return fail("Not enough water");
    const turret = new Turret(this.nextTurretId++, def, x, y);
    turret.angle = turret.home = this.autoAim(turret);
    this.water -= def.cost;
    this.turrets.push(turret);
    const starter = this.starterCode[type];
    turret.code = starter && this.brain.install(turret.id, starter, CPU_LEVELS[0].budget).length === 0 ? starter : DEFAULT_CODE;
    if (turret.code === DEFAULT_CODE) this.brain.install(turret.id, DEFAULT_CODE, CPU_LEVELS[0].budget);
    return { ok: true, turretId: turret.id };
  }

  restoreTurret(saved: { id: number; type: TurretType; x: number; y: number; angle: number; home?: number; tiers: Tiers; cpuLevel: number; coolLevel?: number; code: string; totalSpent: number }): void {
    const t = new Turret(saved.id, TURRETS[saved.type], saved.x, saved.y);
    t.angle = saved.angle;
    t.setTiers(saved.tiers);
    t.cpuLevel = saved.cpuLevel;
    t.coolLevel = saved.coolLevel ?? 0;
    t.totalSpent = saved.totalSpent;
    t.code = saved.code;
    t.home = saved.home ?? this.autoAim(t);
    this.turrets.push(t);
    this.nextTurretId = Math.max(this.nextTurretId, saved.id + 1);
    const errors = this.brain.install(t.id, t.code, CPU_LEVELS[t.cpuLevel].budget);
    if (errors.length > 0) {
      t.code = DEFAULT_CODE;
      this.brain.install(t.id, DEFAULT_CODE, CPU_LEVELS[t.cpuLevel].budget);
    }
  }

  moveTurret(id: number, x: number, y: number): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (!this.canPlace(t.def.type, x, y, id)) return fail("Can't build here");
    const cost = moveCost(t.def.type);
    if (this.water < cost) return fail("Not enough water");
    this.water -= cost;
    t.x = x;
    t.y = y;
    t.home = this.autoAim(t);
    t.clearStall();
    t.prevVisible.clear();
    return OK;
  }

  /** Sets the turret's home direction. Free, and allowed during a wave. */
  aimTurret(id: number, angle: number): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (!Number.isFinite(angle)) return fail("Bad angle");
    t.home = normAngle(Math.round(angle));
    t.clearStall();
    return OK;
  }

  private autoAim(t: Turret): number {
    return this.path.aimFrom(t.x, t.y);
  }

  upgradeTurret(id: number, path: 0 | 1): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    const block = tierBlock(t.tiers, path, this.tierUnlocks[t.def.type]);
    if (block) return fail(block);
    const cost = t.def.paths[path].tiers[t.tiers[path]].cost;
    if (this.water < cost) return fail("Not enough water");
    this.water -= cost;
    t.totalSpent += cost;
    const tiers: [number, number] = [t.tiers[0], t.tiers[1]];
    tiers[path]++;
    t.setTiers(tiers);
    return OK;
  }

  /** Seconds of the current wave so far (the last wave's length between waves). */
  get waveElapsed(): number {
    return this.time - this.waveStartTime;
  }

  upgradeCpu(id: number): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (t.cpuLevel >= CPU_LEVELS.length - 1) return fail("Max CPU");
    const cost = CPU_LEVELS[t.cpuLevel + 1].cost;
    if (this.water < cost) return fail("Not enough water");
    this.water -= cost;
    t.cpuLevel++;
    t.totalSpent += cost;
    this.brain.setCpuBudget(id, CPU_LEVELS[t.cpuLevel].budget);
    return OK;
  }

  upgradeCooling(id: number): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (t.coolLevel >= COOLING_LEVELS.length - 1) return fail("Max cooling");
    const cost = COOLING_LEVELS[t.coolLevel + 1].cost;
    if (this.water < cost) return fail("Not enough water");
    this.water -= cost;
    t.coolLevel++;
    t.totalSpent += cost;
    return OK;
  }

  sellTurret(id: number): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    this.water += Math.floor(t.totalSpent * SELL_RATIO);
    this.turrets = this.turrets.filter((x) => x !== t);
    this.brain.remove(id);
    return OK;
  }

  /** Cost of replacing `base` (the deployed code) with `source`: water per changed token. */
  deployCost(source: string, base: string): { cost: number; tokens: number; lines: number; errors: ValidationError[] } {
    const v = this.brain.validate(source);
    const tokens = v.errors.length > 0 ? 0 : this.brain.diffTokens(base, source);
    return { cost: this.practice ? 0 : tokens * DEPLOY_COST_PER_TOKEN, tokens, lines: v.lines, errors: v.errors };
  }

  /** During a running wave the code is queued and installed when the wave ends. */
  deploy(id: number, source: string): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (this.practice) return this.installCode(t, source);
    if (this.phase === "wave" && !this.errorPause) return this.queueDeploy(t, source);
    if (this.phase !== "build" && !this.errorPause) return fail("Code can only be deployed between waves");
    return this.installCode(t, source);
  }

  private queueDeploy(t: Turret, source: string): CommandResult {
    if (source === t.code) {
      t.queuedCode = null;
      return OK;
    }
    const { errors } = this.deployCost(source, t.code);
    if (errors.length > 0) return fail(errors[0].message);
    t.queuedCode = source;
    return OK;
  }

  private installCode(t: Turret, source: string): CommandResult {
    t.queuedCode = null;
    if (source === t.code) return OK;
    const { cost, errors } = this.deployCost(source, t.code);
    if (errors.length > 0) return fail(errors[0].message);
    if (this.water < cost) return fail("Not enough water");
    const installErrors = this.brain.install(t.id, source, CPU_LEVELS[t.cpuLevel].budget);
    if (installErrors.length > 0) return fail(installErrors[0].message);
    this.water -= cost;
    t.code = source;
    if (this.errorPause) t.clearStall();
    return OK;
  }

  private installQueued(): void {
    for (const t of this.turrets) {
      const source = t.queuedCode;
      if (source === null) continue;
      const cost = this.deployCost(source, t.code).cost;
      const r = this.installCode(t, source);
      if (r.ok) this.logs.push({ turretId: t.id, level: "info", text: `Queued code deployed (-${cost} water)` });
      else this.logs.push({ turretId: t.id, level: "warn", text: `Queued deploy failed: ${r.error}` });
    }
  }

  resume(): CommandResult {
    if (!this.errorPause) return fail("Not paused");
    this.errorPause = null;
    return OK;
  }

  startWave(): CommandResult {
    if (this.phase === "gameover") return fail("Game over");
    if (this.phase !== "build") return fail("Wave already running");
    if (this.won) return fail("Level cleared");
    this.wave++;
    const waves = this.level.waves;
    const index = this.practice ? 0 : this.wave - 1;
    if (index < waves.length) {
      this.spawner = new WaveSpawner(waves[index], this.level.hpMul);
    } else {
      const fp = freeplayWave(this.wave, waves.length);
      this.spawner = new WaveSpawner(fp.groups, fp.hpMul);
    }
    this.phase = "wave";
    this.autoStartLeft = -1;
    this.waveStartTime = this.time;
    this.stats = emptyStats();
    for (const t of this.turrets) {
      t.resetForBuild();
      t.damageDealt = 0;
    }
    this.events.push({ type: "waveStart", wave: this.wave });
    return OK;
  }

  startStress(): void {
    this.stress = true;
    this.startWave();
    this.spawner = new StressSpawner(() => this.enemies.length);
  }

  setAutoStart(on: boolean): void {
    this.autoStart = on;
  }

  step(): void {
    if (this.phase === "gameover") return;
    if (this.phase === "build") {
      if (this.autoStartLeft > 0) {
        this.autoStartLeft -= DT;
        if (this.autoStartLeft <= 0) this.startWave();
      }
      return;
    }
    const spawner = this.spawner;
    if (!spawner || this.errorPause) return;

    this.time += DT;

    for (const spawn of spawner.update(DT)) {
      this.spawnEnemy(spawn.enemy, 0, spawner.hpMul, spawn.camo);
    }

    this.updateSupport();

    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (updateEnemy(e, this.path, this.time, DT) === "leaked") {
        if (!this.stress && !this.practice) {
          this.hull -= Math.min(Math.ceil(e.hp), MAX_LEAK_DAMAGE);
          this.leaks++;
        }
        if (!this.stress) this.stats.leaks.push({ type: e.def.type, reason: this.leakReason(e) });
        e.alive = false;
        this.enemiesDirty = true;
      }
    }
    if (this.hull <= 0) {
      this.hull = 0;
      this.phase = "gameover";
      this.events.push({ type: "gameOver", wave: this.wave });
      return;
    }

    for (const t of this.turrets) this.updateTurret(t);
    this.runDecisions();

    if (this.projectiles.length > 0) {
      this.enemyById.clear();
      for (const e of this.enemies) this.enemyById.set(e.id, e);
      for (const p of this.projectiles) this.updateProjectile(p);
    }

    if (this.enemiesDirty) {
      compactAlive(this.enemies);
      this.enemiesDirty = false;
    }
    if (this.projectilesDirty) {
      compactAlive(this.projectiles);
      this.projectilesDirty = false;
    }

    if (spawner.done && this.enemies.length === 0) this.endWave();
  }

  /** Auras of purifiers, radars and spotters; buffs are rebuilt from scratch every step. */
  private updateSupport(): void {
    for (const e of this.enemies) {
      e.auraSlow = e.pingLeft > 0 ? e.pingSlow : 1;
      e.revealed = false;
      e.trapped = false;
      e.mistAmp = 0;
    }
    for (const t of this.turrets) {
      t.coolBoost = 1;
      t.rangeBoost = 1;
      t.fireBoost = 1;
      t.fullVision = false;
      t.designateBoost = 0;
    }
    for (const t of this.turrets) {
      if (t.def.type === "purifier") this.updatePurifier(t);
      else if (t.def.type === "radar") this.updateRadar(t);
      else if (t.def.type === "spotter") this.updateSpotter(t);
    }
    this.updateBarricades();
  }

  private updateRadar(t: Turret): void {
    for (const e of this.enemies) if (t.stats.revealAll || this.inAura(t, e.x, e.y, e.def.radius)) e.revealed = true;
  }

  private updateSpotter(t: Turret): void {
    const s = t.stats;
    for (const o of this.turrets) {
      if (o === t || o.def.type === "spotter" || !this.inAura(t, o.x, o.y, 0)) continue;
      o.rangeBoost = Math.max(o.rangeBoost, 1 + s.allyRange);
      o.fireBoost = Math.max(o.fireBoost, s.allyFire);
      o.designateBoost = Math.max(o.designateBoost, s.designateAmp);
      if (s.overwatch) o.fullVision = true;
    }
  }

  /** Income ticks, wet-ground slow, coolant line and steam pulses. */
  private updatePurifier(t: Turret): void {
    const s = t.stats;
    t.incomeLeft -= DT;
    if (t.incomeLeft <= 0) {
      t.incomeLeft += s.incomeInterval;
      this.water += s.income;
      // y2 = 1 tells the client this is income, not a kill.
      if (!this.stress) this.effects.push({ kind: "reward", x1: t.x, y1: t.y - TURRET_RADIUS, x2: s.income, y2: 1 });
    }
    if (s.coolAura > 1) for (const o of this.turrets) if (this.inAura(t, o.x, o.y, 0)) o.coolBoost = Math.max(o.coolBoost, s.coolAura);
    const inRange = this.enemies.filter((e) => e.alive && this.inAura(t, e.x, e.y, e.def.radius));
    if (s.auraSlow < 1) for (const e of inRange) e.auraSlow = Math.min(e.auraSlow, s.auraSlow);
    if (s.mistAmp > 0) for (const e of inRange) e.mistAmp = Math.max(e.mistAmp, s.mistAmp);
  }

  private inAura(t: Turret, x: number, y: number, radius: number): boolean {
    const reach = t.auraRange + radius;
    return distSq(x, y, t.x, t.y) <= reach * reach;
  }

  private leakReason(e: Enemy): string {
    const seesCamo = this.turrets.some((t) => t.stats.seesCamo || t.def.type === "radar");
    if (e.has("camo") && !seesCamo) return CAMO_LEAK;
    if (e.hits === 0) return "Never hit";
    if (e.has("armored")) return "Armored: normal ammo does a quarter damage";
    if (e.has("regen")) return "Repaired itself between hits";
    return `Got through with ${Math.ceil((e.hp / e.maxHp) * 100)}% HP`;
  }

  /** Simulation steps since the level started. */
  get tick(): number {
    return Math.round(this.time / DT);
  }

  private spawnEnemy(type: EnemyType, dist: number, hpMul: number, camo = false): void {
    const e = new Enemy(this.nextEnemyId++, ENEMIES[type], dist, hpMul, camo);
    const p = this.path.pointAt(e.dist);
    e.x = p.x;
    e.y = p.y;
    e.heading = normAngle(p.angle);
    this.enemies.push(e);
  }

  private endWave(): void {
    this.water += WAVE_BONUS_BASE + this.wave;
    this.phase = "build";
    this.projectiles = [];
    for (const t of this.turrets) t.resetForBuild();
    this.installQueued();
    this.events.push({ type: "waveEnd", wave: this.wave, stats: this.stats });
    if (!this.level.endless && !this.practice && this.wave === this.level.waves.length) {
      this.won = true;
      this.events.push({ type: "win", wave: this.wave, result: this.result() });
    } else if (this.autoStart) {
      this.autoStartLeft = AUTO_START_DELAY;
    }
  }

  /** Lines of the longest deployed script; variants of a script don't add up. */
  codeLines(): number {
    let lines = 0;
    for (const code of new Set(this.turrets.map((t) => t.code))) lines = Math.max(lines, this.brain.validate(code).lines);
    return lines;
  }

  private result(): LevelResult {
    const codeLines = this.codeLines();
    return {
      levelId: this.level.id,
      stars: [true, this.leaks === 0, codeLines <= this.level.maxCodeLines],
      leaks: this.leaks,
      codeLines,
      maxCodeLines: this.level.maxCodeLines,
    };
  }

  private updateTurret(t: Turret): void {
    const waiting = t.action.kind === "wait" && t.overheatLeft <= 0;
    t.heat = Math.max(0, t.heat - COOLING_LEVELS[t.coolLevel].rate * (waiting ? WAIT_COOL_MUL : 1) * t.coolBoost * DT);
    t.cooldownLeft = Math.max(0, t.cooldownLeft - DT);
    t.abilityLeft = Math.max(0, t.abilityLeft - DT);
    if (t.action.kind === "scan") this.stats.scanSeconds += DT;
    t.sinceDecision += DT;
    if (t.overheatLeft > 0) {
      t.overheatLeft -= DT;
      if (t.overheatLeft <= 0) {
        t.overheatLeft = 0;
        t.needsDecision = true;
      }
      return;
    }
    if (t.stallLeft > 0) {
      t.stallLeft -= DT;
      if (t.stallLeft <= 0) {
        t.stallLeft = 0;
        t.needsDecision = true;
      }
      return;
    }
    const radar = t.stats.seesCamo;
    const range = t.range;
    const visible = t.visible;
    visible.length = 0;
    for (const e of this.enemies) if (e.alive && t.canSeeWithin(e, radar, range)) visible.push(e);
    const action = t.action;
    switch (action.kind) {
      case "none":
      case "error":
        t.needsDecision = true;
        break;
      case "wait":
        t.waitLeft -= DT;
        if (t.waitLeft <= 0) t.needsDecision = true;
        break;
      case "scan": {
        const scanSpeed = t.stats.turnSpeed * SCAN_SPEED_MUL;
        const turn = t.stats.turnSpeed * DT;
        if (action.mode === "spin") {
          t.angle = normAngle(t.angle + (action.clockwise === false ? -1 : 1) * scanSpeed * DT);
        } else if (action.mode === "sweep") {
          const arc = normAngle(action.right - action.left);
          if (arc === 0) {
            t.angle = rotateToward(t.angle, action.left, turn);
          } else {
            t.sweepPos += t.sweepDir * scanSpeed * DT;
            if (t.sweepPos >= arc) {
              t.sweepPos = arc;
              t.sweepDir = -1;
            } else if (t.sweepPos <= 0) {
              t.sweepPos = 0;
              t.sweepDir = 1;
            }
            t.angle = rotateToward(t.angle, normAngle(action.left + t.sweepPos), turn);
          }
        } else {
          t.angle = rotateToward(t.angle, action.angle, turn);
        }
        if (visible.some((e) => !t.prevVisible.has(e.id))) t.needsDecision = true;
        break;
      }
      case "fire": {
        let target: Enemy | null = null;
        let ax: number;
        let ay: number;
        if ("enemyId" in action.target) {
          const id = action.target.enemyId;
          target = visible.find((e) => e.id === id) ?? null;
          if (!target) {
            t.needsDecision = true;
            break;
          }
          ax = target.x;
          ay = target.y;
        } else {
          ax = action.target.x;
          ay = action.target.y;
        }
        const desired = angleTo(t.x, t.y, ax, ay);
        t.angle = rotateToward(t.angle, desired, t.stats.turnSpeed * DT);
        if (t.firedThisAction) {
          if (t.cooldownLeft <= 0) t.needsDecision = true;
        } else if (Math.abs(angleDiff(t.angle, desired)) <= AIM_TOLERANCE_DEG && t.cooldownLeft <= 0) {
          this.shoot(t, action, target, ax, ay);
          t.firedThisAction = true;
        }
        break;
      }
    }
    t.prevVisible.clear();
    for (const e of visible) t.prevVisible.add(e.id);
  }

  private shoot(t: Turret, action: Extract<Action, { kind: "fire" }>, target: Enemy | null, ax: number, ay: number): void {
    const def = t.def;
    let ammo = action.ammo;
    const cost = AMMO[ammo].cost;
    if (this.water < cost) {
      this.logs.push({ turretId: t.id, level: "warn", text: `Not enough water for ${ammo}, fired normal` });
      ammo = "normal";
    } else {
      this.water -= cost;
    }
    const rate = action.rate;
    t.heat += def.heatPerShot * t.stats.heatMul * rate * rate;
    t.cooldownLeft = t.stats.cooldown / rate / t.fireBoost;
    if (t.heat >= MAX_HEAT) {
      t.overheatLeft = OVERHEAT_TIME;
      t.heat = MAX_HEAT;
      this.logs.push({ turretId: t.id, level: "warn", text: `Overheated! Stopped for ${OVERHEAT_TIME}s` });
    }
    this.effects.push({ kind: "muzzle", x1: t.x, y1: t.y, x2: ax, y2: ay });
    const s = t.stats;
    switch (def.projectile) {
      case "hitscan":
        this.effects.push({ kind: "tracer", x1: t.x, y1: t.y, x2: ax, y2: ay });
        this.stats.shots++;
        if (target) {
          this.hitEnemy(target, s.damage, ammo, s.slowFactor, s.slowDuration, t);
        } else {
          const r = HITSCAN_POINT_RADIUS;
          const count = this.enemies.length;
          let hit = false;
          for (let i = 0; i < count; i++) {
            const e = this.enemies[i];
            if (e.alive && distSq(e.x, e.y, ax, ay) <= r * r) {
              this.hitEnemy(e, s.damage, ammo, s.slowFactor, s.slowDuration, t);
              hit = true;
            }
          }
          if (!hit) this.stats.misses++;
        }
        break;
      case "bullet":
      case "frost":
        this.projectiles.push({
          kind: def.projectile,
          x: t.x,
          y: t.y,
          tx: ax,
          ty: ay,
          targetId: target?.id ?? -1,
          speed: def.projectileSpeed,
          damage: s.damage,
          ammo,
          splashRadius: 0,
          slowFactor: s.slowFactor,
          slowDuration: s.slowDuration,
          alive: true,
          cluster: 0,
          owner: t,
        });
        break;
      case "shell":
        this.fireShell(t, ax, ay, ammo);
        break;
      case "missile":
        this.launchMissiles(t, target, ax, ay, ammo);
        break;
      case "barricade":
        this.dropBarricade(t, target, ax, ay, ammo);
        break;
      case "ping":
        if (target) this.ping(t, target);
        break;
      case "designate":
        if (target) {
          target.designateLeft = Math.max(target.designateLeft, s.designateTime);
          this.effects.push({ kind: "tracer", x1: t.x, y1: t.y, x2: ax, y2: ay });
        }
        break;
      case "mark":
        if (target) {
          target.markLeft = MARK_TIME;
          target.markBonus = Math.max(target.markBonus, s.markBonus);
          this.effects.push({ kind: "tracer", x1: t.x, y1: t.y, x2: ax, y2: ay });
        }
        break;
    }
  }

  /** Radar ping on target and, with Wide ping, the enemies around it. */
  private ping(t: Turret, target: Enemy): void {
    const s = t.stats;
    for (const e of this.enemies) {
      if (!e.alive || (e !== target && distSq(e.x, e.y, target.x, target.y) > s.pingRadius * s.pingRadius)) continue;
      e.pingSlow = e.pingLeft > 0 ? Math.min(e.pingSlow, s.pingSlow) : s.pingSlow;
      e.pingLeft = Math.max(e.pingLeft, s.pingTime);
    }
    this.effects.push({ kind: "tracer", x1: t.x, y1: t.y, x2: target.x, y2: target.y });
  }

  /**
   * Barricade across the road: ahead of the target enemy, or at the road point nearest (x, y).
   * A turret's oldest barricade goes when it has too many.
   */
  private dropBarricade(t: Turret, target: Enemy | null, x: number, y: number, ammo: Ammo): void {
    let dist: number;
    if (target) {
      dist = target.dist + target.def.radius + BARRICADE_AHEAD;
    } else if (this.path.distanceTo(x, y) <= this.map.pathWidth / 2) {
      dist = this.path.project(x, y);
    } else {
      this.logs.push({ turretId: t.id, level: "warn", text: "A barricade must stand on the road" });
      return;
    }
    if (dist >= this.path.length) return;
    const s = t.stats;
    const own = this.projectiles.filter((p) => p.alive && p.barricade && p.owner === t);
    if (own.length >= s.barricades) {
      own[0].alive = false;
      this.projectilesDirty = true;
    }
    const at = this.path.pointAt(dist);
    const ahead = this.path.pointAt(dist + 1);
    this.projectiles.push({
      kind: "barricade",
      x: at.x,
      y: at.y,
      tx: ahead.x,
      ty: ahead.y,
      targetId: -1,
      speed: 0,
      damage: 0,
      ammo,
      splashRadius: 0,
      slowFactor: 1,
      slowDuration: 0,
      alive: true,
      cluster: 0,
      owner: t,
      barricade: {
        hp: s.barricadeHp,
        maxHp: s.barricadeHp,
        dist,
        spikeDps: s.spikeDps,
        spikeLeft: SPIKE_TICK,
        killZone: s.killZone,
        mineDamage: s.mineDamage,
        mineRadius: s.mineRadius,
      },
    });
  }

  /** Enemies pressed against a barricade stop, chew on it and take spike damage. */
  private updateBarricades(): void {
    for (const p of this.projectiles) {
      const b = p.barricade;
      if (!b || !p.alive) continue;
      b.spikeLeft -= DT;
      const spikeTick = b.spikeLeft <= 0;
      if (spikeTick) b.spikeLeft += SPIKE_TICK;
      // Only the toughest enemy at the barricade chews on it; the rest queue behind.
      let chewer: Enemy | null = null;
      for (const e of this.enemies) {
        if (!e.alive || e.dist >= b.dist || e.dist + e.def.radius < b.dist - BARRICADE_DEPTH) continue;
        e.auraSlow = 0;
        if (b.killZone) e.trapped = true;
        if (!chewer || e.maxHp > chewer.maxHp) chewer = e;
        if (spikeTick && b.spikeDps > 0) this.hitEnemy(e, b.spikeDps * SPIKE_TICK, p.ammo, 1, 0, p.owner);
      }
      if (chewer) b.hp -= (CHEW_BASE + chewer.maxHp * CHEW_PER_HP) * DT;
      if (b.hp <= 0) this.breakBarricade(p);
    }
  }

  private breakBarricade(p: Projectile): void {
    const b = p.barricade!;
    p.alive = false;
    this.projectilesDirty = true;
    if (b.mineDamage <= 0) return;
    this.effects.push({ kind: "explosion", x1: p.x, y1: p.y, x2: b.mineRadius, y2: 0 });
    const r = b.mineRadius;
    for (const e of [...this.enemies]) {
      if (e.alive && distSq(e.x, e.y, p.x, p.y) <= (r + e.def.radius) ** 2) this.hitEnemy(e, b.mineDamage, p.ammo, 1, 0, p.owner);
    }
  }

  private launchMissiles(t: Turret, target: Enemy | null, x: number, y: number, ammo: Ammo): void {
    const s = t.stats;
    for (let i = 0; i < s.salvo; i++) {
      this.projectiles.push({
        kind: "missile",
        x: t.x,
        y: t.y,
        tx: x,
        ty: y,
        targetId: target?.id ?? -1,
        speed: t.def.projectileSpeed * s.agility,
        damage: s.damage,
        ammo,
        splashRadius: s.splashRadius,
        slowFactor: 1,
        slowDuration: 0,
        alive: true,
        cluster: 0,
        owner: t,
        missile: {
          id: this.nextMissileId++,
          heading: normAngle(t.angle + (i - (s.salvo - 1) / 2) * SALVO_SPREAD),
          turnRate: MISSILE_TURN * s.agility,
          fuel: s.fuel,
          guideLeft: GUIDE_INTERVAL,
          point: target === null,
        },
      });
    }
  }

  /** Enemies anywhere on the map a turret's code may pick, first = furthest along the road. */
  private globalTargets(t: Turret): Enemy[] {
    const sees = t.stats.seesCamo;
    return this.enemies.filter((e) => e.alive && (sees || !e.has("camo") || e.revealed || e.pingLeft > 0)).sort((a, b) => b.dist - a.dist);
  }

  private updateMissile(p: Projectile): void {
    const m = p.missile;
    if (!m) return;
    m.guideLeft -= DT;
    m.fuel -= DT;
    const target = p.targetId >= 0 ? this.enemyById.get(p.targetId) : undefined;
    if (target?.alive) {
      p.tx = target.x;
      p.ty = target.y;
    } else if (!m.point && p.owner) {
      const next = this.globalTargets(p.owner)[0];
      if (next) {
        p.targetId = next.id;
        p.tx = next.x;
        p.ty = next.y;
      }
    }
    m.heading = rotateToward(m.heading, angleTo(p.x, p.y, p.tx, p.ty), m.turnRate * DT);
    const step = p.speed * DT;
    const a = (m.heading * Math.PI) / 180;
    p.x += Math.cos(a) * step;
    p.y += Math.sin(a) * step;

    const near = this.enemies.find((e) => e.alive && distSq(e.x, e.y, p.x, p.y) <= (e.def.radius + MISSILE_FUSE) ** 2);
    const atPoint = m.point && distSq(p.x, p.y, p.tx, p.ty) <= step * step;
    if (near || atPoint) {
      this.stats.shots++;
      if (!this.detonate(p)) this.stats.misses++;
    } else if (m.fuel <= 0) {
      this.stats.shots++;
      this.stats.misses++;
      p.alive = false;
      this.projectilesDirty = true;
      this.effects.push({ kind: "impact", x1: p.x, y1: p.y, x2: p.x, y2: p.y });
    }
  }

  /** Splash damage where the projectile is; true if it hit anything. */
  private detonate(p: Projectile): boolean {
    p.alive = false;
    this.projectilesDirty = true;
    let hit = false;
    const count = this.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const reach = p.splashRadius + e.def.radius;
      if (distSq(e.x, e.y, p.x, p.y) <= reach * reach) {
        this.hitEnemy(e, p.damage, p.ammo, p.slowFactor, p.slowDuration, p.owner);
        hit = true;
      }
    }
    this.effects.push({ kind: "explosion", x1: p.x, y1: p.y, x2: p.splashRadius, y2: 0 });
    return hit;
  }

  private fireShell(t: Turret, x: number, y: number, ammo: Ammo): void {
    const def = t.def;
    const s = t.stats;
    this.projectiles.push({
      kind: "shell",
      x: t.x,
      y: t.y,
      tx: x,
      ty: y,
      targetId: -1,
      speed: def.projectileSpeed,
      damage: s.damage,
      ammo,
      splashRadius: (AMMO[ammo].splashRadius || def.splashRadius) * (s.splashRadius / def.splashRadius),
      slowFactor: s.slowFactor,
      slowDuration: s.slowDuration,
      alive: true,
      cluster: s.cluster,
      owner: t,
    });
  }

  private dropBomblets(p: Projectile): void {
    for (let i = 0; i < p.cluster; i++) {
      const a = (i / p.cluster) * Math.PI * 2;
      this.projectiles.push({
        ...p,
        tx: p.tx + Math.cos(a) * BOMBLET_DISTANCE,
        ty: p.ty + Math.sin(a) * BOMBLET_DISTANCE,
        x: p.tx,
        y: p.ty,
        speed: BOMBLET_SPEED,
        damage: p.damage * BOMBLET_DAMAGE_MUL,
        splashRadius: BOMBLET_SPLASH,
        alive: true,
        cluster: 0,
      });
    }
  }

  private useAbility(t: Turret, ability: AbilityDef, x: number, y: number, target: Enemy | null): void {
    t.abilityLeft = t.stats.abilityCooldown;
    this.effects.push({ kind: "muzzle", x1: t.x, y1: t.y, x2: x, y2: y });
    if (ability.id === "mortar") {
      this.fireShell(t, clamp(x, 0, this.map.width), clamp(y, 0, this.map.height), "normal");
      return;
    }
    const near = t.visible
      .filter((e) => e.alive && distSq(e.x, e.y, x, y) <= SHOTGUN_SPREAD * SHOTGUN_SPREAD)
      .sort((a, b) => distSq(a.x, a.y, x, y) - distSq(b.x, b.y, x, y));
    if (target && !near.includes(target)) near.unshift(target);
    const s = t.stats;
    for (let i = 0; i < s.pellets; i++) {
      const e = near.length > 0 ? near[i % near.length] : null;
      this.projectiles.push({
        kind: "bullet",
        x: t.x,
        y: t.y,
        tx: e?.x ?? x,
        ty: e?.y ?? y,
        targetId: e?.id ?? -1,
        speed: t.def.projectileSpeed,
        damage: s.damage,
        ammo: "normal",
        splashRadius: 0,
        slowFactor: s.slowFactor,
        slowDuration: s.slowDuration,
        alive: true,
        cluster: 0,
        owner: t,
      });
    }
  }

  private updateProjectile(p: Projectile): void {
    if (!p.alive) return;
    if (p.missile) {
      this.updateMissile(p);
      return;
    }
    if (p.barricade) return;
    const target = p.targetId >= 0 ? this.enemyById.get(p.targetId) : undefined;
    if (target?.alive) {
      p.tx = target.x;
      p.ty = target.y;
    }
    const step = p.speed * DT;
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const remaining = Math.hypot(dx, dy);
    if (remaining > step) {
      p.x += (dx / remaining) * step;
      p.y += (dy / remaining) * step;
      return;
    }
    p.x = p.tx;
    p.y = p.ty;
    p.alive = false;
    this.projectilesDirty = true;
    this.stats.shots++;
    if (p.kind === "shell") {
      if (!this.detonate(p)) this.stats.misses++;
      if (p.cluster > 0) this.dropBomblets(p);
    } else if (target?.alive) {
      this.hitEnemy(target, p.damage, p.ammo, p.slowFactor, p.slowDuration, p.owner);
      this.effects.push({ kind: "impact", x1: p.tx, y1: p.ty, x2: p.tx, y2: p.ty });
    } else {
      this.stats.misses++;
    }
  }

  private hitEnemy(e: Enemy, damage: number, ammo: Ammo, slowFactor: number, slowDuration: number, owner: Turret | null): void {
    const freeze = AMMO[ammo].freezeDuration;
    if (freeze > 0) {
      e.frozenLeft = Math.max(e.frozenLeft, freeze);
    } else if (slowDuration > 0) {
      e.slowFactor = Math.min(e.slowFactor, slowFactor);
      e.slowLeft = Math.max(e.slowLeft, slowDuration);
    }
    e.hits++;
    if (e.shield) {
      e.shield = false;
      e.lastDamageTime = this.time;
      return;
    }
    const boost = 1 + (owner && e.designateLeft > 0 ? owner.designateBoost : 0) + (e.pingLeft > 0 ? PING_AMP : 0) + (e.trapped ? KILL_ZONE_AMP : 0) + e.mistAmp;
    const dealt = damage * damageMultiplier(e, ammo) * boost;
    if (owner) owner.damageDealt += Math.min(Math.max(e.hp, 0), dealt);
    if (dealt > e.hp && e.alive) this.stats.overkill += dealt - Math.max(e.hp, 0);
    e.hp -= dealt;
    e.lastDamageTime = this.time;
    if (!this.stress) this.effects.push({ kind: "damage", x1: e.x, y1: e.y - e.def.radius, x2: dealt, y2: 0 });
    if (e.hp <= 0 && e.alive) this.kill(e);
  }

  private kill(e: Enemy): void {
    e.alive = false;
    this.enemiesDirty = true;
    const reward = Math.round(e.def.reward * (1 + this.killBonus(e)));
    this.water += reward;
    if (!this.stress) this.effects.push({ kind: "reward", x1: e.x, y1: e.y, x2: reward, y2: 0 });
    if (!this.stress) this.stats.kills[e.def.type] = (this.stats.kills[e.def.type] ?? 0) + 1;
    if (e.has("splitter")) {
      for (const offset of SPLIT_OFFSETS) this.spawnEnemy(SPLIT_CHILD, Math.max(0, e.dist + offset), e.hpMul, e.camo);
    }
  }

  /** Best purifier bonus for this kill: its mark, or a purifier it died next to. Bonuses don't stack. */
  private killBonus(e: Enemy): number {
    let bonus = e.markLeft > 0 ? e.markBonus : 0;
    for (const t of this.turrets) if (t.stats.killBonus > bonus && this.inAura(t, e.x, e.y, e.def.radius)) bonus = t.stats.killBonus;
    return bonus;
  }

  /** `from` is the turret, or the missile for guide(). */
  private decisionEnemy(e: Enemy, t: { x: number; y: number }): DecisionEnemy {
    return {
      id: e.id,
      hp: e.hp,
      maxHp: e.maxHp,
      traits: e.traitMask(),
      progress: e.dist / this.path.length,
      speed: e.speedNow,
      maxSpeed: e.def.speed,
      distance: Math.hypot(e.x - t.x, e.y - t.y),
      pathDist: e.dist,
      x: e.x,
      y: e.y,
    };
  }

  private request(t: Turret, enemies: Enemy[], hook: AbilityDef | null): DecisionRequest {
    return {
      turretId: t.id,
      type: t.def.type,
      x: t.x,
      y: t.y,
      angle: t.angle,
      home: t.home,
      road: this.path.nearestPoint(t.x, t.y),
      heat: t.heat,
      cooling: COOLING_LEVELS[t.coolLevel].rate,
      tiers: t.tiers,
      hook: hook?.id ?? null,
      enemies: enemies.map((e) => this.decisionEnemy(e, t)),
    };
  }

  /** Enemies an ability hook may target, first = furthest along the road. */
  private abilityTargets(t: Turret, ability: AbilityDef): Enemy[] {
    return ability.global ? this.globalTargets(t) : t.visible.filter((e) => e.alive).sort((a, b) => b.dist - a.dist);
  }

  private runDecisions(): void {
    const working = (t: Turret): boolean => t.stallLeft <= 0 && t.overheatLeft <= 0;
    const requests: DecisionRequest[] = [];
    this.hookEnemies.clear();
    for (const t of this.turrets) {
      const ability = t.stats.ability;
      if (!ability || t.abilityLeft > 0 || !working(t)) continue;
      const targets = this.abilityTargets(t, ability);
      if (targets.length === 0) continue;
      this.hookEnemies.set(t.id, targets);
      requests.push(this.request(t, targets, ability));
    }
    for (const t of this.turrets) {
      if (t.needsDecision && t.sinceDecision >= MIN_DECISION_INTERVAL && working(t)) {
        requests.push(this.request(t, t.visible.filter((e) => e.alive).sort((a, b) => b.dist - a.dist), null));
      }
    }
    const guided = new Map<number, { missile: Projectile; targets: Enemy[] }>();
    for (const p of this.projectiles) {
      const m = p.missile;
      const owner = p.owner;
      if (!m || !p.alive || !owner || m.guideLeft > 0 || !this.turrets.includes(owner)) continue;
      m.guideLeft = GUIDE_INTERVAL;
      const targets = this.globalTargets(owner);
      if (targets.length === 0) continue;
      guided.set(requests.length, { missile: p, targets });
      requests.push({
        ...this.request(owner, targets, null),
        x: p.x,
        y: p.y,
        angle: m.heading,
        hook: "guide",
        missile: { id: m.id, fuel: m.fuel },
        enemies: targets.map((e) => this.decisionEnemy(e, p)),
      });
    }
    if (requests.length === 0) return;
    const tick = this.tick;
    if (this.practice) for (const request of requests) this.lastRequests.set(request.turretId, { tick, request });
    const result = this.brain.decide(requests);
    for (const l of result.logs) l.tick = tick;
    this.logs.push(...result.logs);
    for (const l of result.logs) if (l.level === "error") this.pauseOnError(l.turretId, l.text);
    result.decisions.forEach((d, i) => {
      const g = guided.get(i);
      if (g) this.applyGuide(g.missile, d.action, g.targets);
    });
    for (const d of result.decisions) {
      const t = this.getTurret(d.turretId);
      if (!t || d.hook === "guide") continue;
      if (d.hook) {
        this.applyHook(t, d.action);
        continue;
      }
      t.needsDecision = false;
      t.sinceDecision = 0;
      t.firedThisAction = false;
      t.lastOps = d.ops;
      this.applyAction(t, d.action);
    }
  }

  /** guide()'s answer: a new enemy or point to home in on; anything else keeps the course. */
  private applyGuide(p: Projectile, a: Action, targets: Enemy[]): void {
    const m = p.missile;
    if (!m || !p.alive || a.kind !== "fire") return;
    if ("enemyId" in a.target) {
      const id = a.target.enemyId;
      const e = targets.find((x) => x.id === id && x.alive);
      if (!e) {
        if (p.owner) this.logs.push({ turretId: p.owner.id, level: "warn", text: `guide(): target #${id} is gone, kept course` });
        return;
      }
      p.targetId = e.id;
      m.point = false;
    } else if (Number.isFinite(a.target.x) && Number.isFinite(a.target.y)) {
      p.targetId = -1;
      p.tx = a.target.x;
      p.ty = a.target.y;
      m.point = true;
    }
  }

  private applyHook(t: Turret, a: Action): void {
    const ability = t.stats.ability;
    const targets = this.hookEnemies.get(t.id) ?? [];
    if (!ability) return;
    switch (a.kind) {
      case "default": {
        const e = targets.find((x) => x.alive);
        if (e) this.useAbility(t, ability, e.x, e.y, e);
        return;
      }
      case "fire": {
        if ("enemyId" in a.target) {
          const id = a.target.enemyId;
          const e = targets.find((x) => x.id === id && x.alive);
          if (!e) {
            this.stallWithError(t, `Target #${id} is not visible`);
            t.abilityLeft = ERROR_STALL;
            return;
          }
          this.useAbility(t, ability, e.x, e.y, e);
        } else if (Number.isFinite(a.target.x) && Number.isFinite(a.target.y)) {
          this.useAbility(t, ability, a.target.x, a.target.y, null);
        } else {
          this.stallWithError(t, "Invalid target point");
          t.abilityLeft = ERROR_STALL;
        }
        return;
      }
      case "error":
        t.abilityLeft = ERROR_STALL;
        return;
      default:
        t.abilityLeft = HOOK_HOLD_RETRY;
    }
  }

  private pauseOnError(turretId: number, text: string): void {
    if (this.phase === "wave" && !this.errorPause) this.errorPause = { turretId, text };
  }

  private stallWithError(t: Turret, text: string): void {
    this.logs.push({ turretId: t.id, level: "error", text });
    this.pauseOnError(t.id, text);
    t.stallLeft = ERROR_STALL;
    t.action = { kind: "error", stall: ERROR_STALL };
    t.lastDecision = "error";
  }

  private applyAction(t: Turret, a: Action): void {
    switch (a.kind) {
      case "fire": {
        if (!t.def.ammo.includes(a.ammo)) {
          this.stallWithError(t, `${t.def.name} can't use ${a.ammo} ammo`);
          return;
        }
        const rate = this.unlocks.has("thermal") && Number.isFinite(a.rate) ? clamp(a.rate, MIN_RATE, MAX_RATE) : 1;
        if ("enemyId" in a.target) {
          const id = a.target.enemyId;
          if (!t.visible.some((e) => e.id === id && e.alive)) {
            this.stallWithError(t, `Target #${id} is not visible`);
            return;
          }
          t.action = { kind: "fire", target: { enemyId: id }, ammo: a.ammo, rate };
          t.lastDecision = `fire #${id} ${a.ammo} x${rate}`;
        } else {
          const { x, y } = a.target;
          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            this.stallWithError(t, "Invalid target point");
            return;
          }
          let cx = clamp(x, 0, this.map.width);
          let cy = clamp(y, 0, this.map.height);
          const reach = t.range;
          const dist = Math.hypot(cx - t.x, cy - t.y);
          if (dist > reach) {
            cx = t.x + ((cx - t.x) / dist) * reach;
            cy = t.y + ((cy - t.y) / dist) * reach;
          }
          t.action = { kind: "fire", target: { x: cx, y: cy }, ammo: a.ammo, rate };
          t.lastDecision = `fire (${Math.round(cx)}, ${Math.round(cy)}) ${a.ammo} x${rate}`;
        }
        return;
      }
      case "wait": {
        const seconds = Number.isFinite(a.seconds) ? clamp(a.seconds, 0.05, 10) : 0.5;
        t.waitLeft = seconds;
        t.action = { kind: "wait", seconds };
        t.lastDecision = `wait ${seconds}s`;
        return;
      }
      case "scan": {
        const finite = (v: number): number => (Number.isFinite(v) ? v : 0);
        const width = Number.isFinite(a.width) ? clamp(a.width, MIN_WIDTH, MAX_WIDTH) : DEFAULT_WIDTH;
        const angle = normAngle(finite(a.angle));
        const left = normAngle(finite(a.left));
        const right = normAngle(finite(a.right));
        t.width = width;
        const clockwise = a.clockwise !== false;
        if (a.mode === "sweep") {
          // Counter-clockwise sweeps start at the right end and swing back.
          t.sweepPos = clockwise ? 0 : normAngle(right - left);
          t.sweepDir = clockwise ? 1 : -1;
        }
        t.action = { kind: "scan", mode: a.mode, width, angle, left, right, clockwise };
        t.lastDecision =
          a.mode === "hold"
            ? `scan hold ${Math.round(angle)}° w${width}`
            : a.mode === "spin"
              ? `scan spin${clockwise ? "" : " ccw"} w${width}`
              : `scan sweep ${Math.round(left)}°-${Math.round(right)}° w${width}`;
        return;
      }
      case "error":
      case "default": {
        const stall = a.kind === "error" && Number.isFinite(a.stall) ? a.stall : ERROR_STALL;
        t.stallLeft = clamp(stall, 0.1, 5);
        t.action = { kind: "error", stall: t.stallLeft };
        t.lastDecision = "error";
        return;
      }
    }
  }
}
