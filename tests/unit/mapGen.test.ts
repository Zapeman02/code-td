import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { LEVELS, dailyKey, dailyLevel, levelById, levelMap } from "../../src/data/levels";
import { MAP_STYLES, generateMap } from "../../src/data/mapGen";
import { inPool, type MapDef } from "../../src/data/maps";
import { distToSegment } from "../../src/sim/geometry";
import { World } from "../../src/sim/world";

/** Shortest distance between two axis-aligned road segments. */
function segmentGap(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }): number {
  return Math.min(distToSegment(a.x, a.y, c.x, c.y, d.x, d.y), distToSegment(b.x, b.y, c.x, c.y, d.x, d.y), distToSegment(c.x, c.y, a.x, a.y, b.x, b.y), distToSegment(d.x, d.y, a.x, a.y, b.x, b.y));
}

function checkMap(m: MapDef): void {
  const p = m.path;
  for (let i = 1; i < p.length; i++) expect(p[i].x === p[i - 1].x || p[i].y === p[i - 1].y).toBe(true);
  // Segments that don't share a corner keep room for turrets between them.
  for (let i = 0; i + 1 < p.length; i++) {
    for (let j = i + 2; j + 1 < p.length; j++) expect(segmentGap(p[i], p[i + 1], p[j], p[j + 1]), `${m.name} ${i}-${j}`).toBeGreaterThanOrEqual(100);
  }
  // No pool covers the road.
  for (let i = 0; i + 1 < p.length; i++) {
    for (let t = 0; t <= 1; t += 0.05) {
      const x = p[i].x + (p[i + 1].x - p[i].x) * t;
      const y = p[i].y + (p[i + 1].y - p[i].y) * t;
      expect(inPool(m, x, y, m.pathWidth / 2 + 4), `${m.name} pool on road`).toBe(false);
    }
  }
}

describe("map generator", () => {
  it("is deterministic per seed", () => {
    expect(generateMap(42)).toEqual(generateMap(42));
    expect(generateMap(42).path).not.toEqual(generateMap(43).path);
  });

  it("makes every style without crossings, cramped turns or pools on the road", () => {
    for (const style of MAP_STYLES) {
      for (let seed = 1; seed <= 80; seed++) checkMap(generateMap(seed, { style, pools: 3 }));
    }
  });

  it("every campaign map follows the same rules", () => {
    for (const level of LEVELS) checkMap(levelMap(level));
  });
});

describe("daily challenge", () => {
  it("is the same level for the same day and loads by id", () => {
    const a = dailyLevel("20261217");
    expect(a.id).toBe("daily-20261217");
    expect(levelById(a.id)?.map).toEqual(a.map);
    expect(dailyKey(new Date(2026, 11, 7))).toBe("20261207");
  });

  it("draws new waves every day, the same ones all day", () => {
    const days = ["20261217", "20261218", "20261219", "20270101"].map((k) => JSON.stringify(dailyLevel(k).waves));
    expect(new Set(days).size).toBe(days.length);
    expect(dailyLevel("20261217").waves).toEqual(dailyLevel("20261217").waves);
  });

  it("plays on its generated map, and pools block building", () => {
    const level = dailyLevel("20261217");
    const world = new World(new FakeBrain(), level);
    expect(world.map).toBe(level.map);
    const pool = generateMap(5, { pools: 2 }).pools![0];
    const w2 = new World(new FakeBrain(), { ...level, map: generateMap(5, { pools: 2 }) });
    expect(w2.canPlace("gunner", pool.x, pool.y)).toBe(false);
    world.startWave();
    for (let i = 0; i < 300; i++) world.step();
    expect(world.enemies.length).toBeGreaterThan(0);
  });
});
