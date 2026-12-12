# Phase 4 — Full UI

Project: `/Users/kasperback/Desktop/Projects/code-td`. THIS file is the spec. Read `PLAN.md` (section 7) and open `design/moodboard-v2.html` — the UI must match that style (riveted iron plates, condensed font, sand/rust/bone palette, amber CRT code terminal). No emojis, no glossy gradients, no neon.

## Rules
- Do not change `src/sim/*`, `src/brain/*`, `src/data/*`, `src/shared/*`, `src/worker/*` behaviour. You may import from them. Small additive changes to `src/game/client.ts` and `src/render/renderer.ts` are allowed if needed (document them in your report).
- Do not install anything; CodeMirror packages are installed: `codemirror`, `@codemirror/lang-python`, `@codemirror/lint`, `@codemirror/state`, `@codemirror/view`, `@codemirror/language`.
- TypeScript strict, no `any`. Plain DOM + small classes (one per component, SRP). No framework.
- Every interactive element listed below gets the given `data-testid`.
- Read first: `src/main.ts`, `src/game/client.ts`, `src/worker/protocol.ts`, `src/render/renderer.ts`, `src/render/sprites.ts`, `src/data/*`, `src/shared/codes.ts`, `src/sim/path.ts`, `src/sim/geometry.ts`.

## Files
```
src/ui/style.css          all styles (CSS variables from the moodboard :root)
src/ui/dom.ts             el(tag, className?, text?) helper + button(label, testid, onClick)
src/ui/app.ts             App: owns client, renderer, components; input handling; render loop hook
src/ui/hud.ts             hull/water/wave plate
src/ui/shop.ts            turret cards
src/ui/sidebarLog.ts      selected turret log
src/ui/controls.ts        speed, auto, start wave
src/ui/turretPanel.ts     selected turret panel
src/ui/terminal.ts        code editor modal (CodeMirror)
src/ui/apiMarket.ts       API Black Market modal
src/ui/archive.ts         Script Archive modal
src/ui/overlays.ts        loading, desktop-only, game over, win, toasts
src/ui/logStore.ts        per-turret ring buffers (50 lines)
src/game/placement.ts     client-side placement check
src/save/library.ts       snippet library (localStorage)
src/main.ts               just: import "./ui/style.css"; new App(document.getElementById("app")!).start()
```

## Layout
- Root container 1280 × 720, centered on a `#0d0b09` page, scaled to fit the window: `s = min(innerWidth / 1280, innerHeight / 720)`, applied as CSS `transform: scale(s)` with `transform-origin: top left` on a wrapper positioned so it is centered. Recompute on resize. Pass `devicePixelRatio * s` to the renderer as pixel scale so the canvas stays sharp (add an optional `setPixelScale(scale)` to Renderer if missing). Convert mouse coordinates with `getBoundingClientRect()` (canvas logical size 1000 × 720).
- Left: canvas 1000 × 720. Right: sidebar 280 px. Overlays/modals are absolutely positioned inside the 1280 × 720 root.
- Fonts (no downloads, offline): UI `"DIN Condensed", "Bahnschrift Condensed", "Arial Narrow", sans-serif`, letter-spacing 2–4 px, uppercase labels. Code: `Menlo, Consolas, monospace`.

## Sidebar (top → bottom, like the moodboard)
1. **HUD plate** (`hud.ts`): HULL value (`data-testid="hud-hull"`) + striped rust bar (width = hull / START_HULL), WATER value (`hud-water`) in `#9cc3c9`. Below: `WAVE 03 / 30` (`hud-wave`), plus `· BUILD` or `· INCOMING`; in freeplay `WAVE 34 · FREEPLAY`.
2. **TURRETS** label + 2×2 cards (`shop.ts`, `data-testid="card-gunner"` etc.): small sprite icon (draw with `drawTurret` into a 40×30 canvas), name, price in water colour. Class `disabled` (dimmed) when water < cost. Click → placement mode for that type (click again or Esc cancels). Hotkeys Q/W/E/R = gunner/cannon/sniper/cryo. Hover shows a tooltip plate with `description`, damage, cooldown, range, ammo list.
3. Buttons `API BLACK MARKET` (`btn-market`) and `SCRIPT ARCHIVE` (`btn-archive`).
4. **LOG** label `GUNNER-01 LOG` (or `LOG` when nothing selected) + log box (`sidebar-log`): last 12 lines of the selected turret, amber monospace 11 px; warn `#e9c27a`, error `#e0643a`; first line is always `> {lastDecision} · {lastOps}/{cpuBudget} ops`. Placeholder `Select a turret` when none.
5. Speed buttons `1× 2× 3×` (`speed-1`, `speed-2`, `speed-3`, active = sand background) and a small `AUTO` toggle (`btn-auto`).
6. `START WAVE` button (`btn-start`), the rust striped plate from the moodboard. During a wave: disabled, text `WAVE IN PROGRESS`. Space = start.

Turret display names: `GUNNER-01` = type upper-case + `-` + id padded to 2 digits.

## Map interaction (`app.ts`)
- Placement mode: ghost follows the mouse (`RenderUi.placement`, validity from `placement.ts`). Left click → `send({ type: "place", ... })`. Stay in placement mode while Shift is held, otherwise exit after a successful place. Right click / Esc → cancel.
- Otherwise click on a turret (distance ≤ TURRET_RADIUS) → select it; click elsewhere → deselect. `V` toggles all vision cones.
- `src/game/placement.ts`: `canPlaceClient(map, path, turrets: readonly { x: number; y: number }[], x, y): boolean` — same rules as `World.canPlace` (bounds, distance to path, distance to turrets). Water is checked separately (card disabled).

## Turret panel (`turretPanel.ts`, `data-testid="turret-panel"`)
Riveted plate, 360 px wide, bottom-left of the map (16 px margins). If the selected turret is under it (x < 400 and y > 470), place it top-left instead. Contents:
- Title `GUNNER-01 · LVL 2` and close button (`panel-close`).
- Stats row: DMG, RANGE (current, rounded), RATE (shots/s at rate 1 = 1 / cooldown, 1 decimal), CPU budget.
- Heat bar (`panel-heat`): bone → rust gradient, red when > 80; state text (`SCANNING`, `FIRING`, `WAITING`, `STALLED`, `OVERHEATED`, `IDLE`).
- Last decision line: `> fire #12 pierce x1.5 · 87/150 ops`.
- Buttons: `UPGRADE: {next name} · {cost}` (`btn-upgrade`, disabled when unaffordable, `MAX LEVEL` at 3), `CPU {next budget} · {cost}` (`btn-cpu`, `MAX CPU` at max), `EDIT CODE` (`btn-edit`), `SELL · {sellValue}` (`btn-sell`).
- Updates every snapshot (only touch the DOM when values change — compare before setting `textContent`).

## Terminal (`terminal.ts`, `data-testid="terminal"`)
Amber CRT modal like the moodboard, 760 × 520, centered over the map, dark backdrop (α .55) over the map only. Scanline + vignette overlay via `::after` with `pointer-events: none`.
- Header: `GUNNER-01 :: ACTION.PY` and `CPU {budget}`.
- Body: two columns. Left: CodeMirror 6 editor (`data-testid="editor"`): `basicSetup` from `codemirror`, `python()`, `indentUnit.of("    ")`, tab inserts 4 spaces (`indentWithTab` from `@codemirror/commands` is part of codemirror's deps — import from `@codemirror/commands` only if it resolves; otherwise insert 4 spaces with a custom keymap), linter, custom amber theme (background `#120c05`, text `#ffb547`, keywords `#ffd39a` bold, strings `#e9c27a`, numbers `#ffcf7f`, comments `#8a6026`, selection `#5a3d15`, gutter `#0f0a05` with `#8a6026` numbers, cursor `#ffb547`, active line `#1c1208`). Use `HighlightStyle.define` + `syntaxHighlighting` from `@codemirror/language` and tags from `@lezer/highlight` (it is a dependency of codemirror; if the import does not resolve, report it and fall back to the default highlight style with the amber base theme).
  Right (220 px): API REFERENCE: always-available section (`fire(target, ammo="normal", rate=1.0)`, `wait(seconds)`, `scan(mode, width=, angle=, left=, right=)`, `print(...)`, `turret.x .y .angle .type .level`, `enemy.id .x .y`, list of safe builtins), then each unlock from `UNLOCKS` with its attributes/example; locked ones dimmed with `LOCKED · {name}`. Ammo list for this turret type with water cost.
- Live check: on every doc change, debounce 300 ms → `client.validate(source)` → set CodeMirror diagnostics (line → position; whole line range) and update footer. Ignore stale responses (track latest request id).
- Footer: `{tokens} TOKENS · COST {cost} WATER` (`term-cost`), status `READY` or `{n} ERRORS` (`term-status`), error list (`term-errors`) with `line N: message` items, click → move cursor to that line and focus.
- Buttons: `CANCEL` (`term-cancel`), `SAVE TO ARCHIVE` (`term-save`, shows an inline name input + OK), `DEPLOY` (`term-deploy`). Deploy disabled when: errors, wave running, cost > water, or source equals deployed code (label `DEPLOYED`). Cmd/Ctrl+Enter = deploy, Esc = close (Esc inside the editor closes only if no autocomplete is open — simplest: listen on the modal root).
- On open: `client.getCode(id)` → load. During a wave: editor read-only (`EditorState.readOnly` + `EditorView.editable.of(false)`), banner `LOCKED DURING WAVE — EDIT BETWEEN WAVES` (`term-locked`).
- After deploy: on success toast `DEPLOYED · -{cost} WATER` and keep the terminal open with `DEPLOYED` state; on failure show the error in the status.
- While the terminal (or any modal) is open, game hotkeys are disabled.

## API Black Market (`apiMarket.ts`, `data-testid="market"`)
Modal plate listing each `UNLOCKS` entry: name, cost, description, example (amber monospace). Button `BUY · {cost}` (`buy-{key}`), or `OWNED` (disabled). Disabled when water < cost. Close button (`market-close`). Buying sends `buyUnlock`; state comes from the next snapshot (`unlocks`).

## Script Archive (`archive.ts`, `data-testid="archive"`) + `src/save/library.ts`
`library.ts` (pure, storage injected for tests):
```ts
export interface Snippet { name: string; source: string; savedAt: number; }
export class Library {
  constructor(private readonly storage: Pick<Storage, "getItem" | "setItem">, private readonly key = "codetd.library")
  list(): Snippet[]            // newest first; invalid JSON → []
  save(name: string, source: string): void   // same name overwrites
  remove(name: string): void
}
```
Modal: list items `name · date`, buttons `LOAD` (`archive-load-{index}`) — enabled only when the terminal is open and editable; replaces the editor content — and `DELETE` (`archive-delete-{index}`). Empty state `NO SCRIPTS SAVED`. Close (`archive-close`).

## Overlays (`overlays.ts`)
- Loading (`data-testid="loading"`, keep id `loading`): `CODE TD` title, progress text, blinking amber cursor. Hidden on ready.
- Desktop only: when `innerWidth < 1000` show `DESKTOP ONLY — OPEN ON A SCREEN AT LEAST 1280 PX WIDE` over everything.
- Toasts (`data-testid="toast"`): bottom-center of the map, 2.2 s, stacked, plates. Shown for: failed commandResult (`error`), wave start `WAVE 4 INCOMING`, wave end `WAVE 3 CLEARED`.
- Game over (`gameover`): `HULL BREACHED`, `YOU HELD {wave - 1} WAVES`, button `RETRY` (`btn-retry` → `location.reload()` for now).
- Win (`win`): `THE WASTELAND HOLDS`, buttons `FREEPLAY` (`btn-freeplay`, just closes) and `NEW GAME` (`btn-newgame`, `location.reload()` for now).
- Fatal: full overlay with the message.

## Tests
Unit (`tests/unit/ui.test.ts`): `Library` (save/list order/overwrite/remove/invalid JSON) with an in-memory storage; `canPlaceClient` (on path false, free spot true, overlap false).

E2E (`tests/e2e/ui.spec.ts`, keep `play.spec.ts` working — update its selectors if the HUD ids changed to data-testids):
1. Load; `loading` hidden.
2. Click `card-gunner`, click map (250, 230) → `hud-water` = 450.
3. Click the turret → `turret-panel` visible; `btn-edit` → `terminal` visible with default code.
4. Replace editor content with `def action(turret, enemies)\n    return wait(1)\n` (missing colon) → within 2 s `term-status` contains `ERROR` and `term-deploy` is disabled.
5. Replace with a valid `def action(turret, enemies):\n    if enemies:\n        return fire(enemies[0])\n    return scan("hold", angle=0, width=60)\n` → `term-status` `READY`, `term-cost` shows a number > 0, click `term-deploy` → water decreases by that cost.
6. Use `e.hp` → error mentions `Health Sensor`.
7. Close terminal; `btn-market` → `buy-health` → `hud-water` decreases by 150 and the button shows `OWNED`.
8. Archive: open terminal, `term-save` with name `test1`, open archive → item visible; load it.
9. Start wave → open terminal → `term-locked` visible and `term-deploy` disabled.
10. Screenshot `test-results/phase4-ui.png` (turret selected, terminal closed, wave running) and `test-results/phase4-terminal.png` (terminal open with an error shown).
Editor typing in Playwright: click `.cm-content`, `ControlOrMeta+a`, `Delete`, then `page.keyboard.insertText(...)` (avoids auto-indent mangling).

## Done when
`npx tsc --noEmit`, `npx vitest run`, `npx playwright test` pass. Look at both screenshots yourself and fix anything that looks broken or off-style (overlaps, unreadable text, misaligned plates). Report files, test results, deviations.
