# Code TD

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
