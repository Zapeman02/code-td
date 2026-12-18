import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import { ENDLESS, LEVELS, newEnemies } from "../../src/data/levels";
import {
  ProgressStore,
  emptyProgress,
  isEndlessOpen,
  isLevelOpen,
  isAreaOpen,
  areaStars,
  areaStarsNeeded,
  recordCode,
  recordResult,
  totalStars,
  unlocksFor,
} from "../../src/save/progress";
import { DT } from "../../src/sim/constants";
import { World, type GameEvent, type LevelResult } from "../../src/sim/world";

function memoryStorage(initial: string | null = null): Pick<Storage, "getItem" | "setItem"> {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_k, v) => {
      value = v;
    },
  };
}

const result = (levelId: string, stars: [boolean, boolean, boolean]): LevelResult => ({ levelId, stars, leaks: 0, codeLines: 4, maxCodeLines: 6 });

describe("progress", () => {
  it("opens levels in order and endless after level 1", () => {
    let p = emptyProgress();
    expect(isLevelOpen(p, LEVELS[0])).toBe(true);
    expect(isLevelOpen(p, LEVELS[1])).toBe(false);
    expect(isEndlessOpen(p)).toBe(false);
    p = recordResult(p, result("l1", [true, false, true]));
    expect(isLevelOpen(p, LEVELS[1])).toBe(true);
    expect(isEndlessOpen(p)).toBe(true);
    expect(totalStars(p)).toBe(2);
  });

  it("opens the next area once its boss is beaten with 2 stars per level", () => {
    const area1 = LEVELS.filter((l) => l.chapter === 1);
    const area2First = LEVELS.find((l) => l.chapter === 2)!;
    let p = emptyProgress();
    for (const l of area1) p = recordResult(p, result(l.id, [true, false, false]));
    expect(isLevelOpen(p, area2First)).toBe(false);
    for (const l of area1.slice(0, -1)) p = recordResult(p, result(l.id, [true, true, false]));
    expect(areaStars(p, 1)).toBe(area1.length * 2 - 1);
    expect(isLevelOpen(p, area2First)).toBe(false);
    p = recordResult(p, result(area1[0].id, [true, true, true]));
    expect(isLevelOpen(p, area2First)).toBe(true);
  });

  it("keeps an area shut without its boss, however many stars", () => {
    const area1 = LEVELS.filter((l) => l.chapter === 1);
    let p = emptyProgress();
    for (const l of area1.slice(0, -1)) p = recordResult(p, result(l.id, [true, true, true]));
    expect(areaStars(p, 1)).toBeGreaterThanOrEqual(areaStarsNeeded(1));
    expect(isAreaOpen(p, 2)).toBe(false);
  });

  it("keeps the best stars per goal", () => {
    let p = recordResult(emptyProgress(), result("l1", [true, true, false]));
    p = recordResult(p, result("l1", [true, false, true]));
    expect(p.stars.l1).toEqual([true, true, true]);
  });

  it("gives campaign levels every unlock up to their own", () => {
    const p = emptyProgress();
    expect(unlocksFor(p, LEVELS[0])).toEqual([]);
    expect(unlocksFor(p, LEVELS[2])).toEqual(["health", "traits"]);
    expect(unlocksFor(p, ENDLESS)).toEqual([]);
    const cleared = recordResult(recordResult(p, result("l1", [true, false, false])), result("l2", [true, false, false]));
    expect(unlocksFor(cleared, ENDLESS)).toEqual(["health"]);
  });

  it("roundtrips through storage and survives garbage", () => {
    const storage = memoryStorage();
    const store = new ProgressStore(storage);
    const p = recordCode(recordResult(emptyProgress(), result("l1", [true, true, true])), "gunner", "def action(turret, enemies):\n    return wait(1)\n");
    store.write(p);
    expect(store.load()).toEqual(p);
    expect(new ProgressStore(memoryStorage("{bad")).load()).toEqual(emptyProgress());
    expect(new ProgressStore(memoryStorage('{"version":1,"stars":{"l1":[1]},"codeByType":{},"seen":[]}')).load().stars).toEqual({});
  });

  it("lists enemies new to a level", () => {
    expect(newEnemies(LEVELS[0])).toEqual(["basic", "fast"]);
    expect(newEnemies(LEVELS[2])).toEqual(["armored"]);
  });
});

describe("level world", () => {
  it("uses the level map and water, and wins after the last wave", () => {
    const brain = new FakeBrain();
    brain.decideFn = () => ({ kind: "wait", seconds: 1 });
    const level = { ...LEVELS[0], waves: [[{ enemy: "basic" as const, count: 1, interval: 1, delay: 0 }]] };
    const world = new World(brain, level, ["health"]);
    expect(world.water).toBe(level.startWater);
    expect(world.unlocks.has("health")).toBe(true);
    world.startWave();
    const events: GameEvent[] = [];
    for (let i = 0; i < 60 / DT && world.phase === "wave"; i++) {
      world.step();
      events.push(...world.events.splice(0));
    }
    const win = events.find((e) => e.type === "win");
    expect(win && win.type === "win" && win.result).toEqual({ levelId: "l1", stars: [true, false, true], leaks: 1, codeLines: 0, maxCodeLines: level.maxCodeLines });
    expect(world.startWave().ok).toBe(false);
  });

  it("starts new turrets with carried-over code", () => {
    const brain = new FakeBrain();
    const world = new World(brain, LEVELS[0]);
    const code = "def action(turret, enemies):\n    return wait(2)\n";
    world.starterCode = { gunner: code };
    const id = world.placeTurret("gunner", 250, 230).turretId as number;
    expect(world.getTurret(id)?.code).toBe(code);
    expect(brain.installed.get(id)).toBe(code);
  });

  it("never wins in endless", () => {
    const world = new World(new FakeBrain(), ENDLESS);
    world.wave = ENDLESS.waves.length;
    expect(world.startWave().ok).toBe(true);
    expect(world.won).toBe(false);
  });
});
