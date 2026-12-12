import { describe, expect, it } from "vitest";
import { ROUNDS } from "../../src/data/rounds";
import { WIN_WAVE } from "../../src/data/economy";

describe("data", () => {
  it("has one round per wave", () => {
    expect(ROUNDS.length).toBe(WIN_WAVE);
  });
});
