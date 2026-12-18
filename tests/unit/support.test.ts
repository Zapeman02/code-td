import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { ENEMIES } from "../../src/data/enemies";
import type { TurretType } from "../../src/shared/codes";
import { Enemy } from "../../src/sim/enemy";
import { World } from "../../src/sim/world";

/** Every turret holds a fixed cone instead of running the default script. */
function world(width = 360, angle = 0): World {
  const brain = new FakeBrain();
  brain.decideFn = () => ({ kind: "scan", mode: "hold", width, angle, left: 0, right: 0 });
  const w = new World(brain);
  w.practice = true;
  w.water = 100000;
  return w;
}

/** Places a turret next to the road near path distance `dist`. */
function place(w: World, type: TurretType, dist: number) {
  const p = w.path.pointAt(dist);
  let id: number | undefined;
  for (let dy = 40; id === undefined && dy < 200; dy += 10) id = w.placeTurret(type, p.x, p.y + dy).turretId ?? w.placeTurret(type, p.x, p.y - dy).turretId;
  return w.getTurret(id!)!;
}

function addEnemy(w: World, dist: number, type: keyof typeof ENEMIES, camo = false): Enemy {
  const e = new Enemy(900 + w.enemies.length, ENEMIES[type], dist, 1, camo);
  const p = w.path.pointAt(dist);
  e.x = p.x;
  e.y = p.y;
  w.enemies.push(e);
  return e;
}

describe("radar", () => {
  it("reveals camo enemies in range to other turrets", () => {
    const w = world();
    const g = place(w, "gunner", 300);
    w.startWave();
    const e = addEnemy(w, 300, "runner", true);
    w.step();
    expect(g.visible).not.toContain(e);
    place(w, "radar", 300);
    w.step();
    expect(g.visible).toContain(e);
  });

  it("a ping lets turrets see the enemy outside their cone", () => {
    const probe = world();
    const at = place(probe, "gunner", 300);
    const spot = probe.path.pointAt(300);
    const away = (Math.atan2(spot.y - at.y, spot.x - at.x) * 180) / Math.PI + 180;
    const w = world(20, away);
    const g = place(w, "gunner", 300);
    w.startWave();
    const e = addEnemy(w, 300, "basic");
    e.frozenLeft = 1e9;
    for (let i = 0; i < 60; i++) w.step();
    expect(g.visible).not.toContain(e);
    e.pingLeft = 3;
    w.step();
    expect(g.visible).toContain(e);
  });
});

describe("spotter", () => {
  it("gives linked turrets range and extra damage on designated enemies", () => {
    const w = world();
    const g = place(w, "gunner", 300);
    place(w, "spotter", 300);
    w.startWave();
    w.step();
    expect(g.rangeBoost).toBeCloseTo(1.2);
    expect(g.designateBoost).toBeCloseTo(0.35);
    const e = addEnemy(w, 900, "regen");
    e.designateLeft = 3;
    (w as unknown as { hitEnemy(...a: unknown[]): void }).hitEnemy(e, 2, "normal", 1, 0, g);
    expect(e.maxHp - e.hp).toBeCloseTo(2.7);
  });

  it("overwatch makes linked turrets see all around", () => {
    const w = world();
    const g = place(w, "gunner", 300);
    const s = place(w, "spotter", 300);
    s.setTiers([3, 0]);
    w.startWave();
    w.step();
    expect(g.fullVision).toBe(true);
  });
});
