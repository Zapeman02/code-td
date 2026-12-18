import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { ENEMIES } from "../../src/data/enemies";
import { LEVELS, turretChapter } from "../../src/data/levels";
import { TURRETS, tierBlock } from "../../src/data/towers";
import { DEFAULT_CODE, TURRET_TYPES } from "../../src/shared/codes";
import { emptyProgress, starsAvailable, tierLock, tierUnlocks, unlockTier, type Progress } from "../../src/save/progress";
import { Enemy } from "../../src/sim/enemy";
import { computeStats } from "../../src/sim/turret";
import { World } from "../../src/sim/world";

function addEnemy(world: World, dist: number): Enemy {
  const e = new Enemy(900 + world.enemies.length, ENEMIES.basic, dist, 1);
  const p = world.path.pointAt(dist);
  e.x = p.x;
  e.y = p.y;
  world.enemies.push(e);
  return e;
}

/** A turret right next to the road, facing an enemy, during a wave. */
function armed(type: "gunner" | "cannon", tiers: [number, number]) {
  const brain = new FakeBrain();
  const world = new World(brain);
  world.water = 100000;
  const p = world.path.pointAt(300);
  let id: number | undefined;
  for (let dy = 40; id === undefined && dy < 200; dy += 10) id = world.placeTurret(type, p.x, p.y + dy).turretId ?? world.placeTurret(type, p.x, p.y - dy).turretId;
  const t = world.getTurret(id!)!;
  for (const path of [0, 1] as const) while (t.tiers[path] < tiers[path]) expect(world.upgradeTurret(t.id, path).ok).toBe(true);
  t.width = 360;
  world.startWave();
  return { brain, world, t };
}

describe("upgrade paths", () => {
  it("twin feed fires faster without running hotter: each shot heats a third less", () => {
    const firstShotHeat = (tiers: [number, number]) => {
      const { brain, world, t } = armed("gunner", tiers);
      brain.decideFn = () => ({ kind: "fire", target: { x: t.x + 50, y: t.y }, ammo: "normal", rate: 1 });
      t.heat = 0;
      for (let i = 0; i < 120 && t.heat === 0; i++) world.step();
      return t.heat;
    };
    const base = firstShotHeat([0, 0]);
    expect(base).toBeGreaterThan(0);
    expect(firstShotHeat([1, 0])).toBeCloseTo(base * (2 / 3), 0);
  });

  it("computeStats folds both paths", () => {
    const g = TURRETS.gunner;
    const s = computeStats(g, [1, 3]);
    expect(s.cooldown).toBeCloseTo(g.cooldown * (2 / 3));
    expect(s.heatMul).toBeCloseTo(2 / 3);
    expect(s.damage).toBe(g.damage + 1 + 2);
    expect(s.rangeMul).toBeCloseTo(1.2);
    expect(s.ability).toBeNull();
    const shotgun = computeStats(g, [3, 0]);
    expect(shotgun.ability?.id).toBe("shotgun");
    expect(shotgun.pellets).toBe(10);
    expect(shotgun.abilityCooldown).toBeCloseTo(1.5);
  });

  it("allows tier 1 on both paths, then only one path goes further", () => {
    const open: [number, number] = [3, 3];
    expect(tierBlock([1, 0], 1, open)).toBeNull();
    expect(tierBlock([1, 1], 0, open)).toBeNull();
    expect(tierBlock([2, 1], 1, open)).toBe("Specialized in the other path");
    expect(tierBlock([0, 3], 0, open)).toBeNull();
    expect(tierBlock([1, 3], 0, open)).toBe("Specialized in the other path");
    expect(tierBlock([3, 0], 0, open)).toBe("Maxed");
    expect(tierBlock([1, 0], 0, [1, 3])).toBe("Unlock in the workshop");
  });

  it("World refuses tiers that aren't unlocked", () => {
    const world = new World(new FakeBrain());
    world.water = 10000;
    world.tierUnlocks = { ...world.tierUnlocks, gunner: [1, 0] };
    const id = world.placeTurret("gunner", 150, 200).turretId!;
    expect(world.upgradeTurret(id, 1)).toEqual({ ok: false, error: "Unlock in the workshop" });
    expect(world.upgradeTurret(id, 0).ok).toBe(true);
    expect(world.upgradeTurret(id, 0)).toEqual({ ok: false, error: "Unlock in the workshop" });
  });
});

describe("abilities", () => {
  it("runs the default shotgun when the hook is missing", () => {
    const { brain, world, t } = armed("gunner", [2, 0]);
    brain.decideFn = () => ({ kind: "wait", seconds: 5 });
    const e = addEnemy(world, 300);
    const hooks: string[] = [];
    brain.hookFn = (req) => {
      hooks.push(req.hook ?? "");
      return { kind: "default" };
    };
    for (let i = 0; i < 3 && world.projectiles.length === 0; i++) world.step();
    expect(hooks).toEqual(["shotgun"]);
    expect(world.projectiles.filter((p) => p.targetId === e.id)).toHaveLength(t.stats.pellets);
    expect(t.abilityLeft).toBeCloseTo(t.stats.abilityCooldown, 1);
  });

  it("holds the ability when the hook returns None", () => {
    const { brain, world, t } = armed("gunner", [2, 0]);
    brain.decideFn = () => ({ kind: "wait", seconds: 5 });
    brain.hookFn = () => ({ kind: "wait", seconds: 0 });
    addEnemy(world, 300);
    world.step();
    expect(world.projectiles).toHaveLength(0);
    expect(t.abilityLeft).toBeGreaterThan(0);
    expect(t.abilityLeft).toBeLessThan(1);
  });

  it("mortar sees the whole map and hits a point", () => {
    const { brain, world } = armed("cannon", [2, 0]);
    brain.decideFn = () => ({ kind: "wait", seconds: 5 });
    const far = addEnemy(world, world.path.length - 20);
    let seen: number[] = [];
    brain.hookFn = (req) => {
      seen = req.enemies.map((e) => e.id);
      return { kind: "fire", target: { x: 123, y: 456 }, ammo: "normal", rate: 1 };
    };
    world.step();
    expect(seen).toContain(far.id);
    const shell = world.projectiles.find((p) => p.kind === "shell");
    expect(shell && [shell.tx, shell.ty]).toEqual([123, 456]);
  });

  it("cluster shells drop bomblets", () => {
    const { brain, world, t } = armed("cannon", [0, 2]);
    brain.decideFn = () => ({ kind: "fire", target: { x: t.x + 40, y: t.y }, ammo: "normal", rate: 1 });
    let max = 0;
    for (let i = 0; i < 200; i++) {
      world.step();
      max = Math.max(max, world.projectiles.length);
    }
    expect(max).toBeGreaterThanOrEqual(3);
  });

  it("counts damage for DPS", () => {
    const { world, t } = armed("gunner", [0, 0]);
    addEnemy(world, 300);
    for (let i = 0; i < 120; i++) world.step();
    expect(t.damageDealt).toBeGreaterThan(0);
  });
});

describe("workshop", () => {
  const withStars = (n: number): Progress => {
    let p = emptyProgress();
    for (const l of LEVELS.slice(0, Math.ceil(n / 3))) p = { ...p, stars: { ...p.stars, [l.id]: [true, true, true] } };
    return p;
  };

  const tierStars = (chapter: number) =>
    TURRET_TYPES.filter((t) => turretChapter(t) === chapter)
      .flatMap((t) => TURRETS[t].paths.flatMap((p) => p.tiers.map((x) => x.stars)))
      .reduce((a, b) => a + b, 0);
  const chapterStars = (chapter: number) => LEVELS.filter((l) => l.chapter === chapter).length * 3;

  const lastChapter = Math.max(...LEVELS.map((l) => l.chapter));
  const upTo = (f: (chapter: number) => number, chapter: number) => Array.from({ length: chapter }, (_, i) => f(i + 1)).reduce((a, b) => a + b, 0);

  it("every later chapter hands out one turret", () => {
    for (let chapter = 2; chapter <= lastChapter; chapter++) expect(TURRET_TYPES.filter((t) => turretChapter(t) === chapter)).toHaveLength(1);
  });

  it("always leaves something to buy, and everything is affordable by the end", () => {
    for (let chapter = 1; chapter < lastChapter; chapter++) expect(upTo(tierStars, chapter)).toBeGreaterThanOrEqual(upTo(chapterStars, chapter));
    expect(upTo(tierStars, lastChapter)).toBeLessThanOrEqual(upTo(chapterStars, lastChapter));
  });

  it("prices tiers 1, 2 and 3 stars", () => {
    for (const t of TURRET_TYPES) for (const path of TURRETS[t].paths) expect(path.tiers.map((x) => x.stars)).toEqual([1, 2, 3]);
  });

  it("keeps chapter 2 turrets locked in the workshop", () => {
    expect(tierLock(withStars(3), "barricade", 0, 0)).toBe("Unlocks in area 2");
  });

  it("spends stars tier by tier", () => {
    let p = withStars(3);
    expect(tierLock(p, "gunner", 0, 1)).toBe("Unlock tier 1 first");
    p = unlockTier(p, "gunner", 0);
    expect(tierUnlocks(p).gunner).toEqual([1, 0]);
    expect(starsAvailable(p)).toBe(2);
    p = unlockTier(p, "gunner", 0);
    expect(tierUnlocks(p).gunner).toEqual([2, 0]);
    expect(starsAvailable(p)).toBe(0);
    expect(tierLock(p, "gunner", 0, 2)).toBe("Needs 3★");
    expect(unlockTier(p, "gunner", 0)).toBe(p);
  });

  it("adds an inactive hook stub for ability tiers", () => {
    let p = withStars(6);
    p = unlockTier(unlockTier(p, "gunner", 0), "gunner", 0);
    const code = p.codeByType.gunner ?? "";
    expect(code.startsWith(DEFAULT_CODE.trimEnd())).toBe(true);
    expect(code).toContain("def on_shotgun(turret, enemies):");
    expect(code).toContain("    return fire(enemies[0])");
    expect(Math.max(...code.split("\n").filter((l) => l.trim().startsWith("#")).map((l) => l.length))).toBeLessThanOrEqual(72);
    const again = unlockTier(p, "cannon", 0);
    expect(again.codeByType.gunner).toBe(code);
  });
});

describe("camo sight upgrades", () => {
  /** Upgrades path B `tiers` times and reports whether the turret saw a camo enemy before and after the last tier. */
  function seesCamo(type: "sniper" | "gunner", tiers: number): [boolean, boolean] {
    const brain = new FakeBrain();
    brain.decideFn = () => ({ kind: "wait", seconds: 5 });
    const world = new World(brain);
    world.water = 10000;
    const p = world.path.pointAt(300);
    const id = world.placeTurret(type, p.x, p.y + 60).turretId ?? world.placeTurret(type, p.x, p.y - 60).turretId!;
    const t = world.getTurret(id)!;
    t.width = 360;
    const camo = new Enemy(999, ENEMIES.runner, 300, 1, true);
    camo.x = p.x;
    camo.y = p.y;
    world.enemies.push(camo);
    world.startWave();
    for (let i = 0; i < tiers - 1; i++) expect(world.upgradeTurret(id, 1).ok).toBe(true);
    world.step();
    const before = t.visible.includes(camo);
    expect(world.upgradeTurret(id, 1).ok).toBe(true);
    world.step();
    return [before, t.visible.includes(camo)];
  }

  it("lets a sniper see camo with Thermal scope (path B tier 1)", () => {
    expect(seesCamo("sniper", 1)).toEqual([false, true]);
  });

  it("lets a gunner see camo with Long barrels (path B tier 2)", () => {
    expect(seesCamo("gunner", 2)).toEqual([false, true]);
  });
});

describe("point fire", () => {
  it("is limited to the turret's range, the mortar is not", () => {
    const { brain, world, t } = armed("cannon", [2, 0]);
    brain.decideFn = () => ({ kind: "fire", target: { x: t.x + 900, y: t.y }, ammo: "normal", rate: 1 });
    brain.hookFn = () => ({ kind: "wait", seconds: 0 });
    world.step();
    const a = t.action;
    expect(a.kind).toBe("fire");
    if (a.kind === "fire" && !("enemyId" in a.target)) expect(Math.hypot(a.target.x - t.x, a.target.y - t.y)).toBeCloseTo(t.range);
  });
});
