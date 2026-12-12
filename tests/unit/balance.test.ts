import { describe, expect, it } from "vitest";
import type { Action, DecisionRequest } from "../../src/brain/brain";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { WIN_WAVE } from "../../src/data/economy";
import { UNLOCKS } from "../../src/data/unlocks";
import { TRAIT_BIT, type TurretType, type UnlockKey } from "../../src/shared/codes";
import { DT } from "../../src/sim/constants";
import { angleTo } from "../../src/sim/geometry";
import { World } from "../../src/sim/world";

const MAX_WAVE_SECONDS = 600;
const BUILD_ORDER: readonly TurretType[] = ["gunner", "gunner", "cannon", "sniper", "cryo"];
const SPOTS: readonly { x: number; y: number }[] = [
  { x: 245, y: 215 }, { x: 355, y: 215 }, { x: 245, y: 330 }, { x: 355, y: 330 },
  { x: 360, y: 395 }, { x: 450, y: 395 }, { x: 450, y: 505 }, { x: 540, y: 395 },
  { x: 540, y: 505 }, { x: 545, y: 330 }, { x: 655, y: 330 }, { x: 545, y: 255 },
  { x: 655, y: 255 }, { x: 660, y: 150 }, { x: 790, y: 255 }, { x: 910, y: 255 },
  { x: 790, y: 380 }, { x: 910, y: 380 }, { x: 790, y: 500 }, { x: 910, y: 500 },
  { x: 900, y: 545 }, { x: 800, y: 650 }, { x: 910, y: 660 },
];

interface Strategy {
  readonly unlocks: boolean;
  readonly decide: (req: DecisionRequest) => Action;
}

interface WaveRow {
  wave: number;
  hull: number;
  water: number;
  turrets: number;
}

interface GameResult {
  rows: WaveRow[];
  gameOverWave: number | null;
  won: boolean;
  hull: number;
}

function nearestPathAngle(world: World, req: DecisionRequest): number {
  let best = Infinity;
  let bx = 0;
  let by = 0;
  for (let d = 0; d <= world.path.length; d += 5) {
    const p = world.path.pointAt(d);
    const dist = (p.x - req.x) ** 2 + (p.y - req.y) ** 2;
    if (dist < best) {
      best = dist;
      bx = p.x;
      by = p.y;
    }
  }
  return angleTo(req.x, req.y, bx, by);
}

function smartStrategy(world: World, brain: FakeBrain): Strategy {
  const holdAngle = new Map<number, number>();
  return {
    unlocks: true,
    decide: (req) => {
      if (req.enemies.length === 0) {
        let angle = holdAngle.get(req.turretId);
        if (angle === undefined) {
          angle = nearestPathAngle(world, req);
          holdAngle.set(req.turretId, angle);
        }
        return { kind: "scan", mode: "hold", width: 90, angle, left: 0, right: 0 };
      }
      const e = req.enemies[0];
      const seesTraits = brain.unlocks.has("traits");
      let ammo: "normal" | "pierce" | "explosive" | "cryo" = "normal";
      if (seesTraits) {
        if ((req.type === "gunner" || req.type === "sniper") && e.traits & TRAIT_BIT.armored) ammo = "pierce";
        else if (req.type === "cannon" && e.traits & TRAIT_BIT.splitter) ammo = "explosive";
        else if (req.type === "cryo" && e.traits & TRAIT_BIT.fast) ammo = "cryo";
      }
      const rate = req.heat < 60 ? 1.2 : 0.8;
      return { kind: "fire", target: { enemyId: e.id }, ammo, rate };
    },
  };
}

function lazyStrategy(brain: FakeBrain): Strategy {
  return { unlocks: false, decide: brain.decideFn };
}

function wantedUnlock(wave: number, owned: ReadonlySet<UnlockKey>): UnlockKey | null {
  if (!owned.has("traits") && wave < 6) return "traits";
  if (!owned.has("radar") && wave >= 10 && wave < 15) return "radar";
  if (!owned.has("thermal") && wave > 8) return "thermal";
  return null;
}

function buildPhase(world: World, strategy: Strategy, spots: readonly { x: number; y: number }[], placed: { n: number }): void {
  for (;;) {
    const nextWave = world.wave + 1;
    if (strategy.unlocks) {
      const key = wantedUnlock(nextWave, world.unlocks);
      if (key) {
        const cost = UNLOCKS.find((u) => u.key === key)?.cost ?? Infinity;
        if (world.water >= cost) {
          world.buyUnlock(key);
          continue;
        }
      }
    }
    if (placed.n < spots.length) {
      const type = BUILD_ORDER[placed.n % BUILD_ORDER.length];
      const spot = spots[placed.n];
      if (world.placeTurret(type, spot.x, spot.y).ok) {
        placed.n++;
        continue;
      }
    }
    let cheapest: { id: number; cost: number } | null = null;
    for (const t of world.turrets) {
      if (t.level >= 3) continue;
      const cost = t.def.upgrades[t.level].cost;
      if (cost <= world.water && (!cheapest || cost < cheapest.cost)) cheapest = { id: t.id, cost };
    }
    if (!cheapest) return;
    world.upgradeTurret(cheapest.id);
  }
}

function playGame(smart: boolean): GameResult {
  const brain = new FakeBrain();
  const world = new World(brain);
  const strategy = smart ? smartStrategy(world, brain) : lazyStrategy(brain);
  brain.decideFn = strategy.decide;
  const spots = SPOTS.filter((s) => world.canPlace("gunner", s.x, s.y));
  const placed = { n: 0 };
  const rows: WaveRow[] = [];
  let gameOverWave: number | null = null;

  for (let wave = 1; wave <= WIN_WAVE; wave++) {
    buildPhase(world, strategy, spots, placed);
    world.startWave();
    for (let i = 0; i < MAX_WAVE_SECONDS / DT && world.phase === "wave"; i++) world.step();
    rows.push({ wave, hull: world.hull, water: Math.floor(world.water), turrets: world.turrets.length });
    if (world.phase === "gameover") {
      gameOverWave = wave;
      break;
    }
    if (world.phase === "wave") break;
  }
  return { rows, gameOverWave, won: world.won, hull: world.hull };
}

function table(title: string, result: GameResult): string {
  const lines = result.rows.map((r) => `${String(r.wave).padStart(4)} ${String(r.hull).padStart(5)} ${String(r.water).padStart(7)} ${String(r.turrets).padStart(8)}`);
  return `${title}\nwave  hull   water  turrets\n${lines.join("\n")}`;
}

describe("balance", () => {
  it("smart bot clears 30 waves but not for free", { timeout: 300000 }, () => {
    const result = playGame(true);
    console.log(table("SMART BOT", result));
    expect(result.won).toBe(true);
    expect(100 - result.hull).toBeGreaterThanOrEqual(10);
    const early = result.rows.find((r) => r.wave === 5);
    expect(100 - (early?.hull ?? 0)).toBeLessThanOrEqual(5);
  });

  it("lazy bot loses between waves 12 and 22", { timeout: 300000 }, () => {
    const result = playGame(false);
    console.log(table("LAZY BOT", result));
    expect(result.gameOverWave).not.toBeNull();
    expect(result.gameOverWave).toBeGreaterThanOrEqual(12);
    expect(result.gameOverWave).toBeLessThanOrEqual(22);
  });
});
