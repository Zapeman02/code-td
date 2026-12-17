import { describe, expect, it } from "vitest";
import { MAPS } from "../../src/data/maps";
import { canPlaceClient } from "../../src/game/placement";
import { Path } from "../../src/sim/path";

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
