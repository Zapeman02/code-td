import { describe, expect, it } from "vitest";
import { MAPS } from "../../src/data/maps";
import { canPlaceClient } from "../../src/game/placement";
import { Library } from "../../src/save/library";
import { Path } from "../../src/sim/path";

function memoryStorage(initial?: string): Pick<Storage, "getItem" | "setItem"> {
  let value: string | null = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_k, v) => {
      value = v;
    },
  };
}

describe("Library", () => {
  it("lists newest first", () => {
    const lib = new Library(memoryStorage());
    lib.save("a", "1");
    lib.save("b", "2");
    expect(lib.list().map((s) => s.name)).toEqual(["b", "a"]);
  });

  it("overwrites on same name", () => {
    const lib = new Library(memoryStorage());
    lib.save("a", "1");
    lib.save("a", "2");
    expect(lib.list()).toHaveLength(1);
    expect(lib.list()[0].source).toBe("2");
  });

  it("removes", () => {
    const lib = new Library(memoryStorage());
    lib.save("a", "1");
    lib.save("b", "2");
    lib.remove("a");
    expect(lib.list().map((s) => s.name)).toEqual(["b"]);
  });

  it("returns [] on invalid JSON or shape", () => {
    expect(new Library(memoryStorage("{nope")).list()).toEqual([]);
    expect(new Library(memoryStorage('{"a":1}')).list()).toEqual([]);
    expect(new Library(memoryStorage('[{"name":1}]')).list()).toEqual([]);
  });
});

describe("canPlaceClient", () => {
  const map = MAPS[0];
  const path = new Path(map.path);

  it("rejects the road", () => {
    expect(canPlaceClient(map, path, [], 150, 150)).toBe(false);
  });

  it("accepts a free spot", () => {
    expect(canPlaceClient(map, path, [], 250, 230)).toBe(true);
  });

  it("rejects overlap with a turret", () => {
    expect(canPlaceClient(map, path, [{ x: 250, y: 230 }], 270, 230)).toBe(false);
  });

  it("rejects out of bounds", () => {
    expect(canPlaceClient(map, path, [], 5, 400)).toBe(false);
  });
});
