import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { AMMO } from "../../src/data/ammo";
import { WAVE_BONUS_BASE } from "../../src/data/economy";
import { ENEMIES, REGEN_DELAY } from "../../src/data/enemies";
import { MAPS } from "../../src/data/maps";
import { FREEPLAY } from "../../src/data/rounds";
import { COOLING_LEVELS, CPU_LEVELS, DEFAULT_WIDTH, MAX_HEAT, MAX_RANGE_MUL, TURRETS } from "../../src/data/towers";
import { ENDLESS, LEVELS, introducesCamo } from "../../src/data/levels";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { DT } from "../../src/sim/constants";
import { damageMultiplier } from "../../src/sim/damage";
import { Enemy, updateEnemy } from "../../src/sim/enemy";
import { freeplayWave } from "../../src/sim/freeplay";
import { angleDiff, rangeForWidth, rotateToward } from "../../src/sim/geometry";
import { Path } from "../../src/sim/path";
import { WaveSpawner } from "../../src/sim/spawner";
import { Turret } from "../../src/sim/turret";
import { World } from "../../src/sim/world";

function setup(): { brain: FakeBrain; world: World } {
  const brain = new FakeBrain();
  return { brain, world: new World(brain) };
}

function addEnemy(world: World, type: keyof typeof ENEMIES, dist: number): Enemy {
  const e = new Enemy(900 + world.enemies.length, ENEMIES[type], dist, 1);
  const p = world.path.pointAt(dist);
  e.x = p.x;
  e.y = p.y;
  world.enemies.push(e);
  return e;
}

function startEmptyWave(world: World): void {
  world.startWave();
}

describe("turret home direction", () => {
  const road = new Path([{ x: 0, y: 300 }, { x: 800, y: 300 }]);

  it("aims at the closest road point", () => {
    expect(road.aimFrom(400, 200)).toBe(90);
    expect(road.aimFrom(400, 400)).toBe(270);
    expect(road.aimFrom(30, 220)).toBe(90);
    expect(road.aimFrom(-100, 200)).toBe(45);
    expect(road.aimFrom(-100, 250)).toBe(27);
  });

  it("finds the closest road point", () => {
    expect(road.nearestPoint(400, 200)).toEqual({ x: 400, y: 300 });
    expect(road.nearestPoint(-100, 250)).toEqual({ x: 0, y: 300 });
    expect(road.nearestPoint(900, 350)).toEqual({ x: 800, y: 300 });
  });

  it("is set on placement, kept by AIM for free, and reset by a move", () => {
    const { world } = setup();
    world.water = 5000;
    const id = world.placeTurret("gunner", 250, 230).turretId as number;
    const t = world.getTurret(id) as Turret;
    expect(t.home).toBe(world.path.aimFrom(t.x, t.y));
    expect(t.angle).toBe(t.home);
    const water = world.water;
    expect(world.aimTurret(id, 361.4).ok).toBe(true);
    expect(t.home).toBe(1);
    expect(world.water).toBe(water);
    expect(world.aimTurret(id, Number.NaN).ok).toBe(false);
    expect(world.moveTurret(id, 600, 100).ok).toBe(true);
    expect(t.home).toBe(world.path.aimFrom(600, 100));
  });

  it("sends the brain the road point closest to the turret, wherever it stands", () => {
    const { brain, world } = setup();
    world.water = 5000;
    const roads: { x: number; y: number }[] = [];
    brain.decideFn = (req) => {
      roads.push(req.road);
      return { kind: "wait", seconds: 0.05 };
    };
    const id = world.placeTurret("gunner", 250, 230).turretId as number;
    world.aimTurret(id, 0);
    startEmptyWave(world);
    world.step();
    expect(roads.at(-1)).toEqual(world.path.nearestPoint(250, 230));
    world.moveTurret(id, 600, 100);
    for (let i = 0; i < 10; i++) world.step();
    expect(roads.at(-1)).toEqual(world.path.nearestPoint(600, 100));
    expect(roads.at(-1)).not.toEqual(world.path.nearestPoint(250, 230));
  });
});

describe("geometry", () => {
  it("handles angles and range", () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(10, 350)).toBe(-20);
    expect(rotateToward(0, 90, 30)).toBe(30);
    expect(rotateToward(10, 350, 30)).toBe(350);
    expect(rotateToward(10, 300, 30)).toBe(340);
    expect(rangeForWidth(120, 1, 120)).toBe(120);
    expect(rangeForWidth(120, 1, 20)).toBeCloseTo(120 * Math.sqrt(6));
    expect(rangeForWidth(120, 1, 10)).toBeCloseTo(MAX_RANGE_MUL * 120);
  });
});

describe("path", () => {
  const path = new Path(MAPS[0].path);
  it("interpolates", () => {
    const pts = MAPS[0].path;
    expect(path.pointAt(0)).toMatchObject({ x: pts[0].x, y: pts[0].y });
    const last = pts[pts.length - 1];
    expect(path.pointAt(path.length)).toMatchObject({ x: last.x, y: last.y });
    expect(path.pointAt(-5).x).toBe(pts[0].x);
    expect(path.pointAt(180)).toMatchObject({ x: 150, y: 150, angle: 0 });
    const curve = path.points;
    let sum = 0;
    for (let i = 1; i < curve.length; i++) sum += Math.hypot(curve[i].x - curve[i - 1].x, curve[i].y - curve[i - 1].y);
    expect(path.length).toBeCloseTo(sum);
  });
});

describe("placement", () => {
  it("validates positions and water", () => {
    const { world } = setup();
    expect(world.canPlace("gunner", 150, 150)).toBe(false);
    expect(world.canPlace("gunner", 150, 200)).toBe(true);
    expect(world.canPlace("gunner", 150, 150 + 20 + 22 - 1)).toBe(false);
    expect(world.canPlace("gunner", 150, 150 + 20 + 22)).toBe(true);
    expect(world.canPlace("gunner", 5, 400)).toBe(false);
    expect(world.placeTurret("gunner", 150, 200).ok).toBe(true);
    expect(world.canPlace("gunner", 170, 220)).toBe(false);
    expect(world.placeTurret("gunner", 150, 150)).toEqual({ ok: false, error: "Can't build here" });
    world.water = 10;
    expect(world.placeTurret("gunner", 500, 300)).toEqual({ ok: false, error: "Not enough water" });
  });
});

describe("enemy", () => {
  const path = new Path(MAPS[0].path);
  it("moves, slows and freezes", () => {
    const e = new Enemy(1, ENEMIES.basic, 0, 1);
    let t = 0;
    for (let i = 0; i < 60; i++, t += DT) updateEnemy(e, path, t, DT);
    expect(e.dist).toBeCloseTo(60);

    const s = new Enemy(2, ENEMIES.basic, 0, 1);
    s.slowFactor = 0.7;
    s.slowLeft = 10;
    for (let i = 0; i < 60; i++) updateEnemy(s, path, 0, DT);
    expect(s.dist).toBeCloseTo(42);

    const f = new Enemy(3, ENEMIES.basic, 0, 1);
    f.frozenLeft = 10;
    for (let i = 0; i < 60; i++) updateEnemy(f, path, 0, DT);
    expect(f.dist).toBe(0);
  });
});

describe("damage", () => {
  it("applies armor", () => {
    const e = new Enemy(1, ENEMIES.armored, 0, 1);
    expect(damageMultiplier(e, "normal")).toBe(0.25);
    expect(damageMultiplier(e, "pierce")).toBe(1);
  });

  it("shield absorbs first hit", () => {
    const { world } = setup();
    startEmptyWave(world);
    const e = addEnemy(world, "shielded", 100);
    world.placeTurret("sniper", 150, 200);
    const t = world.turrets[0];
    t.visible = [e];
    // shoot directly through the private path
    (world as unknown as { hitEnemy(e: Enemy, d: number, a: string, f: number, s: number): void }).hitEnemy(e, 1, "normal", 1, 0);
    expect(e.shield).toBe(false);
    expect(e.hp).toBe(4);
    (world as unknown as { hitEnemy(e: Enemy, d: number, a: string, f: number, s: number): void }).hitEnemy(e, 1, "normal", 1, 0);
    expect(e.hp).toBe(3);
  });

  it("splitter spawns children and pays reward", () => {
    const { world } = setup();
    startEmptyWave(world);
    const e = addEnemy(world, "splitter", 100);
    const before = world.water;
    (world as unknown as { hitEnemy(e: Enemy, d: number, a: string, f: number, s: number): void }).hitEnemy(e, 100, "normal", 1, 0);
    expect(e.alive).toBe(false);
    expect(world.water).toBe(before + ENEMIES.splitter.reward);
    const kids = world.enemies.filter((x) => x !== e);
    expect(kids.length).toBe(3);
    expect(kids.every((k) => k.def.type === "basic")).toBe(true);
  });

  it("regen heals only after delay", () => {
    const path = new Path(MAPS[0].path);
    const e = new Enemy(1, ENEMIES.regen, 0, 1);
    e.hp = 5;
    e.lastDamageTime = 0;
    updateEnemy(e, path, REGEN_DELAY - 0.1, DT);
    expect(e.hp).toBe(5);
    updateEnemy(e, path, REGEN_DELAY, DT);
    expect(e.hp).toBeGreaterThan(5);
  });
});

describe("leak", () => {
  it("reduces hull and ends the game", () => {
    const { world } = setup();
    startEmptyWave(world);
    const e = addEnemy(world, "basic", world.path.length - 0.5);
    e.hp = 2.2;
    world.step();
    expect(world.hull).toBe(100 - 3);
    world.hull = 2;
    addEnemy(world, "basic", world.path.length - 0.5);
    world.step();
    expect(world.hull).toBe(0);
    expect(world.phase).toBe("gameover");
    expect(world.events.some((ev) => ev.type === "gameOver")).toBe(true);
  });
});

describe("vision", () => {
  it("respects width and camo", () => {
    const t = new Turret(1, TURRETS.gunner, 300, 300);
    const behind = new Enemy(1, ENEMIES.basic, 0, 1);
    behind.x = 240;
    behind.y = 300;
    t.width = 60;
    expect(t.canSee(behind, false)).toBe(false);
    t.width = 360;
    expect(t.canSee(behind, false)).toBe(true);
    t.width = DEFAULT_WIDTH;
    const ahead = new Enemy(2, ENEMIES.basic, 0, 1);
    ahead.x = 380;
    ahead.y = 300;
    expect(t.canSee(ahead, false)).toBe(true);
    const camo = new Enemy(3, ENEMIES.runner, 0, 1, true);
    camo.x = 380;
    camo.y = 300;
    expect(t.canSee(camo, false)).toBe(false);
    expect(t.canSee(camo, true)).toBe(true);
  });
});

describe("camo trait", () => {
  it("can be added to any enemy type on top of its own traits", () => {
    const e = new Enemy(1, ENEMIES.armored, 0, 1, true);
    expect(e.has("camo")).toBe(true);
    expect(e.has("armored")).toBe(true);
    expect(new Enemy(2, ENEMIES.armored, 0, 1).has("camo")).toBe(false);
    expect(new Enemy(3, ENEMIES.runner, 0, 1).has("camo")).toBe(false);
  });

  it("hides a camo armored enemy from a turret without camo sight", () => {
    const t = new Turret(1, TURRETS.gunner, 300, 300);
    const e = new Enemy(1, ENEMIES.armored, 0, 1, true);
    e.x = 380;
    e.y = 300;
    expect(t.canSee(e, false)).toBe(false);
    expect(t.canSee(e, true)).toBe(true);
  });

  it("passes camo on to a splitter's children", () => {
    const { world } = setup();
    startEmptyWave(world);
    const e = new Enemy(900, ENEMIES.splitter, 100, 1, true);
    world.enemies.push(e);
    (world as unknown as { hitEnemy(e: Enemy, d: number, a: string, f: number, s: number): void }).hitEnemy(e, 100, "normal", 1, 0);
    const kids = world.enemies.filter((x) => x !== e);
    expect(kids).toHaveLength(3);
    expect(kids.every((k) => k.has("camo"))).toBe(true);
  });

  it("is spawned from a camo group", () => {
    const s = new WaveSpawner([{ enemy: "regen", count: 1, interval: 1, delay: 0, camo: true }], 1);
    expect(s.update(DT)).toEqual([expect.objectContaining({ enemy: "regen", camo: true })]);
  });

  it("only goes on other types than the Dust runner once the Radar arrives (area 5)", () => {
    const camoTypes = (chapter: number) => new Set(LEVELS.filter((l) => l.chapter === chapter).flatMap((l) => l.waves.flat()).filter((g) => g.camo).map((g) => g.enemy));
    for (const chapter of [1, 2, 3, 4]) expect([...camoTypes(chapter)].every((t) => t === "runner")).toBe(true);
    expect([...camoTypes(5), ...camoTypes(6)].some((t) => t !== "runner")).toBe(true);
  });

  it("introduces camo on exactly one level: the first with camo", () => {
    const intro = LEVELS.filter(introducesCamo);
    expect(intro).toHaveLength(1);
    const first = LEVELS.find((l) => l.waves.some((w) => w.some((g) => g.camo)));
    expect(intro[0]).toBe(first);
  });

  it("sends some Dust runners without camo", () => {
    const runners = LEVELS.flatMap((l) => l.waves.flat()).filter((g) => g.enemy === "runner");
    expect(runners.some((g) => !g.camo)).toBe(true);
  });
});

describe("heat", () => {
  it("adds rate squared and overheats", () => {
    const brain = new FakeBrain();
    const world = new World(brain, ENDLESS, ["thermal"]);
    startEmptyWave(world);
    world.placeTurret("gunner", 150, 200);
    const t = world.turrets[0];
    t.resetForBuild();
    const shoot = (world as unknown as { shoot(t: Turret, a: unknown, e: Enemy | null, x: number, y: number): void }).shoot.bind(world);
    shoot(t, { kind: "fire", target: { x: 0, y: 0 }, ammo: "normal", rate: 2 }, null, 150, 150);
    expect(t.heat).toBe(TURRETS.gunner.heatPerShot * 4);
    t.heat = 90;
    shoot(t, { kind: "fire", target: { x: 0, y: 0 }, ammo: "normal", rate: 2 }, null, 150, 150);
    expect(t.overheatLeft).toBe(3);
    expect(t.heat).toBe(MAX_HEAT);
  });

  it("cools faster while waiting than while overheated, and with cooling upgrades", () => {
    const { world } = setup();
    world.water = 10000;
    startEmptyWave(world);
    world.placeTurret("gunner", 150, 200);
    world.placeTurret("gunner", 450, 300);
    const [hot, waiting] = world.turrets;
    hot.heat = 100;
    hot.overheatLeft = 3;
    waiting.heat = 100;
    waiting.action = { kind: "wait", seconds: 3 };
    waiting.waitLeft = 3;
    const update = (world as unknown as { updateTurret(t: Turret): void }).updateTurret.bind(world);
    for (let i = 0; i < 30; i++) {
      update(hot);
      update(waiting);
    }
    expect(waiting.heat).toBeLessThan(hot.heat);
    expect(world.upgradeCooling(hot.id).ok).toBe(true);
    expect(hot.coolLevel).toBe(1);
    expect(world.water).toBe(10000 - TURRETS.gunner.cost * 2 - COOLING_LEVELS[1].cost);
  });
});

describe("economy", () => {
  it("upgrades, sells, deploys", () => {
    const { brain, world } = setup();
    world.water = 10000;
    const id = world.placeTurret("gunner", 150, 200).turretId!;
    const t = world.getTurret(id)!;
    expect(world.upgradeTurret(id, 1).ok).toBe(true);
    expect(t.tiers).toEqual([0, 1]);
    expect(world.water).toBe(10000 - 200 - 120);
    expect(t.stats.damage).toBe(2);
    world.upgradeTurret(id, 1);
    world.upgradeTurret(id, 1);
    expect(world.upgradeTurret(id, 1)).toEqual({ ok: false, error: "Maxed" });

    expect(world.upgradeCpu(id).ok).toBe(true);
    expect(brain.budgets.get(id)).toBe(CPU_LEVELS[1].budget);
    expect(CPU_LEVELS[1].budget).toBe(400);

    const code = "def action(turret, enemies):\n    return wait(1)\n";
    const { cost } = world.deployCost(code, t.code);
    expect(cost).toBeGreaterThan(0);
    const w1 = world.water;
    expect(world.deploy(id, code).ok).toBe(true);
    expect(world.water).toBe(w1 - cost);
    expect(t.code).toBe(code);
    expect(world.deploy(id, code).ok).toBe(true);
    expect(world.water).toBe(w1 - cost);

    const w2 = world.water;
    const bad = world.deploy(id, "nonsense");
    expect(bad).toEqual({ ok: false, error: "Define action" });
    expect(world.water).toBe(w2);

    const spent = t.totalSpent;
    expect(world.sellTurret(id).ok).toBe(true);
    expect(world.water).toBe(w2 + Math.floor(spent * 0.7));
    expect(world.turrets.length).toBe(0);
    expect(brain.installed.has(id)).toBe(false);
  });

  it("queues deploys during a wave and installs them when it ends", () => {
    const { brain, world } = setup();
    const id = world.placeTurret("gunner", 150, 200).turretId!;
    world.startWave();
    const code = DEFAULT_CODE + "# v2\nX = 1\n";
    const water = world.water;
    expect(world.deploy(id, code).ok).toBe(true);
    expect(world.turrets[0].queuedCode).toBe(code);
    expect(brain.installed.get(id)).not.toBe(code);
    expect(world.water).toBe(water);
    for (let i = 0; i < 20000 && world.phase === "wave"; i++) world.step();
    expect(world.phase).toBe("build");
    expect(world.turrets[0].code).toBe(code);
    expect(world.turrets[0].queuedCode).toBeNull();
    expect(brain.installed.get(id)).toBe(code);
  });

  it("cancels a queued deploy when the running code is deployed again", () => {
    const { world } = setup();
    const id = world.placeTurret("gunner", 150, 200).turretId!;
    world.startWave();
    world.deploy(id, DEFAULT_CODE + "X = 1\n");
    expect(world.deploy(id, DEFAULT_CODE).ok).toBe(true);
    expect(world.turrets[0].queuedCode).toBeNull();
  });
});

describe("decisions", () => {
  it("batches into one brain call", () => {
    const { brain, world } = setup();
    world.water = 10000;
    world.placeTurret("gunner", 150, 200);
    world.placeTurret("gunner", 450, 300);
    world.placeTurret("gunner", 700, 300);
    world.startWave();
    world.step();
    expect(brain.calls).toBe(1);
  });

  it("stalls on disallowed ammo", () => {
    const { brain, world } = setup();
    brain.decideFn = () => ({ kind: "fire", target: { x: 100, y: 100 }, ammo: "explosive", rate: 1 });
    world.placeTurret("gunner", 150, 200);
    world.startWave();
    world.step();
    const t = world.turrets[0];
    expect(t.stallLeft).toBeGreaterThan(0);
    expect(t.action.kind).toBe("error");
    expect(world.logs.some((l) => l.text === "Gunner can't use explosive ammo")).toBe(true);
  });

  it("pauses the wave on a code error until fixed and resumed", () => {
    const { brain, world } = setup();
    brain.decideFn = () => ({ kind: "fire", target: { enemyId: 999 }, ammo: "normal", rate: 1 });
    const id = world.placeTurret("gunner", 150, 200).turretId!;
    world.startWave();
    world.step();
    expect(world.errorPause).toEqual({ turretId: id, text: "Target #999 is not visible" });
    const time = world.time;
    world.step();
    expect(world.time).toBe(time);
    expect(world.deploy(id, DEFAULT_CODE + "\n").ok).toBe(true);
    expect(world.turrets[0].stallLeft).toBe(0);
    expect(world.resume().ok).toBe(true);
    world.step();
    expect(world.time).toBeGreaterThan(time);
  });

  it("stalls on invisible target", () => {
    const { brain, world } = setup();
    brain.decideFn = () => ({ kind: "fire", target: { enemyId: 999 }, ammo: "normal", rate: 1 });
    world.placeTurret("gunner", 150, 200);
    world.startWave();
    world.step();
    expect(world.turrets[0].stallLeft).toBeGreaterThan(0);
  });

  it("clamps rate without thermal", () => {
    const { brain, world } = setup();
    brain.decideFn = () => ({ kind: "fire", target: { x: 100, y: 100 }, ammo: "normal", rate: 5 });
    world.placeTurret("gunner", 150, 200);
    world.startWave();
    world.step();
    const a = world.turrets[0].action;
    expect(a.kind === "fire" && a.rate).toBe(1);
  });

  it("clamps rate with thermal", () => {
    const brain = new FakeBrain();
    const world = new World(brain, ENDLESS, ["thermal"]);
    brain.decideFn = () => ({ kind: "fire", target: { x: 100, y: 100 }, ammo: "normal", rate: 5 });
    world.placeTurret("gunner", 150, 200);
    world.startWave();
    world.step();
    const a = world.turrets[0].action;
    expect(a.kind === "fire" && a.rate).toBe(3);
  });
});

describe("full wave", () => {
  it("clears wave 1", () => {
    const { world } = setup();
    world.water = 10000;
    world.placeTurret("gunner", 250, 230);
    world.placeTurret("gunner", 380, 400);
    world.startWave();
    const before = world.water;
    let steps = 0;
    while (world.phase === "wave" && steps < 120 * 60) {
      world.step();
      steps++;
    }
    expect(world.phase).toBe("build");
    expect(world.hull).toBe(100);
    const kills = 10 * ENEMIES.basic.reward;
    const ammoSpent = before - world.water;
    expect(ammoSpent).toBeLessThanOrEqual(0);
    expect(world.water).toBe(before + kills + WAVE_BONUS_BASE + 1);
    expect(world.events.map((e) => e.type)).toEqual(["waveStart", "waveEnd"]);
  });
});

describe("spawner", () => {
  it("spawns on schedule", () => {
    const s = new WaveSpawner([{ enemy: "basic", count: 3, interval: 1, delay: 2 }], 1);
    const times: number[] = [];
    let t = 0;
    while (!s.done && t < 10) {
      t += DT;
      const out = s.update(DT);
      for (let i = 0; i < out.length; i++) times.push(Math.round(t * 10) / 10);
    }
    expect(times).toEqual([2, 3, 4]);
    expect(s.done).toBe(true);
  });
});

describe("freeplay", () => {
  it("mixes camo over many types, and not on every Dust runner", () => {
    const groups = Array.from({ length: 60 }, (_, i) => freeplayWave(31 + i).groups).flat();
    const camoTypes = new Set(groups.filter((g) => g.camo).map((g) => g.enemy));
    expect(camoTypes.size).toBeGreaterThan(2);
    expect(groups.some((g) => g.enemy === "runner" && !g.camo)).toBe(true);
    expect(groups.some((g) => g.enemy === "boss" && g.camo)).toBe(false);
  });

  it("is deterministic with bosses", () => {
    expect(freeplayWave(31)).toEqual(freeplayWave(31));
    expect(freeplayWave(31).hpMul).toBeCloseTo(FREEPLAY.startHpMul * FREEPLAY.hpGrowth);
    expect(freeplayWave(31).groups.length).toBe(FREEPLAY.groupsPerWave);
    expect(freeplayWave(35).groups.filter((g) => g.enemy === "boss")).toHaveLength(1);
  });
});

describe("misc", () => {
  it("cryo ammo freezes", () => {
    expect(AMMO.cryo.freezeDuration).toBe(1);
  });
});

describe("move", () => {
  it("moves a turret to a free spot for a small fee", () => {
    const { world } = setup();
    world.water = 1000;
    const a = world.placeTurret("gunner", 150, 200).turretId!;
    world.placeTurret("gunner", 300, 200);
    const before = world.water;
    expect(world.moveTurret(a, 300, 210)).toEqual({ ok: false, error: "Can't build here" });
    expect(world.moveTurret(a, 160, 200).ok).toBe(true);
    expect(world.getTurret(a)).toMatchObject({ x: 160, y: 200 });
    expect(world.water).toBe(before - Math.round(TURRETS.gunner.cost * 0.1));
  });
});
