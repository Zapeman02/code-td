import type { Action, Brain, DecisionRequest, LogLine, ValidationError } from "../brain/brain";
import { AMMO } from "../data/ammo";
import {
  AUTO_START_DELAY,
  DEPLOY_COST_PER_LINE,
  SELL_RATIO,
  START_HULL,
  START_WATER,
  WAVE_BONUS_BASE,
  WIN_WAVE,
} from "../data/economy";
import { ENEMIES, MAX_LEAK_DAMAGE, SPLIT_CHILD, SPLIT_OFFSETS } from "../data/enemies";
import { MAPS, type MapDef } from "../data/maps";
import { ROUNDS } from "../data/rounds";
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
} from "../data/towers";
import { UNLOCKS } from "../data/unlocks";
import { DEFAULT_CODE, type Ammo, type EnemyType, type TurretType, type UnlockKey } from "../shared/codes";
import { DT } from "./constants";
import { damageMultiplier } from "./damage";
import { Enemy, updateEnemy } from "./enemy";
import { freeplayWave } from "./freeplay";
import { angleDiff, angleTo, clamp, distSq, normAngle, rotateToward } from "./geometry";
import { Path } from "./path";
import type { Projectile } from "./projectile";
import { StressSpawner, WaveSpawner, type Spawner } from "./spawner";
import { Turret, computeStats } from "./turret";

export type Phase = "build" | "wave" | "gameover";
export type GameEvent = { type: "waveStart" | "waveEnd" | "gameOver" | "win"; wave: number };
export type EffectKind = "tracer" | "explosion" | "impact" | "muzzle";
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
  readonly map: MapDef;
  readonly path: Path;
  water = START_WATER;
  hull = START_HULL;
  wave = 0;
  phase: Phase = "build";
  time = 0;
  autoStart = false;
  won = false;
  stress = false;
  unlocks = new Set<UnlockKey>();
  turrets: Turret[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  effects: Effect[] = [];
  logs: LogLine[] = [];
  events: GameEvent[] = [];
  errorPause: ErrorPause | null = null;

  private nextEnemyId = 1;
  private nextTurretId = 1;
  private spawner: Spawner | null = null;
  private autoStartLeft = -1;
  private readonly enemyById = new Map<number, Enemy>();
  private enemiesDirty = false;
  private projectilesDirty = false;

  constructor(private readonly brain: Brain, map: MapDef = MAPS[0]) {
    this.map = map;
    this.path = new Path(map.path);
    brain.setPath(map.path);
    brain.setUnlocks(this.unlocks);
  }

  getTurret(id: number): Turret | undefined {
    return this.turrets.find((t) => t.id === id);
  }

  canPlace(_type: TurretType, x: number, y: number): boolean {
    if (this.phase === "gameover") return false;
    const r = TURRET_RADIUS;
    if (x < r || x > this.map.width - r || y < r || y > this.map.height - r) return false;
    if (this.path.distanceTo(x, y) < this.map.pathWidth / 2 + r) return false;
    return this.turrets.every((t) => distSq(t.x, t.y, x, y) >= 4 * r * r);
  }

  placeTurret(type: TurretType, x: number, y: number): CommandResult & { turretId?: number } {
    if (!this.canPlace(type, x, y)) return fail("Can't build here");
    const def = TURRETS[type];
    if (this.water < def.cost) return fail("Not enough water");
    const turret = new Turret(this.nextTurretId++, def, x, y);
    this.water -= def.cost;
    this.turrets.push(turret);
    this.brain.install(turret.id, DEFAULT_CODE, CPU_LEVELS[0].budget);
    return { ok: true, turretId: turret.id };
  }

  restoreTurret(saved: { id: number; type: TurretType; x: number; y: number; angle: number; level: number; cpuLevel: number; coolLevel?: number; code: string; totalSpent: number }): void {
    const t = new Turret(saved.id, TURRETS[saved.type], saved.x, saved.y);
    t.angle = saved.angle;
    t.level = saved.level;
    t.cpuLevel = saved.cpuLevel;
    t.coolLevel = saved.coolLevel ?? 0;
    t.totalSpent = saved.totalSpent;
    t.code = saved.code;
    t.stats = computeStats(t.def, t.level);
    this.turrets.push(t);
    this.nextTurretId = Math.max(this.nextTurretId, saved.id + 1);
    const errors = this.brain.install(t.id, t.code, CPU_LEVELS[t.cpuLevel].budget);
    if (errors.length > 0) {
      t.code = DEFAULT_CODE;
      this.brain.install(t.id, DEFAULT_CODE, CPU_LEVELS[t.cpuLevel].budget);
    }
  }

  upgradeTurret(id: number): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (t.level >= 3) return fail("Max level");
    const cost = t.def.upgrades[t.level].cost;
    if (this.water < cost) return fail("Not enough water");
    this.water -= cost;
    t.level++;
    t.totalSpent += cost;
    t.stats = computeStats(t.def, t.level);
    return OK;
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

  buyUnlock(key: UnlockKey): CommandResult {
    if (this.unlocks.has(key)) return fail("Already unlocked");
    const def = UNLOCKS.find((u) => u.key === key);
    if (!def) return fail("Unknown unlock");
    if (this.water < def.cost) return fail("Not enough water");
    this.water -= def.cost;
    this.unlocks.add(key);
    this.brain.setUnlocks(this.unlocks);
    return OK;
  }

  deployCost(source: string): { cost: number; lines: number; errors: ValidationError[] } {
    const v = this.brain.validate(source);
    return { cost: v.lines * DEPLOY_COST_PER_LINE, lines: v.lines, errors: v.errors };
  }

  /** During a running wave the code is queued and installed when the wave ends. */
  deploy(id: number, source: string): CommandResult {
    const t = this.getTurret(id);
    if (!t) return fail("No such turret");
    if (this.phase === "wave" && !this.errorPause) return this.queueDeploy(t, source);
    if (this.phase !== "build" && !this.errorPause) return fail("Code can only be deployed between waves");
    return this.installCode(t, source);
  }

  private queueDeploy(t: Turret, source: string): CommandResult {
    if (source === t.code) {
      t.queuedCode = null;
      return OK;
    }
    const { errors } = this.deployCost(source);
    if (errors.length > 0) return fail(errors[0].message);
    t.queuedCode = source;
    return OK;
  }

  private installCode(t: Turret, source: string): CommandResult {
    t.queuedCode = null;
    if (source === t.code) return OK;
    const { cost, errors } = this.deployCost(source);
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
      const cost = this.deployCost(source).cost;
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
    this.wave++;
    if (this.wave <= WIN_WAVE) {
      this.spawner = new WaveSpawner(ROUNDS[this.wave - 1], 1);
    } else {
      const fp = freeplayWave(this.wave);
      this.spawner = new WaveSpawner(fp.groups, fp.hpMul);
    }
    this.phase = "wave";
    this.autoStartLeft = -1;
    for (const t of this.turrets) t.resetForBuild();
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

    for (const type of spawner.update(DT)) {
      this.spawnEnemy(type, 0, spawner.hpMul);
    }

    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (updateEnemy(e, this.path, this.time, DT) === "leaked") {
        if (!this.stress) this.hull -= Math.min(Math.ceil(e.hp), MAX_LEAK_DAMAGE);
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

  private spawnEnemy(type: EnemyType, dist: number, hpMul: number): void {
    const e = new Enemy(this.nextEnemyId++, ENEMIES[type], dist, hpMul);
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
    this.events.push({ type: "waveEnd", wave: this.wave });
    if (this.wave === WIN_WAVE && !this.won) {
      this.won = true;
      this.events.push({ type: "win", wave: this.wave });
    } else if (this.autoStart) {
      this.autoStartLeft = AUTO_START_DELAY;
    }
  }

  private updateTurret(t: Turret): void {
    const waiting = t.action.kind === "wait" && t.overheatLeft <= 0;
    t.heat = Math.max(0, t.heat - COOLING_LEVELS[t.coolLevel].rate * (waiting ? WAIT_COOL_MUL : 1) * DT);
    t.cooldownLeft = Math.max(0, t.cooldownLeft - DT);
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
    const radar = this.unlocks.has("radar");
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
          t.angle = normAngle(t.angle + scanSpeed * DT);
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
    t.heat += def.heatPerShot * rate * rate;
    t.cooldownLeft = t.stats.cooldown / rate;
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
        if (target) {
          this.hitEnemy(target, s.damage, ammo, s.slowFactor, s.slowDuration);
        } else {
          const r = HITSCAN_POINT_RADIUS;
          const count = this.enemies.length;
          for (let i = 0; i < count; i++) {
            const e = this.enemies[i];
            if (e.alive && distSq(e.x, e.y, ax, ay) <= r * r) this.hitEnemy(e, s.damage, ammo, s.slowFactor, s.slowDuration);
          }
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
        });
        break;
      case "shell":
        this.projectiles.push({
          kind: "shell",
          x: t.x,
          y: t.y,
          tx: ax,
          ty: ay,
          targetId: -1,
          speed: def.projectileSpeed,
          damage: s.damage,
          ammo,
          splashRadius: (AMMO[ammo].splashRadius || def.splashRadius) * (s.splashRadius / def.splashRadius),
          slowFactor: s.slowFactor,
          slowDuration: s.slowDuration,
          alive: true,
        });
        break;
    }
  }

  private updateProjectile(p: Projectile): void {
    if (!p.alive) return;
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
    if (p.kind === "shell") {
      const count = this.enemies.length;
      for (let i = 0; i < count; i++) {
        const e = this.enemies[i];
        if (!e.alive) continue;
        const reach = p.splashRadius + e.def.radius;
        if (distSq(e.x, e.y, p.tx, p.ty) <= reach * reach) this.hitEnemy(e, p.damage, p.ammo, p.slowFactor, p.slowDuration);
      }
      this.effects.push({ kind: "explosion", x1: p.tx, y1: p.ty, x2: p.splashRadius, y2: 0 });
    } else if (target?.alive) {
      this.hitEnemy(target, p.damage, p.ammo, p.slowFactor, p.slowDuration);
      this.effects.push({ kind: "impact", x1: p.tx, y1: p.ty, x2: p.tx, y2: p.ty });
    }
  }

  private hitEnemy(e: Enemy, damage: number, ammo: Ammo, slowFactor: number, slowDuration: number): void {
    const freeze = AMMO[ammo].freezeDuration;
    if (freeze > 0) {
      e.frozenLeft = Math.max(e.frozenLeft, freeze);
    } else if (slowDuration > 0) {
      e.slowFactor = Math.min(e.slowFactor, slowFactor);
      e.slowLeft = Math.max(e.slowLeft, slowDuration);
    }
    if (e.shield) {
      e.shield = false;
      e.lastDamageTime = this.time;
      return;
    }
    e.hp -= damage * damageMultiplier(e, ammo);
    e.lastDamageTime = this.time;
    if (e.hp <= 0 && e.alive) this.kill(e);
  }

  private kill(e: Enemy): void {
    e.alive = false;
    this.enemiesDirty = true;
    this.water += e.def.reward;
    if (e.has("splitter")) {
      for (const offset of SPLIT_OFFSETS) this.spawnEnemy(SPLIT_CHILD, Math.max(0, e.dist + offset), e.hpMul);
    }
  }

  private runDecisions(): void {
    const ready = this.turrets.filter(
      (t) => t.needsDecision && t.sinceDecision >= MIN_DECISION_INTERVAL && t.stallLeft <= 0 && t.overheatLeft <= 0,
    );
    if (ready.length === 0) return;
    const requests: DecisionRequest[] = ready.map((t) => ({
      turretId: t.id,
      type: t.def.type,
      x: t.x,
      y: t.y,
      angle: t.angle,
      heat: t.heat,
      cooling: COOLING_LEVELS[t.coolLevel].rate,
      level: t.level,
      enemies: t.visible
        .filter((e) => e.alive)
        .sort((a, b) => b.dist - a.dist)
        .map((e) => ({
          id: e.id,
          hp: e.hp,
          maxHp: e.maxHp,
          traits: e.traitMask(),
          progress: e.dist / this.path.length,
          speed: e.speedNow,
          distance: Math.hypot(e.x - t.x, e.y - t.y),
          pathDist: e.dist,
          x: e.x,
          y: e.y,
        })),
    }));
    const result = this.brain.decide(requests);
    this.logs.push(...result.logs);
    for (const l of result.logs) if (l.level === "error") this.pauseOnError(l.turretId, l.text);
    for (const d of result.decisions) {
      const t = this.getTurret(d.turretId);
      if (!t) continue;
      t.needsDecision = false;
      t.sinceDecision = 0;
      t.firedThisAction = false;
      t.lastOps = d.ops;
      this.applyAction(t, d.action);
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
          const cx = clamp(x, 0, this.map.width);
          const cy = clamp(y, 0, this.map.height);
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
        if (a.mode === "sweep") {
          t.sweepPos = 0;
          t.sweepDir = 1;
        }
        t.action = { kind: "scan", mode: a.mode, width, angle, left, right };
        t.lastDecision =
          a.mode === "hold"
            ? `scan hold ${Math.round(angle)}° w${width}`
            : a.mode === "spin"
              ? `scan spin w${width}`
              : `scan sweep ${Math.round(left)}°-${Math.round(right)}° w${width}`;
        return;
      }
      case "error": {
        t.stallLeft = clamp(Number.isFinite(a.stall) ? a.stall : ERROR_STALL, 0.1, 5);
        t.action = { kind: "error", stall: t.stallLeft };
        t.lastDecision = "error";
        return;
      }
    }
  }
}
