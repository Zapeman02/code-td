# Phase 6 — Performance, balance, final checks

Project: `/Users/kasperback/Desktop/Projects/code-td`. THIS file is the spec.

## Rules
- Keep all tests passing. Do not install anything. TypeScript strict, no `any`.
- Optimizations must not change game behaviour (existing sim tests are the guard).
- Read first: `src/sim/world.ts`, `src/sim/turret.ts`, `src/worker/gameWorker.ts`, `src/render/renderer.ts`, `src/data/rounds.ts`, `src/data/economy.ts`, `src/brain/fakeBrain.ts`.

## 1. Debug overlay
`F3` toggles a small overlay (top-left of the map, monospace, `data-testid="debug"`): FPS (rolling 1 s), avg `simMs` (rolling 1 s), enemies, projectiles, turrets. Persist nothing.

## 2. Stress mode (dev only)
URL `?stress=1` → after ready, the app sends `{ type: "stress" }` (add to protocol). Worker: new world, water 1 000 000, places 40 gunners/cannons/snipers/cryos on a grid of valid spots (use `canPlace`), unlocks everything, starts wave 1 and replaces its spawner with one that spawns basic/armored/fast alternately so that ~300 enemies are alive (spawn every 0.05 s while `enemies.length < 300`; enemies that leak don't cost hull in stress mode — add a `stress` flag on World checked in the leak branch). Speed 3.

## 3. Optimize the hot paths (measure before and after)
Sim (`world.ts`/`turret.ts`):
- No per-step allocation for vision: reuse one array per turret (`t.visible.length = 0` then push), cheap squared-distance reject before the angle check, and swap `prevVisible` / a reusable `Set` instead of `new Set` each step.
- `enemyById` map: reuse one `Map` (clear + set) and only rebuild when there are projectiles.
- Filter enemies/projectiles only when something died this step (track a dirty flag), in place (write index compaction) instead of `filter`.
Worker: reuse the snapshot `TurretView` objects only if simple; otherwise leave.
Renderer: confirm no allocations in per-enemy/per-projectile loops.

## 4. Perf test — `tests/e2e/perf.spec.ts`
Open `/?stress=1`, press F3, wait 10 s, read the overlay. Log FPS and simMs with `console.log` (they show in the test output). Assert only loose bounds (headless timing is noisy): avg simMs < 12 and FPS > 30. Report the measured numbers before and after optimization.

## 5. Balance bot — `tests/unit/balance.test.ts`
Headless sim with `FakeBrain`, no UI. A greedy bot:
- Build spots: fixed list of ~20 valid points along the path (verify each with `world.canPlace`; skip invalid ones).
- Build order cycling: gunner, gunner, cannon, sniper, cryo, gunner, cannon, sniper, …
- At each build phase, in this priority: buy "traits" before wave 6, "radar" before wave 15, "thermal" after wave 8; place the next turret while affordable and spots remain; else buy the cheapest affordable upgrade; else CPU nothing.
- `decideFn` "smart player": target = first enemy; ammo = pierce for gunner/sniper if armored bit set, explosive for cannon if splitter bit set, cryo ammo for cryo if fast bit set, else normal; rate 1.2 if heat < 60 else 0.8; when no enemies → `scan("hold")` toward the nearest path point with width 90.
- A "lazy player" variant: same placement, but default behaviour (first enemy, normal ammo, spin width 120), no unlocks.
Run both up to wave 30 (`step()` loops, cap 600 s simulated per wave). Print a table per wave: wave, hull, water, turrets.
Targets (tune until met):
- Smart bot reaches wave 30 (may lose some hull, but should lose at least 10 hull total over the game — it must not be trivial).
- Lazy bot loses between waves 12 and 22.
- Hull loss for the smart bot before wave 6 is ≤ 5.
Tuning knobs, in this order: group counts/intervals in `src/data/rounds.ts`, `START_WATER`, `WAVE_BONUS_BASE`, enemy `hp`/`reward` in `src/data/enemies.ts`. Do not change turret stats unless the targets are impossible otherwise. Keep each change small and record every change with the reason.
The test asserts the three targets. Mark it with a longer timeout.

## 6. Final
- `npm run check` passes (copy-pyodide + tsc + vitest + playwright).
- Report: before/after perf numbers, the final balance tables (short), every data change with reason, and any deviations.
