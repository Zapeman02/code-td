import { describe, expect, it } from "vitest";
import { emptyPlayerStats, recordWave, StatsStore, totalKills } from "../../src/save/stats";
import type { WaveStats } from "../../src/sim/world";

const wave = (over: Partial<WaveStats> = {}): WaveStats => ({ shots: 10, misses: 3, overkill: 0, scanSeconds: 0, leaks: [], kills: { basic: 4, boss: 1 }, ...over });

function memory(): Storage {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as Storage;
}

describe("player stats", () => {
  it("adds up waves", () => {
    let s = recordWave(emptyPlayerStats(), 1, wave(), false);
    s = recordWave(s, 2, wave({ kills: { basic: 1, fast: 2 }, leaks: [{ type: "fast", reason: "Never hit" }] }), false);
    expect(s.kills).toEqual({ basic: 5, boss: 1, fast: 2 });
    expect(totalKills(s)).toBe(8);
    expect([s.shots, s.misses, s.wavesCleared, s.leaks]).toEqual([20, 6, 2, 1]);
  });

  it("keeps the endless record from endless runs only", () => {
    let s = recordWave(emptyPlayerStats(), 12, wave(), true);
    expect(s.endlessBest).toBe(12);
    s = recordWave(s, 5, wave(), true);
    expect(s.endlessBest).toBe(12);
    s = recordWave(s, 20, wave(), false);
    expect(s.endlessBest).toBe(12);
  });

  it("survives a reload and rejects junk", () => {
    const storage = memory();
    const store = new StatsStore(storage);
    const s = { ...recordWave(emptyPlayerStats(), 7, wave(), true), deploys: 3, defeats: 2 };
    store.write(s);
    expect(store.load()).toEqual(s);
    storage.setItem("codetd.stats", JSON.stringify({ version: 1, kills: { basic: -2, fast: "x", boss: 2 }, shots: "a", endlessBest: 9 }));
    expect(store.load()).toEqual({ ...emptyPlayerStats(), kills: { boss: 2 }, endlessBest: 9 });
    storage.setItem("codetd.stats", "{not json");
    expect(store.load()).toEqual(emptyPlayerStats());
  });
});
