# Phase 1 — Simulation core (pure TypeScript)

Project: `/Users/kasperback/Desktop/Projects/code-td`. Read `PLAN.md` for context, but THIS file is the spec. Where they differ, this file wins.

## Rules
- Do NOT touch: `src/data/*`, `src/shared/*`, `src/brain/brain.ts`, configs, `package.json`. Do not install anything.
- `src/sim/` must never import DOM APIs, Pyodide, or anything from `src/ui`, `src/render`, `src/worker`.
- TypeScript strict. No `any`. No comments unless they explain *why*.
- Keep it simple: plain classes and functions, no extra patterns.
- When done: `npx tsc --noEmit` and `npx vitest run` must pass. Do not run Playwright.
- Another agent works in `src/brain/python/`, `src/brain/pyBrain.ts`, `tests/unit/brain*.test.ts`, `tests/unit/sandbox.test.ts` at the same time. Do not touch those.

## Existing files to read first (do not modify)
- `src/shared/codes.ts` — trait bits, ammo, scan modes, unlock keys, turret/enemy types, `DEFAULT_CODE`.
- `src/brain/brain.ts` — `Brain` interface, `DecisionRequest`, `Action`, `Decision`, `LogLine`.
- `src/data/towers.ts`, `enemies.ts`, `ammo.ts`, `unlocks.ts`, `economy.ts`, `maps.ts`, `rounds.ts` — all numbers.

## Conventions
- Units: px and seconds. Fixed step `DT = 1 / 60` (export from `src/sim/constants.ts`).
- Angles in degrees. 0 = right (+x), 90 = down (+y). Always normalized to `[0, 360)`.
- Enemy order "first" = largest `dist` (distance travelled along the path).

## Files to create

### `src/sim/constants.ts`
```ts
export const DT = 1 / 60;
```

### `src/sim/geometry.ts`
```ts
export function normAngle(a: number): number            // to [0,360)
export function angleDiff(from: number, to: number): number // shortest signed diff in (-180, 180]: ((to - from + 540) % 360) - 180, then if result === -180 return 180
export function angleTo(x1, y1, x2, y2): number          // normAngle(atan2(y2-y1, x2-x1) in degrees)
export function rotateToward(current, target, maxDelta): number // move by at most maxDelta along shortest direction, normalized
export function distSq(x1, y1, x2, y2): number
export function distToSegment(px, py, ax, ay, bx, by): number
export function rangeForWidth(baseRange: number, rangeMul: number, width: number): number
  // baseRange * rangeMul * Math.min(Math.sqrt(DEFAULT_WIDTH / width), MAX_RANGE_MUL)
export function clamp(v, min, max): number
```

### `src/sim/path.ts`
`class Path` built from `MapDef.path` points.
- `readonly points`, `readonly length` (total), private cumulative lengths array.
- `pointAt(d: number): { x: number; y: number; angle: number }` — clamp d to [0, length], binary search the segment, linear interpolate. `angle` = direction of that segment.
- `distanceTo(x, y): number` — min distance to any segment (use `distToSegment`).

### `src/sim/enemy.ts`
```ts
export class Enemy {
  alive = true;
  x = 0; y = 0; heading = 0;
  dist: number;            // along path
  hp: number; maxHp: number;
  shield: boolean;         // true for defs with "shielded" trait
  speedNow: number;
  slowFactor = 1; slowLeft = 0; frozenLeft = 0;
  lastDamageTime = -Infinity;
  hpMul: number;           // freeplay multiplier, inherited by split children
  constructor(readonly id: number, readonly def: EnemyDef, dist: number, hpMul: number)
  has(trait: Trait): boolean           // def.traits includes; "shielded" only while shield === true
  traitMask(): number                  // bitmask of has() traits
}
```
`hp = maxHp = def.hp * hpMul`, `speedNow = def.speed`.

`updateEnemy(e: Enemy, path: Path, time: number, dt: number): "moving" | "leaked"`:
1. If `frozenLeft > 0`: `frozenLeft -= dt`, `speedNow = 0`.
   Else if `slowLeft > 0`: `slowLeft -= dt`, `speedNow = def.speed * slowFactor`.
   Else `speedNow = def.speed`, `slowFactor = 1`.
2. `dist += speedNow * dt`; set x, y, heading from `path.pointAt(dist)`.
3. Regen: if `has("regen")` and `time - lastDamageTime >= REGEN_DELAY` → `hp = min(maxHp, hp + REGEN_RATE * dt)`.
4. If `dist >= path.length` → return `"leaked"`.

### `src/sim/turret.ts`
```ts
export interface TurretStats { damage; rangeMul; cooldown; splashRadius; turnSpeed; slowDuration; slowFactor; }
export function computeStats(def: TurretDef, level: number): TurretStats
```
Start from def values (`rangeMul = 1`). Apply mods of `def.upgrades[0..level-1]` in order: `damageAdd` adds, `rangeMul`/`cooldownMul`/`splashMul`/`turnMul`/`slowDurationMul` multiply, `slowFactor` overrides.

```ts
export type TurretAction = Action | { kind: "none" };

export class Turret {
  angle = 0;                // start facing right
  width = DEFAULT_WIDTH;
  heat = 0;
  level = 0; cpuLevel = 0;
  totalSpent: number;
  code = DEFAULT_CODE;
  stats: TurretStats;
  action: TurretAction = { kind: "none" };
  needsDecision = true;
  sinceDecision = Infinity;
  cooldownLeft = 0; waitLeft = 0; stallLeft = 0; overheatLeft = 0;
  firedThisAction = false;
  sweepPos = 0; sweepDir = 1;
  prevVisible = new Set<number>();
  lastDecision = "";        // human readable, e.g. "fire #12 pierce x1.5" / "scan hold 20° w60" / "wait 0.5s" / "error"
  lastOps = 0;
  constructor(readonly id: number, readonly def: TurretDef, readonly x: number, readonly y: number)
  get range(): number       // rangeForWidth(def.baseRange, stats.rangeMul, width)
  canSee(e: Enemy, radar: boolean): boolean
    // false if e.has("camo") && !radar; dist <= range + e.def.radius; if width >= 360 true; else |angleDiff(angle, angleTo(x,y,e.x,e.y))| <= width / 2
  resetForBuild(): void     // action none, needsDecision true, sinceDecision Infinity, heat 0, all timers 0, firedThisAction false, prevVisible cleared
}
```

### `src/sim/projectile.ts`
```ts
export interface Projectile {
  kind: ProjectileKind;          // "bullet" | "shell" | "frost" (hitscan never creates one)
  x: number; y: number;
  tx: number; ty: number;        // target point (updated each step while homing target alive)
  targetId: number;              // -1 for point/shell
  speed: number;
  damage: number;
  ammo: Ammo;
  splashRadius: number;          // shells only
  slowFactor: number; slowDuration: number;  // frost only
  alive: boolean;
}
```

### `src/sim/damage.ts`
```ts
export function damageMultiplier(e: Enemy, ammo: Ammo): number
  // 1; if e.has("armored") && !AMMO[ammo].armorPiercing → *= ARMOR_MUL; if e.has("splitter") → *= AMMO[ammo].splitterMul
```
Damage application lives in `World` (it needs water, ids, spawning) — see below.

### `src/sim/spawner.ts`
```ts
export class WaveSpawner {
  constructor(groups: readonly SpawnGroup[], readonly hpMul: number)
  /** Advances time and returns the enemy types to spawn this step, in order. */
  update(dt: number): EnemyType[]
  get done(): boolean   // all groups fully spawned
}
```
Internal: `time` starts at 0; per group `spawned` count. In `update`: `time += dt`; for each group, while `spawned < count && time >= delay + spawned * interval` → push enemy, `spawned++`.

### `src/sim/freeplay.ts`
```ts
export function mulberry32(seed: number): () => number   // standard mulberry32
export function freeplayWave(wave: number): { groups: SpawnGroup[]; hpMul: number }
```
`k = wave - WIN_WAVE` (k ≥ 1). `rand = mulberry32(wave)`. `hpMul = FREEPLAY.hpGrowth ** k`.
For `i` in `0..FREEPLAY.groupsPerWave-1`: enemy = `pool[Math.floor(rand() * pool.length)]`, count = `baseCount + countPerWave * k`, interval = `max(minInterval, baseInterval - intervalPerWave * k)`, delay = `i * 3`.
If `k % bossEvery === 0`: push `{ enemy: "boss", count: k / bossEvery, interval: 4, delay: 0 }`.

### `src/sim/world.ts` — the orchestrator
```ts
export type Phase = "build" | "wave" | "gameover";
export type GameEvent = { type: "waveStart" | "waveEnd" | "gameOver" | "win"; wave: number };
export type EffectKind = "tracer" | "explosion" | "impact" | "muzzle";
export interface Effect { kind: EffectKind; x1: number; y1: number; x2: number; y2: number; }
export interface CommandResult { ok: boolean; error?: string; }

export class World {
  readonly map: MapDef; readonly path: Path;
  water = START_WATER; hull = START_HULL;
  wave = 0;                       // last started wave
  phase: Phase = "build";
  time = 0;
  autoStart = false;
  won = false;
  unlocks = new Set<UnlockKey>();
  turrets: Turret[] = []; enemies: Enemy[] = []; projectiles: Projectile[] = [];
  effects: Effect[] = [];         // consumer drains (sets to []) each frame
  logs: LogLine[] = [];           // consumer drains
  events: GameEvent[] = [];       // consumer drains
  constructor(private readonly brain: Brain, map: MapDef = MAPS[0])
}
```
Constructor: build `Path`, call `brain.setPath(map.path)`, `brain.setUnlocks(this.unlocks)`.
Private counters `nextEnemyId = 1`, `nextTurretId = 1`, `spawner: WaveSpawner | null`, `autoStartLeft = -1`.

#### Commands (all return `CommandResult`; never throw)
- `canPlace(type, x, y): boolean` — `x,y` within `[TURRET_RADIUS, width - TURRET_RADIUS]` / height same; `path.distanceTo(x,y) >= map.pathWidth / 2 + TURRET_RADIUS`; distance to every other turret `>= 2 * TURRET_RADIUS`. Phase must not be "gameover".
- `placeTurret(type, x, y): CommandResult & { turretId?: number }` — errors: `"Can't build here"`, `"Not enough water"`. Creates turret, `totalSpent = cost`, `water -= cost`, `brain.install(id, DEFAULT_CODE, CPU_LEVELS[0].budget)`. Allowed in build and wave phase.
- `upgradeTurret(id)` — level < 3 else `"Max level"`; cost `def.upgrades[level].cost`; water check; `level++`, `totalSpent += cost`, recompute `stats`.
- `upgradeCpu(id)` — cpuLevel < CPU_LEVELS.length - 1 else `"Max CPU"`; cost `CPU_LEVELS[cpuLevel + 1].cost`; `cpuLevel++`, `totalSpent += cost`, `brain.setCpuBudget(id, CPU_LEVELS[cpuLevel].budget)`.
- `sellTurret(id)` — `water += Math.floor(totalSpent * SELL_RATIO)`, remove turret, `brain.remove(id)`.
- `buyUnlock(key)` — already owned → `"Already unlocked"`; water check; add; `brain.setUnlocks(this.unlocks)`.
- `deployCost(source): { cost: number; errors: ValidationError[] }` — `brain.validate(source)`; `cost = tokens * DEPLOY_COST_PER_TOKEN`.
- `deploy(id, source)` — phase must be "build" else `"Code can only be deployed between waves"`; if `source === turret.code` → ok, no cost; validate → errors → `{ ok: false, error: first error message }`; cost check `"Not enough water"`; `brain.install(id, source, CPU_LEVELS[cpuLevel].budget)` → if errors → fail without charging; else `water -= cost`, `turret.code = source`.
- `startWave()` — phase must be "build" (else `"Wave already running"`/game over). `wave++`. Groups: `wave <= WIN_WAVE ? ROUNDS[wave - 1] : freeplayWave(wave)`; hpMul 1 for normal waves. `spawner = new WaveSpawner(...)`, `phase = "wave"`, `autoStartLeft = -1`, every turret `resetForBuild()`, push event `waveStart`.
- `setAutoStart(on: boolean)`.
- `getTurret(id)`.

#### `step()` — one fixed step of DT
If phase "gameover": return.
If phase "build": if `autoStartLeft > 0` → decrease by DT, when `<= 0` → `startWave()`. Return.

Wave phase, in this exact order:
1. `time += DT`.
2. Spawn: for each type from `spawner.update(DT)` → `new Enemy(nextEnemyId++, ENEMIES[type], 0, spawner.hpMul)`, set its position via `path.pointAt(0)`.
3. Move enemies: `updateEnemy`. On `"leaked"`: `hull -= Math.min(Math.ceil(e.hp), MAX_LEAK_DAMAGE)`, `e.alive = false`.
4. If `hull <= 0`: `hull = 0`, `phase = "gameover"`, event `gameOver`, return.
5. Turrets: `updateTurret(t)` (below) for each.
6. Decisions: collect turrets with `needsDecision && sinceDecision >= MIN_DECISION_INTERVAL` and no `stallLeft`/`overheatLeft` active. If any: build `DecisionRequest[]` (below), call `brain.decide(requests)` ONCE, push its logs to `this.logs`, apply each decision (below).
7. Projectiles: `updateProjectile(p)`.
8. Cleanup: filter out dead enemies and projectiles (one `filter` each).
9. Wave end: if `spawner.done && enemies.length === 0` → `endWave()`.

`endWave()`: `water += WAVE_BONUS_BASE + wave`, `phase = "build"`, `projectiles = []`, every turret `resetForBuild()`, event `waveEnd`. If `wave === WIN_WAVE && !won` → `won = true`, event `win` (no autostart in this case). Else if `autoStart` → `autoStartLeft = AUTO_START_DELAY`.

#### `updateTurret(t)`
```
t.heat = max(0, t.heat - COOL_RATE * DT)
t.cooldownLeft = max(0, t.cooldownLeft - DT)
t.sinceDecision += DT
if t.overheatLeft > 0: t.overheatLeft -= DT; if <= 0 { overheatLeft = 0; needsDecision = true }; return
if t.stallLeft > 0:    t.stallLeft -= DT;    if <= 0 { stallLeft = 0;   needsDecision = true }; return
visible = enemies.filter(e => e.alive && t.canSee(e, unlocks.has("radar")))
switch t.action.kind:
  "none":  needsDecision = true
  "error": needsDecision = true            (stall already handled; reaching here means it ended)
  "wait":  waitLeft -= DT; if waitLeft <= 0 → needsDecision = true
  "scan":
     rotate (see below)
     if any visible id not in prevVisible → needsDecision = true
  "fire":
     target point: if target has enemyId → enemy must be in `visible`, else needsDecision = true and break; aim = enemy x,y. Else aim = point.
     desired = angleTo(t.x, t.y, aim)
     t.angle = rotateToward(t.angle, desired, stats.turnSpeed * DT)
     if t.firedThisAction: if cooldownLeft <= 0 → needsDecision = true
     else if |angleDiff(t.angle, desired)| <= AIM_TOLERANCE_DEG && cooldownLeft <= 0 → shoot(t, action, enemyOrNull); firedThisAction = true
t.prevVisible = new Set(visible ids)
```
Store `visible` on the turret (`t.visible: Enemy[]`, add this field) so step 6 can reuse it.

Scan rotation (`scanSpeed = stats.turnSpeed * SCAN_SPEED_MUL`):
- spin: `angle = normAngle(angle + scanSpeed * DT)`.
- sweep: `arc = normAngle(right - left)` (if 0, treat as hold at left). `sweepPos += sweepDir * scanSpeed * DT`; bounce at 0 and arc (clamp and flip `sweepDir`). `angle = rotateToward(angle, normAngle(left + sweepPos), stats.turnSpeed * DT)`.
- hold: `angle = rotateToward(angle, action.angle, stats.turnSpeed * DT)`.

#### `shoot(t, action, target: Enemy | null)`
1. Ammo: `cost = AMMO[ammo].cost`; if `water < cost` → ammo = "normal", log warn `"Not enough water for {ammo}, fired normal"`; else `water -= cost`.
2. `rate = action.rate`; `t.heat += def.heatPerShot * rate * rate`; `t.cooldownLeft = stats.cooldown / rate`.
3. If `heat >= MAX_HEAT` → `overheatLeft = OVERHEAT_TIME`, `heat = OVERHEAT_RESET_HEAT`, log warn `"Overheated! Cooling down 3s"`.
4. Effect `muzzle` at turret (x1,y1 = turret, x2,y2 = aim).
5. By `def.projectile`:
   - `"hitscan"`: effect `tracer` turret→aim. If target → `hitEnemy(target, ...)`. Else damage every alive enemy within 12 px of the point.
   - `"bullet"` / `"frost"`: projectile homing on target (`targetId = target?.id ?? -1`), start at turret x,y, `speed = def.projectileSpeed`.
   - `"shell"`: projectile to the fixed aim point (`targetId = -1`). `splashRadius = (AMMO[ammo].splashRadius || def.splashRadius) * (stats.splashRadius / def.splashRadius)` — i.e. use the ammo override if > 0, scaled by the upgrade splash multiplier.
   Damage = `stats.damage`. Frost carries `stats.slowFactor`, `stats.slowDuration`.

#### `updateProjectile(p)`
- If `targetId >= 0`: find enemy (keep a `Map<number, Enemy>` rebuilt each step, or linear search — keep it simple but O(1) is preferred); if alive → update `tx,ty` to its position.
- Move toward `(tx,ty)` by `speed * DT`. If remaining distance `<= speed * DT`:
  - shell → explode: every alive enemy (camo included) with distance ≤ `splashRadius + e.def.radius` → `hitEnemy`. Effect `explosion` (x1,y1 = point, x2 = radius).
  - bullet/frost → if target still alive → `hitEnemy(target)`, effect `impact`. Else nothing.
  - `p.alive = false`.

#### `hitEnemy(e, damage, ammo, slowFactor, slowDuration)`
1. Status (frost turret or cryo ammo): if `AMMO[ammo].freezeDuration > 0` → `e.frozenLeft = max(e.frozenLeft, freezeDuration)`; else if `slowDuration > 0` → `e.slowFactor = min(e.slowFactor, slowFactor)`, `e.slowLeft = max(e.slowLeft, slowDuration)`.
2. If `e.shield` → `e.shield = false`, `e.lastDamageTime = time`, return.
3. `e.hp -= damage * damageMultiplier(e, ammo)`; `e.lastDamageTime = time`.
4. If `e.hp <= 0 && e.alive` → `kill(e)`.

`kill(e)`: `alive = false`, `water += e.def.reward`. If `e.has("splitter")` → for each offset in `SPLIT_OFFSETS` spawn `new Enemy(nextEnemyId++, ENEMIES[SPLIT_CHILD], max(0, e.dist + offset), e.hpMul)` with position set from the path, push to `enemies`.
Note: spawning during the turret loop — push to `this.enemies` is fine because the filter happens in step 8.

#### Decision requests (step 6)
For each selected turret:
```ts
{
  turretId: t.id, type: t.def.type, x: t.x, y: t.y, angle: t.angle, heat: t.heat, level: t.level,
  enemies: t.visible (alive only) sorted by dist desc, mapped to {
    id, hp, maxHp, traits: e.traitMask(), progress: e.dist / path.length, speed: e.speedNow,
    distance: Math.hypot(e.x - t.x, e.y - t.y), pathDist: e.dist, x: e.x, y: e.y }
}
```

#### Applying a decision (defense in depth — never trust the brain)
Find turret (skip if sold). Set `needsDecision = false`, `sinceDecision = 0`, `firedThisAction = false`, `lastOps = ops`. Then by kind:
- `fire`:
  - ammo not in `def.ammo` → treat as error: log error `"{Name} can't use {ammo} ammo"`, `stallLeft = ERROR_STALL`, action error.
  - enemy target not in this turret's `visible` → log error `"Target #{id} is not visible"`, stall as above.
  - point target with non-finite coordinates → log error `"Invalid target point"`, stall. Finite points are clamped into the map bounds.
  - `rate`: if not finite → 1; if `!unlocks.has("thermal")` → 1; clamp to `[MIN_RATE, MAX_RATE]`.
  - OK → `action = { ...sanitized }`, `lastDecision = "fire #12 pierce x1.5"` (point: `"fire (x, y) normal x1"`).
- `wait`: seconds non-finite → 0.5; clamp `[0.05, 10]`; `waitLeft = seconds`; `lastDecision = "wait 0.5s"`.
- `scan`: width clamp `[MIN_WIDTH, MAX_WIDTH]` (non-finite → DEFAULT_WIDTH); normalize angle/left/right (non-finite → 0); `t.width = width`; for sweep: `sweepPos = 0`, `sweepDir = 1`; `lastDecision = "scan hold 20° w60"` / `"scan spin w120"` / `"scan sweep 0°-120° w40"`.
- `error`: `stallLeft = clamp(stall, 0.1, 5)`, `lastDecision = "error"`.

## FakeBrain — `src/brain/fakeBrain.ts`
For tests. Implements `Brain`:
```ts
export class FakeBrain implements Brain {
  decideFn: (req: DecisionRequest) => Action = (req) =>
    req.enemies.length ? { kind: "fire", target: { enemyId: req.enemies[0].id }, ammo: "normal", rate: 1 }
                       : { kind: "scan", mode: "spin", width: 120, angle: 0, left: 0, right: 0 };
  installed = new Map<number, string>(); budgets = new Map<number, number>();
  unlocks: ReadonlySet<UnlockKey> = new Set(); calls = 0; // number of decide() calls
  setPath() {} ; setUnlocks(u) { this.unlocks = u }
  install(id, source, budget) { installed.set; budgets.set; return [] }
  setCpuBudget(id, b) ; remove(id) { delete both }
  validate(source) { return { errors: source.includes("def action") ? [] : [{ line: 1, col: 0, message: "Define action" }], tokens: source.split(/\s+/).filter(Boolean).length } }
  decide(reqs) { calls++; return { decisions: reqs.map(r => ({ turretId: r.turretId, action: this.decideFn(r), ops: 1 })), logs: [] } }
}
```

## Tests — `tests/unit/sim.test.ts` (and split into more files if it gets long)
Use `FakeBrain`. Helper: `runSteps(world, seconds)`.
Required tests:
1. geometry: `angleDiff(350, 10) === 20`, `angleDiff(10, 350) === -20`, `rotateToward(0, 90, 30) === 30`, `rotateToward(10, 350, 30) === 340`, `rangeForWidth(120, 1, 120) === 120`, width 20 is capped at `2.5 * 120`.
2. path: `pointAt(0)` = first point, `pointAt(length)` = last point, a midpoint on the first segment, `length` equals the sum of segment lengths.
3. placement: on the path → false; near the path but outside → true; overlapping turret → false; not enough water → error.
4. enemy moves `speed * t` px in t seconds; slowed by 0.7 moves 70 %; frozen doesn't move.
5. damage: armored takes 25 % from normal, 100 % from pierce; shielded first hit only removes shield; splitter dies → 3 basic children spawned and reward paid; regen heals after 1.5 s without damage and not before.
6. leak: an enemy reaching the end reduces hull by `ceil(hp)`; hull ≤ 0 → phase "gameover" and event.
7. vision: enemy behind a turret with width 60 is not visible; with width 360 it is; camo invisible without radar, visible with radar.
8. heat: firing with rate 2 adds `heatPerShot * 4`; reaching 100 → overheatLeft = 3, heat = 50.
9. economy: upgrade costs and level increment; CPU upgrade calls `setCpuBudget` with 400; sell returns 70 % of totalSpent; buyUnlock calls `setUnlocks`; deploy outside build → error; deploy charges tokens; deploy with validation errors → not charged.
10. decisions are batched: with 3 turrets all needing a decision in the same step, `brain.calls` increases by exactly 1.
11. sanitizing: decision with ammo not allowed (gunner + "explosive") → turret stalls; target id not visible → stall; rate 5 without thermal → 1.
12. full wave: place 2 gunners next to the path at good spots (e.g. (250, 230) and (380, 400)), give 10 000 water, start wave 1, run up to 120 s → wave ends, phase "build", water increased by kills + bonus 101, events contain `waveStart` and `waveEnd`.
13. spawner: 3 enemies interval 1 delay 2 → spawned at t=2,3,4 and `done` afterwards.
14. freeplay: `freeplayWave(31)` is deterministic (same output twice), hpMul 1.12; wave 35 contains a boss group.

## Done when
`npx tsc --noEmit` and `npx vitest run` pass. Report: files created, test count, anything you had to deviate from (and why).
