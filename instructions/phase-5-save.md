# Phase 5 — Save/load, start menu, new game / retry

Project: `/Users/kasperback/Desktop/Projects/code-td`. THIS file is the spec.

## Rules
- Keep all existing tests passing. Do not install anything. TypeScript strict, no `any`.
- Read first: `src/sim/world.ts`, `src/sim/turret.ts`, `src/worker/protocol.ts`, `src/worker/gameWorker.ts`, `src/game/client.ts`, `src/ui/app.ts`, `src/ui/overlays.ts`, `src/save/library.ts`.

## 1. World serialization (`src/sim/save.ts`)
```ts
export const SAVE_VERSION = 1;
export interface SavedTurret { id: number; type: TurretType; x: number; y: number; angle: number; level: number; cpuLevel: number; code: string; totalSpent: number; }
export interface SaveState {
  version: number; water: number; hull: number; wave: number; won: boolean; autoStart: boolean;
  unlocks: UnlockKey[]; turrets: SavedTurret[]; savedAt: number;
}
export function serializeWorld(w: World): SaveState
export function restoreWorld(brain: Brain, state: SaveState): World
```
- `serializeWorld` only makes sense in phase "build"; callers guarantee that.
- `restoreWorld`: new `World(brain)`; set water, hull, wave, won, autoStart; unlocks → `brain.setUnlocks`; for each turret create it directly (add a small internal method on World, e.g. `restoreTurret(saved)`, that bypasses cost/placement checks, keeps the saved id and sets `nextTurretId = max(id) + 1`), recompute stats for level, `brain.install(id, code, CPU_LEVELS[cpuLevel].budget)`; if install returns errors (e.g. code incompatible) fall back to `DEFAULT_CODE` and install that.
- `isSaveState(x: unknown): x is SaveState` — structural check incl. `version === SAVE_VERSION`, turret types valid, numbers finite.

## 2. Protocol additions
ToWorker: `{ type: "newGame" }`, `{ type: "load"; state: SaveState }`.
FromWorker: `{ type: "save"; state: SaveState | null }` (`null` = clear the save, used after game over).
Worker:
- `newGame` → fresh `World(brain)` (call `brain.remove` for every old turret first), speed 1, post a save of the new world.
- `load` → `restoreWorld` (remove old turrets from the brain first); reply `commandResult`.
- After every successful state-changing command (`place`, `upgrade`, `upgradeCpu`, `sell`, `buyUnlock`, `deploy`, `setAutoStart`) while phase is "build", and after every `waveEnd` event, post `save` with `serializeWorld(world)`.
- On `gameOver` event post `save` with `null`.

## 3. Main thread (`src/save/save.ts`)
```ts
export class SaveStore {
  constructor(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, key = "codetd.save")
  load(): SaveState | null      // JSON parse + isSaveState, else null
  write(state: SaveState | null): void
}
export interface Settings { speed: 1 | 2 | 3; showAllCones: boolean }
export class SettingsStore { load(): Settings; write(s: Settings): void }   // key "codetd.settings", defaults speed 1, cones false
```
GameClient: add `onSave?: (state: SaveState | null) => void`, and `newGame()` / `load(state)` senders.
App: `client.onSave = (s) => saves.write(s)`. Speed and cone toggle persist via SettingsStore and are applied on ready.

## 4. Start menu (`overlays.ts`, `data-testid="menu"`)
Shown after `ready`. Wasteland plate centered on the map with title `CODE TD`, subtitle `PROGRAM YOUR TURRETS. HOLD THE ROAD.`:
- `CONTINUE · WAVE {wave + 1}` (`btn-continue`) when a save exists → `load`.
- `NEW GAME` (`btn-new`) → `newGame` (overwrites the save).
- Short help text (3 lines): place turrets, click a turret → EDIT CODE, deploy between waves.
The game stays paused behind the menu (don't start waves; frames may run).

Game over `RETRY` and win `NEW GAME` → `newGame` + hide overlay (no reload). Win `FREEPLAY` → hide overlay.

## 5. Tests
Unit `tests/unit/save.test.ts` (FakeBrain): serialize → JSON → restore roundtrip keeps water/hull/wave/unlocks/turrets/code/levels; restored turret ids continue (`placeTurret` after restore gets a higher id); invalid code falls back to DEFAULT_CODE (use a FakeBrain subclass whose `install` returns an error for sources containing `BAD`); `isSaveState` rejects garbage; `SaveStore` with in-memory storage.
E2E `tests/e2e/save.spec.ts`: new game → place gunner → deploy a changed code → reload page → menu shows `CONTINUE` → click → `hud-water` same as before reload, turret exists (click it, open terminal, code is the deployed one).
Update existing e2e tests to click `btn-new` after loading.

## Done when
`npx tsc --noEmit`, `npx vitest run`, `npx playwright test` pass. Report files, results, deviations.
