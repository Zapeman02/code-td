import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { levelById, practiceLevel } from "../../src/data/levels";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { World } from "../../src/sim/world";

function practiceWorld() {
  const brain = new FakeBrain();
  const world = new World(brain, practiceLevel([{ type: "fast", count: 3 }, { type: "basic", count: 0 }]));
  world.practice = true;
  const p = world.path.pointAt(300);
  let id: number | undefined;
  for (let dy = 40; id === undefined && dy < 200; dy += 10) id = world.placeTurret("gunner", p.x, p.y + dy).turretId ?? world.placeTurret("gunner", p.x, p.y - dy).turretId;
  return { brain, world, t: world.getTurret(id!)! };
}

function runWave(world: World): void {
  for (let i = 0; i < 100_000 && world.phase === "wave"; i++) world.step();
}

describe("practice", () => {
  it("builds one wave from the chosen enemies", () => {
    const level = practiceLevel([{ type: "fast", count: 3 }, { type: "armored", count: 0 }, { type: "boss", count: 1 }]);
    expect(level.waves).toHaveLength(1);
    expect(level.waves[0].map((g) => [g.enemy, g.count])).toEqual([["fast", 3], ["boss", 1]]);
    expect(levelById(level.id)?.name).toBe("Practice");
  });

  it("deploys for free, even mid-wave", () => {
    const { world, t } = practiceWorld();
    const water = world.water;
    world.startWave();
    const code = DEFAULT_CODE.replace("width=120", "width=90");
    expect(world.deployCost(code, t.code).cost).toBe(0);
    expect(world.deploy(t.id, code).ok).toBe(true);
    expect(t.code).toBe(code);
    expect(t.queuedCode).toBeNull();
    expect(world.water).toBe(water);
  });

  it("leaks cost nothing and the wave repeats without winning", () => {
    const { brain, world } = practiceWorld();
    brain.decideFn = () => ({ kind: "wait", seconds: 1 });
    const hull = world.hull;
    for (let i = 0; i < 2; i++) {
      expect(world.startWave().ok).toBe(true);
      runWave(world);
      expect(world.phase).toBe("build");
    }
    expect(world.hull).toBe(hull);
    expect(world.won).toBe(false);
    expect(world.events.some((e) => e.type === "win")).toBe(false);
  });

  it("keeps the last request each turret's code saw, with its tick", () => {
    const { world, t } = practiceWorld();
    world.startWave();
    for (let i = 0; i < 2000 && !world.lastRequests.has(t.id); i++) world.step();
    const last = world.lastRequests.get(t.id);
    expect(last?.request.turretId).toBe(t.id);
    expect(last?.tick).toBeGreaterThan(0);
    expect(last?.tick).toBeLessThanOrEqual(world.tick);
  });
});
