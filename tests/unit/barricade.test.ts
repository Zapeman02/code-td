import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { ENEMIES } from "../../src/data/enemies";
import { Enemy } from "../../src/sim/enemy";
import { World } from "../../src/sim/world";

function setup(practice = true) {
  const brain = new FakeBrain();
  const world = new World(brain);
  world.practice = practice;
  world.water = 100000;
  const p = world.path.pointAt(300);
  let id: number | undefined;
  for (let dy = 40; id === undefined && dy < 200; dy += 10) id = world.placeTurret("barricade", p.x, p.y + dy).turretId ?? world.placeTurret("barricade", p.x, p.y - dy).turretId;
  return { brain, world, t: id === undefined ? undefined : world.getTurret(id) };
}

function addEnemy(world: World, dist: number, type: keyof typeof ENEMIES = "regen"): Enemy {
  const e = new Enemy(900 + world.enemies.length, ENEMIES[type], dist, 1);
  const p = world.path.pointAt(dist);
  e.x = p.x;
  e.y = p.y;
  world.enemies.push(e);
  return e;
}

const barricades = (world: World) => world.projectiles.filter((p) => p.alive && p.barricade);

/** Puts a barricade at path distance `dist` through fire_at. */
function dropAt(brain: FakeBrain, world: World, dist: number): void {
  const spot = world.path.pointAt(dist);
  brain.decideFn = () => ({ kind: "fire", target: { x: spot.x, y: spot.y }, ammo: "normal", rate: 1 });
  for (let i = 0; i < 120 && barricades(world).length === 0; i++) world.step();
  brain.decideFn = () => ({ kind: "wait", seconds: 100 });
}

describe("barricade layer", () => {
  it("is locked outside practice until unlocked", () => {
    expect(setup(false).t).toBeUndefined();
  });

  it("fire(e) puts a barricade just ahead of e", () => {
    const { world, t } = setup();
    t!.width = 360;
    world.startWave();
    const e = addEnemy(world, 280);
    e.frozenLeft = 1e9;
    for (let i = 0; i < 120 && barricades(world).length === 0; i++) world.step();
    const b = barricades(world)[0].barricade!;
    expect(b.dist).toBeGreaterThan(e.dist);
    expect(b.dist - e.dist).toBeLessThan(80);
  });

  it("stops enemies until they chew through, then lets them pass", () => {
    const { brain, world } = setup();
    world.startWave();
    dropAt(brain, world, 300);
    const e = addEnemy(world, 250);
    for (let i = 0; i < 120; i++) world.step();
    expect(e.dist).toBeLessThan(300);
    expect(barricades(world)[0].barricade!.hp).toBeLessThan(15);
    for (let i = 0; i < 1200 && barricades(world).length > 0; i++) world.step();
    expect(barricades(world)).toHaveLength(0);
    for (let i = 0; i < 120; i++) world.step();
    expect(e.dist).toBeGreaterThan(300);
  });

  it("refuses points off the road", () => {
    const { brain, world, t } = setup();
    world.startWave();
    brain.decideFn = () => ({ kind: "fire", target: { x: t!.x, y: t!.y }, ammo: "normal", rate: 1 });
    for (let i = 0; i < 120; i++) world.step();
    expect(barricades(world)).toHaveLength(0);
  });

  it("spike mat hurts blocked enemies and kill zone makes them take more damage", () => {
    const { brain, world, t } = setup();
    t!.setTiers([3, 0]);
    world.startWave();
    dropAt(brain, world, 300);
    const e = addEnemy(world, 280);
    for (let i = 0; i < 90; i++) world.step();
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(e.trapped).toBe(true);
  });

  it("booby trap blows up when the barricade breaks", () => {
    const { brain, world, t } = setup();
    t!.setTiers([0, 1]);
    world.startWave();
    dropAt(brain, world, 300);
    const e = addEnemy(world, 290);
    barricades(world)[0].barricade!.hp = 0.01;
    world.step();
    expect(barricades(world)).toHaveLength(0);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
});
