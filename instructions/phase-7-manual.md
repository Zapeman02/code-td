# Phase 7 — API reference + API manual

Project: `/Users/kasperback/Desktop/Projects/code-td`. THIS file is the spec.
All content comes from `src/data/apiDocs.ts` (already written — do not change wording unless a test proves an example invalid; then report it). Also use `UNLOCKS` (`src/data/unlocks.ts`), `AMMO` (`src/data/ammo.ts`), `TURRETS` (`src/data/towers.ts`).

## Rules
- Keep all tests passing. Do not install anything. TypeScript strict, no `any`. Plain DOM, one class per component.
- Style: wasteland, same plates/fonts/colours as the existing UI (`src/ui/style.css`, `design/moodboard-v2.html`). Code samples in the amber CRT style of the terminal. No emojis (use a small CSS/SVG padlock for locked items).
- Read first: `src/data/apiDocs.ts`, `src/ui/terminal.ts`, `src/ui/app.ts`, `src/ui/apiMarket.ts`, `src/ui/style.css`.

## 1. Terminal side list (replace the current API REFERENCE column in `terminal.ts`)
- Title `API`.
- Grouped by `API_GROUP_TITLES` (order: entry, actions, helpers, turret, enemy, builtins). Show ONLY available entries (no `unlock` or unlock owned). One line per entry: `entry.label` in amber monospace, dimmer `summary` below it in 10 px (single line, ellipsis).
- Each line is a button (`data-testid="ref-{id}"`): click → open the manual scrolled to that entry.
- Below the list: `AMMO · {TURRET}` lines as today.
- Bottom: button `MORE INFO` (`data-testid="btn-more-info"`) → open the manual at the top.
- Small note when something is locked: `+{n} locked in API Black Market`.

## 2. Manual modal — `src/ui/apiManual.ts` (`data-testid="manual"`)
Large modal over the map + sidebar area: 1180 × 660, centered in the 1280 × 720 root, above the terminal (higher z-index; closing it returns to the terminal if it was open). Close button `manual-close`, Esc closes.
Layout: left nav (200 px, sticky): Overview, Scan modes, Actions, Helpers, Turret, Enemy, Built-ins, Ammo, Traits, Recipes, Limits — click scrolls to section. Right: scrollable content.
Public API: `open(entryId?: string)`, `close()`, `isOpen`, `setUnlocks(unlocks: ReadonlySet<UnlockKey>)` (re-render lock states).

Sections:
1. **Overview diagram** (`data-testid="manual-diagram"`): an inline SVG UML-style node map, ~900 × 330, drawn from data (not hard-coded text):
   - Center box: `action(turret, enemies)`.
   - Left: class box `Turret` listing `id x y angle type level heat memory` and class box `Enemy` listing `id x y hp max_hp traits progress speed distance`; arrow from each into `action` labelled `turret` / `enemies: list[Enemy]` (`enemies` arrow labelled with `[0] = closest to exit`).
   - Right: three boxes `fire(target, ammo, rate)`, `wait(seconds)`, `scan(mode, width, …)`, arrows from `action` labelled `return one`; under `scan` three small chips `spin` `sweep` `hold`.
   - Locked fields: dimmed, padlock, and the unlock name as a tooltip (`<title>`). Unlocked: bone colour.
   - Boxes are riveted-plate style (dark fill `#2b241f`, 1 px `#0a0807` border, header strip in rust `#a4441c` for classes, amber `#ffb547` text for functions). Each field/box is clickable → scroll to its entry card.
   Below the diagram one sentence: "Your function gets the turret and the visible enemies, and returns one action."
2. **Scan modes**: three cards side by side from `SCAN_MODE_DOCS`, each with a small SVG (160 × 110) showing a turret dot and its vision cone: spin = cone with a circular arrow, sweep = cone with a double-headed arc between two dashed edges, hold = one narrow long cone. Then the summary and the example in code style.
3. **Entry cards** for every `API_ENTRIES` item grouped by section (`data-testid="card-{id}"`, `id` attribute for scrolling): signature (amber mono, large), summary, description, params table (name / type / default / description), returns, examples (each in a code block with a `COPY` button → `navigator.clipboard.writeText`, and if the terminal is open and editable also an `INSERT` button that inserts the code at the cursor), notes as a list. Locked entries: dimmed header with padlock + `LOCKED · {unlock name} · {cost} WATER` and a `BLACK MARKET` button that opens the market.
4. **Ammo** table: per ammo — name, cost, effect, which turrets can use it (from `TURRETS[*].ammo`).
5. **Traits** table from `TRAIT_DOCS`.
6. **Recipes** from `RECIPES`: name, `NEEDS: …` chips (green-ish bone when owned, dimmed with padlock when not), code block with COPY / INSERT.
7. **Limits** list from `LIMIT_DOCS`.

Scrolling to an entry: `element.scrollIntoView({ block: "start" })` inside the content pane, then a 1 s highlight (rust outline fade).

## 3. Sidebar button
Add `MANUAL` button (`data-testid="btn-manual"`) under `SCRIPT ARCHIVE` (same style; shrink the log box height if needed so everything still fits in 720 px). Hotkey `M` (only when no modal is open).

## 4. Tests
Unit `tests/unit/apiDocs.test.ts` (uses the Pyodide test helper `tests/unit/pyodide.ts`): with ALL unlocks set, every `RECIPES[*].code` validates with zero errors; every `API_ENTRIES[*].examples` item that contains `return` or `def` is wrapped (if it has no `def`) as `def action(turret, enemies):\n    e = enemies[0]\n` + indented example, and validates with zero errors. Every entry `id` is unique; every `unlock` is a valid key.
E2E `tests/e2e/manual.spec.ts`: new game → place gunner → open terminal → side list shows `ref-fire`, does NOT show `ref-enemy.hp` → click `ref-scan` → `manual` visible and `card-scan` in viewport → close → `btn-more-info` → `manual-diagram` visible → buy `health` in the market → manual card `card-enemy.hp` no longer shows LOCKED. Screenshot `test-results/phase7-manual.png` (diagram visible) and `test-results/phase7-terminal.png`.

## Done when
`npm run check` passes. Look at both screenshots and fix anything broken/ugly (overlapping arrows, cut text). Report files, results, deviations.
