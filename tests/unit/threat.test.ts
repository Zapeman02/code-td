import { describe, expect, it } from "vitest";
import { LEVELS, dailyLevel } from "../../src/data/levels";
import { ROUNDS } from "../../src/data/rounds";
import { waveThreat } from "../../src/data/threat";
import { freeplayWave } from "../../src/sim/freeplay";

function dips(threats: number[]): string[] {
  return threats.flatMap((t, i) => (i > 0 && t <= threats[i - 1] ? [`wave ${i + 1}: ${Math.round(t)} <= ${Math.round(threats[i - 1])}`] : []));
}

describe("wave threat", () => {
  it.each(LEVELS.map((l) => [l.id, l] as const))("grows every wave in %s", (_, level) => {
    expect(dips(level.waves.map((w) => waveThreat(w, level.hpMul)))).toEqual([]);
  });

  it("grows every wave in endless, daily and freeplay", () => {
    const freeplay = Array.from({ length: 50 }, (_, i) => {
      const fp = freeplayWave(ROUNDS.length + 1 + i, ROUNDS.length);
      return waveThreat(fp.groups, fp.hpMul);
    });
    expect(dips([...ROUNDS.map((w) => waveThreat(w)), ...freeplay])).toEqual([]);
    for (let day = 1; day <= 28; day++) expect(dips(dailyLevel(`202612${String(day).padStart(2, "0")}`).waves.map((w) => waveThreat(w)))).toEqual([]);
  });
});
