import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { ENEMIES } from "../../src/data/enemies";
import { COOLING_LEVELS } from "../../src/data/towers";
import { Enemy } from "../../src/sim/enemy";
import { PURIFIER_INCOME, PURIFIER_INTERVAL } from "../../src/sim/turret";
import { DT } from "../../src/sim/constants";
import { World } from "../../src/sim/world";

function setup(practice = true) {
  const brain = new FakeBrain();
  const world = new World(brain);
  world.practice = practice;
  world.water = 100000;
  const p = world.path.pointAt(300);
  let id: number | undefined;
  for (let dy = 40; id === undefined && dy < 200; dy += 10) id = world.placeTurret("purifier", p.x, p.y + dy).turretId ?? world.placeTurret("purifier", p.x, p.y - dy).turretId;
  return { brain, world, t: id === undefined ? undefined : world.getTurret(id) };
}

function addEnemy(world: World, dist: number): Enemy {
  const e = new Enemy(900 + world.enemies.length, ENEMIES.basic, dist, 1);
  const p = world.path.pointAt(dist);
  e.x = p.x;
  e.y = p.y;
  world.enemies.push(e);
  return e;
}

/** Runs a wave that never ends on its own: one far-away enemy keeps it going. */
function startWave(world: World): void {
  world.startWave();
  addEnemy(world, 0).hp = 1e9;
}

describe("purifier", () => {
  it("is locked outside practice until unlocked", () => {
    expect(setup(false).t).toBeUndefined();
  });

  it("makes water on a timer during waves", () => {
    const { world } = setup();
    startWave(world);
    const before = world.water;
    for (let i = 0; i < Math.round(PURIFIER_INTERVAL / DT) + 2; i++) world.step();
    expect(world.water).toBeGreaterThanOrEqual(before + PURIFIER_INCOME);
  });

  it("pays +25% for kills in range and +50% for marked kills anywhere", () => {
    const { world, t } = setup();
    startWave(world);
    const near = addEnemy(world, 300);
    const far = addEnemy(world, 900);
    far.markLeft = 4;
    far.markBonus = t!.stats.markBonus;
    const reward = ENEMIES.basic.reward;
    let before = world.water;
    (world as unknown as { kill(e: Enemy): void }).kill(near);
    expect(world.water - before).toBe(Math.round(reward * 1.25));
    before = world.water;
    (world as unknown as { kill(e: Enemy): void }).kill(far);
    expect(world.water - before).toBe(Math.round(reward * 1.5));
  });

  it("fire(e) marks the enemy instead of hurting it", () => {
    const { world, t } = setup();
    t!.width = 360;
    startWave(world);
    const e = addEnemy(world, 300);
    for (let i = 0; i < 60 && e.markLeft === 0; i++) world.step();
    expect(e.markLeft).toBeGreaterThan(0);
    expect(e.hp).toBe(e.maxHp);
  });

  it("wet ground slows enemies in range, scalding mist makes them take more damage", () => {
    const { world, t } = setup();
    t!.setTiers([1, 3]);
    startWave(world);
    const e = addEnemy(world, 300);
    const far = addEnemy(world, 1200);
    world.step();
    expect(e.speedNow).toBeCloseTo(ENEMIES.basic.speed * 0.85);
    expect(e.hp).toBe(e.maxHp);
    expect(e.mistAmp).toBeCloseTo(0.2);
    expect(far.mistAmp).toBe(0);
    const hit = (x: Enemy) => (world as unknown as { hitEnemy(e: Enemy, d: number, a: string, f: number, s: number): void }).hitEnemy(x, 1, "normal", 1, 0);
    hit(e);
    hit(far);
    expect(e.maxHp - e.hp).toBeCloseTo(1.2);
    expect(far.maxHp - far.hp).toBeCloseTo(1);
  });

  it("coolant line makes nearby turrets cool faster", () => {
    const { world, t } = setup();
    t!.setTiers([0, 2]);
    const g = world.getTurret(world.placeTurret("gunner", t!.x + 50, t!.y).turretId!)!;
    startWave(world);
    g.heat = 50;
    world.step();
    expect(50 - g.heat).toBeCloseTo(COOLING_LEVELS[0].rate * 1.4 * DT, 5);
  });
});
