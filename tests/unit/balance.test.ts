import { describe, expect, it } from "vitest";
import type { Action, DecisionRequest } from "../../src/brain/brain";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { LEVELS, type LevelDef } from "../../src/data/levels";
import { emptyProgress, tierUnlocks, unlockTier, unlocksFor, type Progress } from "../../src/save/progress";
import { TRAIT_BIT, TURRET_TYPES, type TurretType } from "../../src/shared/codes";
import { DT } from "../../src/sim/constants";
import { angleTo } from "../../src/sim/geometry";
import { TURRETS, tierBlock } from "../../src/data/towers";
import { World } from "../../src/sim/world";

const MAX_WAVE_SECONDS = 600;
const BASE_ORDER: readonly TurretType[] = ["gunner", "gunner", "cannon", "sniper", "cryo"];

/** Chapter 1 turrets, then one of every later turret the level has unlocked. */
function buildOrder(unlocks: readonly string[]): TurretType[] {
  const extra = TURRET_TYPES.filter((t) => TURRETS[t].unlock && unlocks.includes(TURRETS[t].unlock!));
  return [...BASE_ORDER, ...extra];
}

interface Strategy {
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
  leaks: number;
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
    decide: (req) => {
      if (req.enemies.length === 0) {
        let angle = holdAngle.get(req.turretId);
        if (angle === undefined) {
          angle = nearestPathAngle(world, req);
          holdAngle.set(req.turretId, angle);
        }
        return { kind: "scan", mode: "hold", width: 90, angle, left: 0, right: 0 };
      }
      // Support turrets pick the toughest enemy to mark, ping or designate.
      const support = req.type === "purifier" || req.type === "spotter";
      const e = support ? req.enemies.reduce((a, b) => (b.maxHp > a.maxHp ? b : a)) : req.enemies[0];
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
  return { decide: brain.decideFn };
}

/** Free spots close to the road, nearest first. */
function spotsFor(world: World): { x: number; y: number }[] {
  const spots: { x: number; y: number; d: number }[] = [];
  for (let x = 40; x < world.map.width - 30; x += 55) {
    for (let y = 40; y < world.map.height - 30; y += 55) {
      const d = world.path.distanceTo(x, y);
      if (d < 110 && world.canPlace("gunner", x, y)) spots.push({ x, y, d });
    }
  }
  return spots.sort((a, b) => a.d - b.d);
}

function buildPhase(world: World, spots: readonly { x: number; y: number }[], placed: { n: number }, order: readonly TurretType[], needsCamo = false): void {
  for (;;) {
    // A player facing camo buys camo sight (the Sniper's Thermal Scope) before anything else.
    // With a Radar unlocked, one goes down first: it reveals camo for everyone near it.
    if (needsCamo && order.includes("radar") && !world.turrets.some((t) => t.def.type === "radar") && placed.n < spots.length) {
      if (world.placeTurret("radar", spots[placed.n].x, spots[placed.n].y).ok) {
        placed.n++;
        continue;
      }
    }
    if (needsCamo && !world.turrets.some((t) => t.stats.seesCamo)) {
      const sight = world.turrets.flatMap((t) => ([0, 1] as const).map((path) => ({ t, path })))
        .find(({ t, path }) => !tierBlock(t.tiers, path, world.tierUnlocks[t.def.type]) && t.def.paths[path].tiers[t.tiers[path]].mods.camoSight);
      if (sight && world.upgradeTurret(sight.t.id, sight.path).ok) continue;
    }
    if (placed.n < spots.length) {
      const type = order[placed.n % order.length];
      const spot = spots[placed.n];
      if (world.placeTurret(type, spot.x, spot.y).ok) {
        placed.n++;
        continue;
      }
      if (!world.canPlace(type, spot.x, spot.y)) {
        placed.n++;
        continue;
      }
    }
    let cheapest: { id: number; path: 0 | 1; cost: number } | null = null;
    for (const t of world.turrets) {
      for (const path of [0, 1] as const) {
        if (tierBlock(t.tiers, path, world.tierUnlocks[t.def.type])) continue;
        const cost = t.def.paths[path].tiers[t.tiers[path]].cost;
        if (cost <= world.water && (!cheapest || cost < cheapest.cost)) cheapest = { id: t.id, path, cost };
      }
    }
    if (!cheapest) return;
    world.upgradeTurret(cheapest.id, cheapest.path);
  }
}

/** A player who earned 2 stars on every earlier level and spent them round-robin in the workshop. */
function workshopFor(level: LevelDef): Progress {
  let p = emptyProgress();
  for (const l of LEVELS.slice(0, LEVELS.indexOf(level))) p = { ...p, stars: { ...p.stars, [l.id]: [true, true, false] } };
  for (let changed = true; changed; ) {
    changed = false;
    for (const type of TURRET_TYPES) {
      for (const path of [0, 1] as const) {
        const next = unlockTier(p, type, path);
        if (next !== p) changed = true;
        p = next;
      }
    }
  }
  return p;
}

function playLevel(level: LevelDef, smart: boolean): GameResult {
  const brain = new FakeBrain();
  const unlocks = unlocksFor(emptyProgress(), level);
  const order = buildOrder(unlocks);
  const world = new World(brain, level, unlocks);
  world.tierUnlocks = tierUnlocks(workshopFor(level));
  const strategy = smart ? smartStrategy(world, brain) : lazyStrategy(brain);
  brain.decideFn = strategy.decide;
  const spots = spotsFor(world);
  const placed = { n: 0 };
  const rows: WaveRow[] = [];
  let gameOverWave: number | null = null;

  for (let wave = 1; wave <= level.waves.length; wave++) {
    buildPhase(world, spots, placed, order, smart && level.waves[wave - 1].some((g) => g.enemy === "camo"));
    world.startWave();
    for (let i = 0; i < MAX_WAVE_SECONDS / DT && world.phase === "wave"; i++) world.step();
    rows.push({ wave, hull: world.hull, water: Math.floor(world.water), turrets: world.turrets.length });
    if (world.phase === "gameover") {
      gameOverWave = wave;
      break;
    }
    if (world.phase === "wave") break;
  }
  return { rows, gameOverWave, won: world.won, hull: world.hull, leaks: world.leaks };
}

function table(title: string, result: GameResult): string {
  const lines = result.rows.map((r) => `${String(r.wave).padStart(4)} ${String(r.hull).padStart(5)} ${String(r.water).padStart(7)} ${String(r.turrets).padStart(8)}`);
  return `${title}\nwave  hull   water  turrets\n${lines.join("\n")}`;
}

describe("balance", () => {
  it("smart bot clears every campaign level", { timeout: 300000 }, () => {
    for (const level of LEVELS) {
      const result = playLevel(level, true);
      console.log(table(`SMART · ${level.name}`, result));
      expect(result.won, level.name).toBe(true);
    }
  });

  it("lazy bot clears the first level but not the whole campaign", { timeout: 300000 }, () => {
    const results = LEVELS.map((level) => playLevel(level, false));
    results.forEach((r, i) => console.log(table(`LAZY · ${LEVELS[i].name}`, r)));
    expect(results[0].won).toBe(true);
    expect(results.some((r) => !r.won)).toBe(true);
  });
});
