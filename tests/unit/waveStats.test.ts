import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { practiceLevel } from "../../src/data/levels";
import type { EnemyType, TurretType } from "../../src/shared/codes";
import { World, type WaveStats } from "../../src/sim/world";

function playWave(enemies: { type: EnemyType; count: number; camo?: boolean }[], turret?: TurretType): WaveStats {
  const world = new World(new FakeBrain(), practiceLevel(enemies));
  world.water = 100000;
  if (turret) {
    const p = world.path.pointAt(250);
    let id: number | undefined;
    for (let dy = 40; id === undefined && dy < 200; dy += 10) id = world.placeTurret(turret, p.x, p.y + dy).turretId ?? world.placeTurret(turret, p.x, p.y - dy).turretId;
    const t = world.getTurret(id!)!;
    t.angle = 0;
    t.width = 360;
  }
  world.startWave();
  for (let i = 0; i < 100_000 && world.phase === "wave"; i++) world.step();
  const end = world.events.find((e) => e.type === "waveEnd");
  if (end?.type !== "waveEnd") throw new Error("wave did not end");
  return end.stats;
}

describe("wave stats", () => {
  it("explains why enemies leaked", () => {
    const stats = playWave([{ type: "runner", count: 1, camo: true }, { type: "basic", count: 1 }]);
    expect(stats.leaks.map((l) => [l.type, l.reason])).toEqual([
      ["runner", "Camo: no turret could see it"],
      ["basic", "Never hit"],
    ]);
  });

  it("counts shots, overkill and scanning time", () => {
    const stats = playWave([{ type: "basic", count: 2 }], "sniper");
    expect(stats.leaks).toEqual([]);
    expect(stats.shots).toBeGreaterThanOrEqual(2);
    expect(stats.misses).toBeLessThanOrEqual(stats.shots);
    expect(stats.overkill).toBeGreaterThanOrEqual(2 * 3);
    expect(stats.scanSeconds).toBeGreaterThan(0);
  });

  it("counts kills by enemy type, split children included", () => {
    const stats = playWave([{ type: "splitter", count: 1 }, { type: "basic", count: 2 }], "cannon");
    const leakedBasics = stats.leaks.filter((l) => l.type === "basic").length;
    expect(stats.kills.splitter).toBe(1);
    expect(stats.kills.basic).toBeGreaterThan(0);
    expect((stats.kills.basic ?? 0) + leakedBasics).toBe(2 + 3);
    expect(Object.keys(stats.kills).sort()).toEqual(["basic", "splitter"]);
  });
});
