# Turret.py

A wasteland tower defense for the browser where every turret is controlled by a small Python function you write.

```python
def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan("spin", width=120)
```

Pick targets, choose ammo, manage heat and decide how each turret scans the road. Smarter code beats more turrets.

## Features
- 4 turrets, 8 enemy types, 30 waves + freeplay
- Real Python (Pyodide) in a sandbox: no imports, CPU budget per call, size limits, watchdog
- Live syntax and API checks in the code terminal; deploy costs water per token
- API Black Market unlocks new attributes (`e.hp`, `e.traits`, `rate=`, `turret.memory`, `predict()` …)
- Built-in API manual with diagram, examples and recipes
- Auto-save in localStorage

Desktop only (min 1280 × 720).

## Run
```bash
npm install
npm run dev        # http://localhost:5173
```

## Check
```bash
npm run check      # typecheck + unit tests + Playwright e2e
```
First time: `npx playwright install chromium`.

## Controls
| Key | Action |
|---|---|
| Q / W / E / R | Place Gunner / Cannon / Sniper / Cryo |
| Space | Start wave |
| 1 / 2 / 3 | Game speed |
| V | Show all vision cones |
| M | API manual |
| Esc | Cancel / close |
| F3 | Debug overlay |

## Stack
TypeScript, Vite, Canvas 2D, Web Worker (simulation + Pyodide), CodeMirror 6, Vitest, Playwright.

## Future plans
- **Async leaderboard:** weekly shared map/seed/budget. Players submit turrets + code, the server runs the simulation headless (no trusted client results). Separate boards for waves cleared, water left, token count and CPU time.
- **Real-time 1v1:** both players defend at the same time; kill income buys enemies sent to the opponent; hotpatch code mid-match. Needs websockets, sync and matchmaking.
- **Post-wave code stats:** overkill damage, missed shots, time spent scanning, which enemy leaked and why.
- **Daily challenge:** one seeded map per day with random enemy mixes and modifiers (e.g. double heat, limited vision). Same for everyone, ties into the leaderboard.

### Campaign rework
- **Short levels** (5–10 waves each) instead of one 30-wave run. Dying costs minutes, not an hour.
- **World map:** a winding path through themed areas, ~10 levels per theme, then a new area with a new look.
- **Procedural level generator** so there are always new maps (seeds also enable daily challenge and per-level leaderboards).
- **Permanent unlocks:** bought API features stay forever, so refined code never breaks in a new level.
- **Code carries over** between levels via the script library.
- **Cleared levels** keep stats plus a snapshot of the code that cleared them. Replay with current code to beat your record.
- **Two currencies:** stars (meta, permanent: e.g. ★ cleared, ★ under X tokens, ★ no leaks) unlock that a tower/upgrade tier becomes available. Water (in-level, resets each level) actually places towers, buys upgrades, ammo and deploys.
- **Deploy cost:** pay only for changed tokens, so reusing code is cheap but mid-wave hotpatches still cost.
- **Much more content:** many more API features and enemy types, each with a short intro the first time it appears.
- **Easy navigation:** info, manual and unlocks must be quick to find.

### Code history (git-inspired)
- Content-addressed storage: each script version saved as `hash → code`, identical code stored once.
- Commits `{ hash, parent, levelId, stats, time }` per deploy / cleared level; levels just reference a hash.
- Diffs computed on demand from snapshots (same token diff as deploy cost), never stored.
- Player features: code timeline, diff view between versions, one-click checkout of an old version.
- localStorage first; move to IndexedDB only if it runs out. Optional pruning of unreferenced old deploys.

### Towers and upgrades
- Shared lib script all turrets can import; each turret type keeps a short `action()` that calls it. Lib changes cost tokens once.
- Each tower owns one clear role and must feel clearly different from the others. Enemy types act as checks so players must mix.
- Replace linear stat upgrades with **2 paths × 3 tiers**, only one path may reach max tier. Each path changes what the tower does, not just numbers.
- **Upgrades add code hooks:** buying an upgrade inserts a new function stub into the turret's script (e.g. `def on_spread(turret, enemies)`) that the player fills in. Players can also pre-write `if turret.has("spread"):` branches so code works the moment the upgrade lands.
- Tower ideas:
  - **Gunner:** Shotgun / multi-barrel (switch between barrels, spread shots) vs heavy rounds (fewer, harder shots).
  - **Cannon:** Mortar (`fire_at(x, y)`, needs prediction) vs Cluster (shell splits, choose angle).
  - **Sniper** (name TBD): Spotter (reveals camo, one target at a time, marks it for others) vs Railgun (global range, charge-up timing).
  - **Cryo → control/chemist role:** slow/glue zones vs debuffs (frozen or coated enemies take extra damage).
  - **Missile tower:** homing missiles where the player writes the guidance code (`def guide(missile, enemies)`). Hard but unique.
  - **Water purifier:** economy tower, generates water; code decides when to harvest/boost.
  - **Barrier / spike layer:** lays spikes or blocks a lane on the path; code decides where and when.
  - **Radar (optional, support):** reveals many camo enemies in range; the player writes how it broadcasts targets to other turrets (shared message bus). Support here is a coding problem (designing a protocol between turrets), not a passive buff.
- Camo requires a reveal: Spotter upgrade (single target) or Radar (area).

### Enemies
- Roster: very light low-HP swarms, fast runners, armored, camo, combos (e.g. armored + camo), splitters that break into smaller, lighter enemies, bosses.
- Must look good and be instantly distinguishable (silhouette and colour per type).
- Visible damage states: sprites change as they lose HP (cracks, sparks, lost armour plates), plus health bars on bosses.

### Unlock model (replaces API Black Market)
- **What a tower can *do*** (shotgun, mortar, missile guidance …) is **unlocked** with stars and then **bought** with water in-level, and comes as new code hooks.
- **What a tower can *know*** (`e.hp`, `e.traits`, `predict()`, `turret.memory`, radar messages …) is unlocked by **level progress**, exactly when the map introduces the problem it solves (first camo level gives `e.traits`, first splitter level gives `e.hp`).
- One currency (stars), one shop (towers + upgrades), one path forward (world map), so the next step is always obvious.
- Intro cards for every new API/enemy/tower: short, a small animation showing the example code in action, just enough info to not scare players off. Full details live in the manual.

### Upgrade code flow
1. Unlocking a tier with stars adds an inactive function stub to the editor (e.g. `def on_shotgun(turret, enemies): ...`), so it can be written calmly between levels.
2. Buying the upgrade with water in-level activates the code instantly, no extra token cost since it is already deployed.
3. Empty hook falls back to a simple default behaviour, so the upgrade is useful right away and custom code makes it better.

### Practice simulator
- Sandbox where you place a turret, pick enemy types/waves and see how its behaviour changes on each deploy. Free deploys, no stars or water at stake.
- Debugger only available here: `print()` output per turret per tick, step/pause, inspect `turret`/`enemies` state.
- Not available in real levels, so it stays a place to experiment, not a crutch in play.

### Pacing
- New towers, upgrades and enemies introduced at a steady pace so players get to use new code for a while before the next thing.
- Upgrades gated by stars: earn a set number of stars to unlock the next upgrade tier/tower.

### Endless mode
- Keep an unlimited-waves mode alongside the campaign. Uses the same script library and permanent unlocks, so code is never lost on death.

### UI principles
- Map dominant; one slide-out side strip for the shop.
- Placement ghost with range circle, green/red validity before committing.
- Price on every button, affordability readable by colour at a glance.
- Locked upgrade tiers visible with a padlock and the reason, never hidden.
- Sell button shows the refund amount.
- Selected-turret panel opens on the side opposite the turret so it never covers it.
- Each new enemy/mechanic/API introduced once, in context, the first time it appears; deeper info in the manual.
- Clear feedback: floating damage/water numbers, leak shake + sound, boss health bars.
- Fix what Bloons gets wrong: list hotkeys in-game, show DPS and per-wave stats in the turret panel.

## Publishing on itch.io

Pushes to `main` deploy automatically: `.github/workflows/itch.yml` tests, builds and runs `butler push dist zapeman02/turret-py:html5`. It needs the repository secret `BUTLER_API_KEY` and an existing itch.io project `turret-py`. For a manual upload:

1. `npm run itch` builds the game and packs it into `turret-py-itch.zip`.
2. On itch.io, create a project with kind **HTML** and upload the zip as "This file will be played in the browser".
3. Set the viewport to 1280 × 720 and tick **SharedArrayBuffer support**: it turns on the watchdog that stops a stuck script. Without it the game still runs.

## Credits

All music and sound effects are CC0 (public domain). Thanks to the creators:

### Music
- "Menu Music" by **mrpoly**, [opengameart.org/content/menu-music](https://opengameart.org/content/menu-music)

### Sound effects
- **Kenney** ([kenney.nl](https://kenney.nl)): Sci-Fi Sounds, Interface Sounds and 63 Digital Sound Effects
- **SubspaceAudio** (Juhani Junkala): [The Essential Retro Video Game Sound Effects Collection](https://opengameart.org/content/512-sound-effects-8-bit-style)
- **rubberduck**: [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx)

The sound effects are trimmed, faded and filtered for the game.
