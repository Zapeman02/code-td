import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { ENEMIES } from "../../src/data/enemies";
import { Enemy } from "../../src/sim/enemy";
import { World } from "../../src/sim/world";

function pod(practice = true) {
  const brain = new FakeBrain();
  const world = new World(brain);
  world.practice = practice;
  world.water = 100000;
  const p = world.path.pointAt(300);
  let id: number | undefined;
  for (let dy = 40; id === undefined && dy < 200; dy += 10) id = world.placeTurret("missile", p.x, p.y + dy).turretId ?? world.placeTurret("missile", p.x, p.y - dy).turretId;
  return { brain, world, t: id === undefined ? undefined : world.getTurret(id) };
}

function addEnemy(world: World, dist: number): Enemy {
  const e = new Enemy(900 + world.enemies.length, ENEMIES.armored, dist, 1);
  const p = world.path.pointAt(dist);
  e.x = p.x;
  e.y = p.y;
  world.enemies.push(e);
  return e;
}

const launched = (world: World) => world.projectiles.filter((p) => p.kind === "missile");

describe("missile pod", () => {
  it("is locked outside practice until unlocked", () => {
    expect(pod(false).t).toBeUndefined();
  });

  it("launches a salvo per shot that homes in and explodes", () => {
    const { world, t } = pod();
    t!.setTiers([2, 0]);
    t!.width = 360;
    world.startWave();
    const e = addEnemy(world, 300);
    for (let i = 0; i < 40 && launched(world).length === 0; i++) world.step();
    expect(launched(world)).toHaveLength(2);
    for (let i = 0; i < 300 && launched(world).length > 0; i++) world.step();
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it("asks guide() and flies to the point it returns", () => {
    const { brain, world, t } = pod();
    t!.width = 360;
    world.startWave();
    addEnemy(world, 300);
    const asked: number[] = [];
    const point = world.path.pointAt(600);
    brain.hookFn = (req) => {
      if (req.hook === "guide") asked.push(req.missile!.fuel);
      return { kind: "fire", target: { x: point.x, y: point.y }, ammo: "normal", rate: 1 };
    };
    for (let i = 0; i < 40 && launched(world).length === 0; i++) world.step();
    const m = launched(world)[0];
    m.missile!.guideLeft = 0;
    world.step();
    expect(asked.length).toBeGreaterThan(0);
    expect(asked[0]).toBeLessThan(t!.stats.fuel);
    expect([m.tx, m.ty]).toEqual([point.x, point.y]);
    expect(m.missile!.point).toBe(true);
  });

  it("falls out of the sky when the fuel runs out", () => {
    const { brain, world, t } = pod();
    t!.width = 360;
    world.startWave();
    addEnemy(world, 300);
    brain.hookFn = () => ({ kind: "fire", target: { x: -5000, y: -5000 }, ammo: "normal", rate: 1 });
    for (let i = 0; i < 40 && launched(world).length === 0; i++) world.step();
    expect(launched(world).length).toBeGreaterThan(0);
    world.enemies = [];
    for (let i = 0; i < 400; i++) world.step();
    expect(launched(world)).toHaveLength(0);
  });
});
