# Phase 3 — Worker, protocol, client, renderer, game loop

Project: `/Users/kasperback/Desktop/Projects/code-td`. THIS file is the spec. Read `PLAN.md` for context.

## Rules
- Do NOT change behaviour in `src/sim/*`, `src/data/*`, `src/shared/*`, `src/brain/brain.ts`, configs. Small additive changes to `src/sim/world.ts` are allowed only where this spec says so.
- Do not install anything. TypeScript strict, no `any`. No comments unless they explain *why*.
- Read first: `src/brain/brain.ts`, `src/brain/pyBrain.ts`, `src/sim/world.ts`, `src/sim/turret.ts`, `src/sim/enemy.ts`, `src/sim/projectile.ts`, `src/data/*`, `src/shared/codes.ts`, and `design/moodboard-v2.html` (visual reference — the renderer must look like it).

## Architecture
```
main thread                                   worker (module)
GameClient ──postMessage(ToWorker)──────────▶ gameWorker.ts: Pyodide + PyBrain + World
  rAF loop: sends {frame, dt}, ONE in flight   steps World, posts snapshot (transferable buffers)
  watchdog interval (SharedArrayBuffer)  ◀──── FromWorker
Renderer draws latest snapshot on <canvas>
```

## 1. `src/worker/protocol.ts`
```ts
import type { LogLine, ValidationError } from "../brain/brain";
import type { GameEvent, Phase } from "../sim/world";
import type { TurretType, UnlockKey } from "../shared/codes";

export type Speed = 1 | 2 | 3;

export type ToWorker =
  | { type: "init"; watchdog: SharedArrayBuffer | null }
  | { type: "frame"; dt: number }
  | { type: "place"; turretType: TurretType; x: number; y: number }
  | { type: "upgrade"; id: number }
  | { type: "upgradeCpu"; id: number }
  | { type: "sell"; id: number }
  | { type: "startWave" }
  | { type: "setSpeed"; speed: Speed }
  | { type: "setAutoStart"; on: boolean }
  | { type: "buyUnlock"; key: UnlockKey }
  | { type: "validate"; reqId: number; source: string }
  | { type: "deploy"; reqId: number; id: number; source: string }
  | { type: "getCode"; reqId: number; id: number };

export type TurretState = "idle" | "scan" | "fire" | "wait" | "stall" | "overheat";

export interface TurretView {
  id: number; type: TurretType; x: number; y: number; angle: number; width: number; range: number;
  heat: number; level: number; cpuLevel: number; cpuBudget: number; state: TurretState;
  lastDecision: string; lastOps: number; totalSpent: number; sellValue: number;
}

export interface Snapshot {
  water: number; hull: number; wave: number; phase: Phase; speed: Speed; autoStart: boolean; won: boolean;
  unlocks: UnlockKey[]; turrets: TurretView[];
  enemyCount: number; projectileCount: number; effectCount: number;
  simMs: number;            // time spent stepping the world for this frame
}

export const ENEMY_STRIDE = 7;      // [typeIndex, x, y, heading, hpRatio, flags, radius]
export const PROJECTILE_STRIDE = 4; // [kindIndex, x, y, angle]
export const EFFECT_STRIDE = 5;     // [kindIndex, x1, y1, x2, y2]
export const ENEMY_FLAG = { shield: 1, frozen: 2, slowed: 4, camo: 8 } as const;
export const PROJECTILE_KINDS = ["bullet", "shell", "frost"] as const;
export const EFFECT_KINDS = ["tracer", "explosion", "impact", "muzzle"] as const;

export type FromWorker =
  | { type: "progress"; text: string }
  | { type: "ready"; watchdog: boolean }
  | { type: "snapshot"; snap: Snapshot; enemies: Float32Array; projectiles: Float32Array; effects: Float32Array }
  | { type: "commandResult"; command: ToWorker["type"]; ok: boolean; error?: string; turretId?: number }
  | { type: "validateResult"; reqId: number; errors: ValidationError[]; tokens: number; cost: number }
  | { type: "deployResult"; reqId: number; ok: boolean; error?: string }
  | { type: "code"; reqId: number; source: string }
  | { type: "logs"; lines: LogLine[] }
  | { type: "events"; events: GameEvent[] }
  | { type: "fatal"; message: string };
```
`typeIndex` = index in `ENEMY_TYPES` (`src/shared/codes.ts`). `hpRatio` = hp / maxHp. Effect kinds as in `World`.

## 2. Watchdog support in `src/brain/pyBrain.ts` (additive change)
Add:
```ts
setWatchdog(shared: SharedArrayBuffer): void
```
- `interrupt = new Int32Array(shared, 0, 1)` → `this.py.setInterruptBuffer(interrupt)`.
- `busy = new Int32Array(shared, 4, 1)`.
- In `decide()` and `install()`: before calling Python: `Atomics.store(interrupt, 0, 0)` and `Atomics.store(busy, 0, (Date.now() % 1_000_000_000) || 1)`; in `finally`: `Atomics.store(busy, 0, 0)`, `Atomics.store(interrupt, 0, 0)`.
Main thread side (in GameClient): `setInterval(10ms)`: `const start = Atomics.load(busy, 0); if (start !== 0 && (Date.now() % 1_000_000_000) - start > 50) Atomics.store(interrupt, 0, 2);` (2 = SIGINT).
Only when `crossOriginIsolated && typeof SharedArrayBuffer !== "undefined"`; otherwise pass `null` and log `console.warn("Watchdog disabled: not cross-origin isolated")`.
Add a unit test in `tests/unit/brain.test.ts`: setting the interrupt (`Atomics.store(..., 2)`) from a `setTimeout` is not possible in a single thread, so instead test only that `setWatchdog` + normal `decide` still works and `busy` is 0 afterwards.

## 3. `src/worker/gameWorker.ts`
- Module worker. On `init`:
  1. post `progress` "Loading Python…".
  2. `const mod = (await import(/* @vite-ignore */ `${self.location.origin}/pyodide/pyodide.mjs`)) as typeof import("pyodide");`
     `const py = await mod.loadPyodide({ indexURL: "/pyodide/" });`
  3. post `progress` "Booting turrets…". `brain = new PyBrain(py)`; if watchdog buffer → `brain.setWatchdog(buf)`.
  4. `world = new World(brain)`. post `ready`.
  Any error → post `fatal` with the message.
- Speed state `speed: Speed = 1`, accumulator `acc = 0`.
- `frame`: `t0 = performance.now()`; `acc += Math.min(dt, 0.1) * speed`; `steps = Math.min(Math.floor(acc / DT), 12)`; `acc -= steps * DT` (if steps hit the cap, set `acc = 0`); run `world.step()` `steps` times; `simMs = performance.now() - t0`. Then post, in this order: `logs` (if any, drain `world.logs`), `events` (if any, drain `world.events`), `snapshot` (drain `world.effects` into the buffer). Transfer the three `Float32Array` buffers (`postMessage(msg, [a.buffer, b.buffer, c.buffer])`).
- Commands map 1:1 to `World` methods and reply `commandResult` (`place` includes `turretId`). `setSpeed`/`setAutoStart` reply too.
- `validate`: `const { cost, errors } = world.deployCost(source)` → `validateResult` with tokens = cost / DEPLOY_COST_PER_TOKEN.
- `deploy` → `world.deploy(id, source)` → `deployResult`.
- `getCode` → turret's `code` (empty string if missing).
- Before `ready`, ignore everything except `init`.
- `TurretView.state`: overheatLeft > 0 → "overheat"; stallLeft > 0 → "stall"; else action kind: none → "idle", fire → "fire", wait → "wait", scan → "scan", error → "stall". `sellValue = Math.floor(totalSpent * SELL_RATIO)`. `cpuBudget = CPU_LEVELS[cpuLevel].budget`.
- Enemy flags: shield if `e.shield`; frozen if `frozenLeft > 0`; slowed if `slowLeft > 0`; camo if `e.has("camo")`.
- Projectile angle = direction of travel (`angleTo(x, y, tx, ty)`).

## 4. `src/game/client.ts` — `GameClient`
```ts
export class GameClient {
  snapshot: Snapshot | null = null;
  enemies = new Float32Array(0); projectiles = new Float32Array(0);
  onReady?: (watchdog: boolean) => void;
  onProgress?: (text: string) => void;
  onFatal?: (message: string) => void;
  onSnapshot?: () => void;
  onEffects?: (effects: Float32Array) => void;
  onLogs?: (lines: LogLine[]) => void;
  onEvents?: (events: GameEvent[]) => void;
  onCommandResult?: (r: Extract<FromWorker, { type: "commandResult" }>) => void;
  start(): void                         // create worker, watchdog, send init, start rAF loop
  send(msg: Exclude<ToWorker, { reqId: number } | { type: "init" } | { type: "frame" }>): void
  validate(source: string): Promise<{ errors: ValidationError[]; tokens: number; cost: number }>
  deploy(id: number, source: string): Promise<{ ok: boolean; error?: string }>
  getCode(id: number): Promise<string>
  dispose(): void                       // terminate worker, clearInterval, cancelAnimationFrame
}
```
- Worker: `new Worker(new URL("../worker/gameWorker.ts", import.meta.url), { type: "module" })`.
- rAF loop: compute `dt` from rAF timestamps (seconds); only post `frame` when no frame is in flight (`inFlight` flag cleared on `snapshot`); if a frame is skipped, accumulate the dt and send the sum next time.
- Request/response with incrementing `reqId` and a `Map<number, resolver>`.
- `main.ts` must call `client.dispose()` on `pagehide`.

## 5. Renderer — `src/render/`
Canvas: 1000 × 720 logical px; scale backing store by `devicePixelRatio` (`ctx.setTransform(dpr,0,0,dpr,0,0)`).

### `background.ts` — `renderBackground(map: MapDef): HTMLCanvasElement` (done ONCE, cached)
Port the look of `design/moodboard-v2.html` to Canvas 2D (no SVG filters at runtime):
1. Base fill `#c49c62`.
2. Dune shading: low-frequency value noise (write a tiny seeded value-noise + 3 octaves; x frequency ≈ 0.004, y ≈ 0.012 like the moodboard) drawn into an `ImageData` at quarter resolution, then scaled up with smoothing → darker/lighter sand blotches (dark `#8a6638`, light `#e2c995`, low alpha).
3. A few dune ridge strokes (light `#e2c995` α .45 and a dark offset `#8a6638` α .35), positions like the moodboard.
4. Road along `map.path`: stroke `#8b6a3f` α .55 width `pathWidth + 14`, then `#a37d4a` width `pathWidth`, round joins.
5. Tire tracks: per path segment, two dashed lines offset ±9 px along the segment normal, `#6e5130` α .7, width 3, dash [3, 4].
6. Rocks (polygons `#6e5236` + lighter facet `#8a6a46`), one wreck (rotated hatched rectangle), bones — placed with a seeded PRNG at positions at least `pathWidth/2 + 40` px from the path.
7. Grain: full-resolution per-pixel random noise, brown, alpha ≈ 0.08–0.12.
8. Vignette: radial gradient transparent at 60 % → `#1a0d04` α .65 at the edge.

### `sprites.ts`
Pre-render sprites to small offscreen canvases once (cache by key), style per moodboard v2 (scrap metal, rivets, rust accents, dark outlines, drop shadow):
- Turret bases per type (gunner octagon, cannon square plate with hatch stripe, sniper hex, cryo round with blue core) and barrels/heads per type (drawn separately so they rotate).
- Level pips: 0–3 small rust squares drawn under the base.
- Enemies per type, top-down vehicles facing +x: basic = bike, fast = orange buggy, armored = grey plated truck with rivets and hatch, shielded = brown crawler, splitter = long hauler with 3 cargo boxes, camo = sand-coloured runner, regen = truck with a green cross, boss = big dark war rig (radius 20) with spikes.
Exports `drawTurret(ctx, view: TurretView)` and `drawEnemy(ctx, typeIndex, x, y, heading, radius)`.

### `renderer.ts`
```ts
export interface RenderUi {
  selectedId: number | null;
  placement: { type: TurretType; x: number; y: number; valid: boolean } | null;
  showAllCones: boolean;
}
export class Renderer {
  constructor(canvas: HTMLCanvasElement, map: MapDef)
  addEffects(effects: Float32Array): void   // keep with spawn time; lifetimes: tracer 0.08 s, muzzle 0.06 s, impact 0.15 s, explosion 0.35 s
  render(client: GameClient, ui: RenderUi, now: number): void
}
```
Draw order: background → vision cones → road-level effects (explosion scorch) → enemies → turrets → projectiles → effects → placement ghost.
- Vision cone: sector from the turret, radius `range`, angle ± width/2 (full circle when width ≥ 360). Selected: fill linear/radial gradient `#fff2d0` α .28 → .04 and dashed edge `#fff2d0` α .55 [2, 5]. All cones (toggle): fill α .06, no edge.
- Turret: shadow, base, level pips, rotated head. Heat > 70: reddish glow over the barrel (alpha by heat). State overheat: small steam puffs; stall: amber "!" above.
- Enemy: sprite rotated by heading; camo α .45; frozen: blue overlay; slowed: pale blue ring; shield: dashed arc `#c9e3e6` in front (like moodboard); hp bar (24 × 3 px, above) only when hpRatio < 1, colour bone → rust.
- Projectiles: bullet = 6 px bright `#ffe2a8` streak along the angle; shell = dark circle r4 with a small shadow; frost = pale blue dot r3.
- Effects: tracer = line `#ffe2a8` fading; muzzle = small bright flash at the barrel; impact = 3 sparks; explosion = expanding ring + dusty fill fading (radius from x2).
- Placement ghost: turret sprite α .6, cone with DEFAULT_WIDTH facing right + thin circle at `baseRange`; red tint and red circle when invalid.
- Performance: no allocations per enemy per frame (no closures, no new arrays in the hot loop); use `drawImage` with `setTransform`/`rotate` only.

## 6. Minimal `src/main.ts` + `src/style.css` (temporary; phase 4 replaces the UI)
- Full-page dark background `#0d0b09`. Centered 1280 × 720 container: canvas 1000 × 720 on the left, a 280 px placeholder sidebar on the right showing water / hull / wave as text (ids `hud-water`, `hud-hull`, `hud-wave`).
- Loading overlay (`#loading`) showing progress text; hidden on `ready`.
- Click on canvas → `place` gunner at that point. Space → `startWave`. Keys `1`/`2`/`3` → speed.
- `window.addEventListener("pagehide", () => client.dispose())`.

## 7. E2E test — `tests/e2e/play.spec.ts`
Replace `tests/e2e/smoke.spec.ts` (delete it).
1. Goto `/`, wait for `#loading` to be hidden (timeout 45 s).
2. Click the canvas at (250, 230) and (380, 400) (canvas-relative), wait for `#hud-water` to show 250 (650 − 2 × 200).
3. Press Space; wait until the wave text shows 1 and later (timeout 60 s, use speed 3 by pressing `3` first) until water is greater than 250 + 101 (wave bonus) — i.e. the wave finished and enemies were killed.
4. Take a screenshot to `test-results/phase3.png`.
Also check `crossOriginIsolated` is true in the page.

## Done when
`npx tsc --noEmit`, `npx vitest run`, `npx playwright test` all pass. Open `test-results/phase3.png` and check it looks like the moodboard (sand, road, scrap turrets, vehicles). Report files created, results, and anything that deviates.
