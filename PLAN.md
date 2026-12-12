# Code TD — Plan

Browser tower defense (desktop only, Bloons-TD-style UI) where every turret is controlled by a small Python function the player writes.

## 1. Tech stack

| Part | Choice |
|---|---|
| Language | TypeScript (strict) |
| Build/dev | Vite |
| Rendering | Canvas 2D, main thread |
| Simulation + Python | One Web Worker running both the sim and Pyodide (synchronous Python calls, no async round-trips) |
| Code editor | CodeMirror 6 + `@codemirror/lang-python` |
| Unit tests | Vitest (sim in plain TS, Python layer via Pyodide in Node) |
| E2E | Playwright (headless Chromium) |
| Save | localStorage (main thread) |

Dependencies to install (needs approval): `vite`, `typescript`, `vitest`, `@playwright/test`, `pyodide`, `codemirror`, `@codemirror/lang-python`.
Pyodide is self-hosted (copied from `node_modules/pyodide` to `public/pyodide/` by a small script), so the game works offline.

## 2. Performance design ("sjukt effektivt")

- **Sim + Python in one worker.** The sim calls Python synchronously. Main thread only renders and handles UI → rendering never stutters.
- **Fixed timestep 60 Hz**, deterministic. Speed 2x/3x = more sim steps per frame.
- **Python runs only on events**: when a turret is ready to fire, or when an enemy enters its vision while scanning. Scan modes, turning, projectiles and movement are pure TS.
- **One Python call per sim step** containing all turrets that need a decision (batch), never one call per turret.
- **Snapshot transfer**: worker sends render state as a `Float32Array` (transferable, zero-copy) once per frame.
- **CPU counting via AST rewrite at deploy**: a counter call is injected at the start of every function body and loop body. No `sys.settrace`.
- **Object pools** for enemies, projectiles and particles; enemy path is a precomputed polyline with cumulative distance (position lookup = binary search).
- **Target**: 60 fps with 300 enemies, 40 turrets, 200 projectiles at 3x.

## 3. Module layout

```
code-td/
  index.html
  src/
    data/        towers.ts enemies.ts ammo.ts rounds.ts maps.ts unlocks.ts economy.ts   ← all content, no logic
    sim/         world.ts path.ts enemy.ts turret.ts vision.ts projectile.ts damage.ts
                 economy.ts rounds.ts freeplay.ts commands.ts snapshot.ts
    brain/       brain.ts (interface)  pyBrain.ts (Pyodide impl)  fakeBrain.ts (tests)
                 python/runtime.py  (API classes, sandbox, AST instrumentation, token cost)
    worker/      gameWorker.ts  protocol.ts
    render/      renderer.ts  sprites.ts
    ui/          hud.ts  shop.ts  turretPanel.ts  codeEditor.ts  console.ts  apiShop.ts  library.ts
    save/        save.ts
    main.ts
  scripts/copy-pyodide.mjs
  tests/unit/  tests/e2e/
```
Rule: `sim/` never imports DOM or Pyodide; it only knows the `Brain` interface. Content changes = edit `data/` only.

## 4. The player's code

One function per turret:

```python
def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan("spin", width=120)
```
That is the **default code** every new turret gets (free, deliberately mediocre).

- `enemies`: enemies currently inside the turret's vision cone, sorted by progress (first = closest to exit).
- `turret`: the turret itself.
- Called when: turret is ready to fire, an enemy enters vision while scanning, or a `wait` ends.

### Actions (return value)
| Action | Effect |
|---|---|
| `fire(target, ammo="normal", rate=1.0)` | Turn toward target, shoot when within 5°. `target` = enemy or point `(x, y)`. `rate` 0.25–3.0 |
| `wait(seconds)` | Do nothing, cool down |
| `scan("spin", width=)` | Rotate continuously |
| `scan("sweep", left=, right=, width=)` | Sweep between two angles |
| `scan("hold", angle=, width=)` | Stand still |

Angles in degrees, 0 = right, 90 = down. Returning anything else, or raising an exception → turret jams 1 s, error with line number in console.

### Vision cone
- `width` 20–360°. Range = `baseRange * sqrt(120 / width)`, capped at `2.5 * baseRange`. Wide = short range, narrow = long range.
- Turret has a turn speed (°/s). Must face the target before shooting.
- If the target dies or leaves vision before the shot → `action` is called again.

### Heat (fire rate)
- Each shot adds `heatPerShot * rate²`. Cooldown between shots = `baseCooldown / rate`.
- Heat cools by `coolRate`/s continuously.
- At 100 → **overheated** 3 s, then heat = 50.

### CPU
- Budget of ops per `action` call (counter ticks at every function entry and loop iteration).
- Over budget → call aborted, turret stalls 0.5 s, console: `CPU limit exceeded (412/150 ops)`.
- CPU level per turret: 150 / 400 / 1000 / 2500 ops, upgrade cost $0 / $120 / $300 / $600.

### Deploy
- Code is editable **only between rounds**.
- Deploy cost = `$1 × tokens` (Python `tokenize`; comments and whitespace are free).
- Deploy is per turret. Snippet library (save/load, localStorage) for reusing code.

### Editor checks (before deploy)
- **Live syntax check** while typing (debounced 300 ms, `ast.parse` in the worker): error line underlined red, message shown under the editor. Free.
- **Validation on every change**, Deploy button disabled until clean:
  - exactly one top-level `def action(turret, enemies)` (other top-level helper functions allowed)
  - no locked API used (AST scan of attribute names / calls against current unlocks) → `e.hp needs "Health Sensor"`
  - no forbidden constructs (see sandbox)
  - Errors listed with line numbers; clicking one jumps to the line.

### Sandbox (must be airtight)
Player code must never touch the sim, the worker, the page or other turrets' state.
1. **AST whitelist at deploy**: reject `Import`, `ImportFrom`, `Global`, `Nonlocal`, `ClassDef`, `With`, `Try`, `Raise`, `Yield`, `Await`, async nodes, `Delete`; reject any `Name`/`Attribute` starting with `_`; reject string literals containing `__`.
2. **Restricted builtins**: code is executed with its own globals dict whose `__builtins__` is a whitelist only: `len range min max abs sum sorted reversed enumerate zip any all round int float str bool list dict set tuple isinstance print` plus game functions (`fire wait scan predict`). No `open eval exec compile getattr setattr type object vars dir globals locals __import__ input help`.
3. **No access to Pyodide/JS**: the `js` and `pyodide` modules are unreachable (no import, no dunders, no builtins that reach modules).
4. **Read-only copies**: `Enemy` and `Turret` objects passed to the code are fresh `__slots__` objects built per call. Changing them changes nothing. The sim only changes through the **returned action**, which is validated in TypeScript (types, ranges, target id must be inside this turret's vision, ammo must be allowed for this turret type and unlocked).
5. **Resource limits**:
   - CPU op counter (AST-injected) per call.
   - Size guards injected via AST: `*`, `**` and `range()` go through guard functions that raise if a result would exceed 10 000 items / 10⁶ magnitude for exponents.
   - `turret.memory` limited to 100 keys, values must be int/float/str/bool/None (checked after each call, violation → stall + log).
   - `print` limited to 20 lines per call, 200 chars per line.
6. **Hard watchdog backstop**: Pyodide interrupt buffer (`SharedArrayBuffer`). Main thread sets the interrupt if a Python batch runs longer than 50 ms → `KeyboardInterrupt` → turret stalls, log `execution timeout`. Requires COOP/COEP headers (set in `vite.config.ts` for dev and preview).
7. **Tests**: a dedicated sandbox test file with known escape attempts (`().__class__.__bases__`, `import js`, `getattr`, huge allocations, infinite loops, recursion, mutating `enemies`, returning a forged target id) — all must fail safely.

### API shop (global unlocks, bought with cash)
| Unlock | Cost | Gives | Teaches |
|---|---|---|---|
| (start) | – | `enemies`, `fire`, `wait`, `scan`, `print`, `turret.x/.y/.angle` | basics |
| Health Sensor | $150 | `e.hp`, `e.max_hp` | `if` |
| Trait Scanner | $200 | `e.traits` (set of strings) | `in`, conditions |
| Tracking | $250 | `e.progress`, `e.speed`, `e.distance` | `for`, `max(..., key=)` |
| Thermal Sensor | $150 | `turret.heat`, `rate=` param | trade-offs |
| Memory Module | $300 | `turret.memory` (dict kept between calls) | state |
| Radar | $400 | camo enemies appear in `enemies` | – |
| Predictor | $500 | `predict(e, seconds)` → `(x, y)` | aiming ahead |

Using a locked feature raises a clear error: `e.hp is locked — buy "Health Sensor" in the API shop`.

## 5. Content (v1)

### Turrets
| Turret | Cost | Dmg | Cooldown | Base range | Turn °/s | Projectile | Ammo |
|---|---|---|---|---|---|---|---|
| Gunner | $200 | 1 | 0.4 s | 120 | 360 | homing bullet | normal, pierce |
| Cannon | $400 | 2 (splash r40) | 1.2 s | 110 | 120 | shell to point (can miss) | normal, explosive |
| Sniper | $350 | 6 | 1.8 s | 200 | 90 | hitscan | normal, pierce |
| Frost | $300 | 0.5 + slow 30% 1.5 s | 1.0 s | 90 | 180 | homing | normal, cryo |

Heat per shot: Gunner 6, Cannon 15, Sniper 20, Frost 8. Cool rate 10/s for all.

Upgrade track (3 levels per turret, defined in `data/towers.ts`): roughly +damage, +range, +fire rate; costs ~ 0.6× / 1.2× / 2.5× base cost.
Sell = 70 % of everything spent on the turret (not deploy costs).

### Ammo
| Ammo | Cost/shot | Effect |
|---|---|---|
| normal | $0 | – |
| pierce | $1 | full damage vs armored, passes through 2 enemies |
| explosive | $2 | splash r70, ×1.5 vs splitter children |
| cryo | $1 | freeze 1 s instead of slow |

Not enough cash → shot fires as normal, console warning.

### Enemies
| Enemy | HP | Speed px/s | Reward | Traits |
|---|---|---|---|---|
| basic | 3 | 60 | $2 | – |
| fast | 2 | 130 | $3 | fast |
| armored | 10 | 45 | $6 | armored (normal ammo ×0.25) |
| shielded | 4 + shield | 70 | $4 | shielded (first hit only removes shield) |
| splitter | 6 | 55 | $5 | splitter (spawns 3 basic) |
| camo | 3 | 75 | $5 | camo (invisible without Radar) |
| regen | 12 | 50 | $7 | regen (2 hp/s after 1.5 s without damage) |
| boss | 200 | 30 | $100 | armored, regen |

Lives lost on leak = remaining HP rounded up (boss = 50).

### Map
One map (`data/maps.ts`): 1000×720 field, a winding path as a polyline, no-build zone = path width 40 + margin. Placement: circle collision with path and other turrets.

## 6. Economy and rounds

- Start: $650, 100 lives.
- Income: kill rewards + end-of-round bonus `$100 + round`.
- 30 hand-designed rounds in `data/rounds.ts`, each a list of groups `{ enemy, count, interval, delay }`. New enemy types introduced gradually (fast r3, armored r6, shielded r9, splitter r12, camo r15, regen r18, boss r20 and r30).
- Win after round 30 → choose "Freeplay": generated rounds with HP ×1.12ⁿ and mixed groups.
- **Build phase** between rounds: no timer, editing allowed, press Start. Auto-start toggle. Speed 1x / 2x / 3x.
- Lives 0 → game over screen (retry / main menu).

## 7. UI (desktop, min 1280×720)

```
┌──────────────────────────────────────────┬───────────────┐
│                                          │ ♥ 100  $ 650  │
│                                          │ Round 3 / 30  │
│                MAP (canvas)              │───────────────│
│                                          │ [Gunner][Cann]│
│                                          │ [Sniper][Fros]│
│                                          │───────────────│
│                                          │ [API shop]    │
│                                          │ [Library]     │
│                                          │───────────────│
│                                          │ ▶ Start  1x/2x│
└──────────────────────────────────────────┴───────────────┘
```
- Click turret card → placement ghost (red if invalid) with default vision cone shown.
- Click placed turret → panel: stats, heat bar, upgrade, CPU upgrade, sell, **Edit code**, console.
- Edit code → CRT-terminal modal with CodeMirror, live syntax check + validation errors, live token count + deploy cost, unlocked API reference on the side, Deploy / Cancel, save to library. Disabled during rounds (read-only view).
- Console per turret: last 50 lines (`print`, errors, CPU warnings), plus last decision (target, ammo, rate, heat).
- Vision cone drawn for the selected turret (and optionally all, toggle `V`).
- Loading screen while Pyodide loads.
- Screens < 1280 px wide: "Desktop only" message.
- UI text in English.
- **Visual style: wasteland** (Dune / Mad Max), reference `design/moodboard-v2.html`: grainy desert, dirt road with tire tracks, scrap-welded riveted turrets, raider vehicles as enemies, riveted iron-plate UI, condensed font, amber CRT code terminal. Currency = Water, lives = Hull, API shop = "API Black Market", library = "Script Archive", Frost = "Cryo". No emojis, no glossy gradients.

## 8. Save

localStorage: current game (auto-saved at each build phase start), snippet library, settings (speed, auto-start). Worker serializes state → main thread writes it.

## 9. Testing and checks

- **Unit (Vitest)**: path position lookup, vision cone geometry + range formula, heat/overheat, damage vs traits (armored, shield, split, regen), economy (buy/sell/upgrade/ammo/deploy cost), round spawning, freeplay scaling. Python layer: default code runs, AST CPU counter aborts infinite loop, locked attribute error, sandbox blocks `import`, token cost ignores comments.
- **E2E (Playwright)**: game loads past Pyodide, place a turret, start round, enemies die and cash rises, edit + deploy code changes behaviour and cost, editor locked during round, save/reload restores state.
- **`npm run check`** = `tsc --noEmit` + `vitest run` + `playwright test`. Playwright starts and stops the dev server itself (no orphan processes).

## 10. Execution

Opus writes a detailed instruction file per phase (exact files, signatures, values, acceptance criteria). A Sonnet subagent implements each phase. Opus reviews the diff, runs checks and fixes before the next phase.

| Phase | Content | Done when |
|---|---|---|
| 0 | Scaffold Vite + TS, deps, copy-pyodide script, check script | `npm run check` passes on empty project |
| 1 | `data/` + `sim/` core with FakeBrain | Unit tests for sim pass |
| 2 | Python runtime + PyBrain (sandbox, CPU, unlocks, tokens) | Python unit tests pass |
| 3 | Worker + protocol + renderer + game loop | Round playable with default code (screenshot) |
| 4 | UI: HUD, shop, turret panel, editor, console, API shop, library | Full loop playable (screenshots) |
| 5 | Save + freeplay + game over/win | Reload restores game |
| 6 | E2E tests, perf check (300 enemies), balancing pass | `npm run check` green, 60 fps |

After phase 4 you get the first playable version to try while phases 5–6 continue.
