import { WIN_WAVE } from "../data/economy";
import { FREEPLAY, type SpawnGroup } from "../data/rounds";

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function freeplayWave(wave: number, base = WIN_WAVE): { groups: SpawnGroup[]; hpMul: number } {
  const k = wave - base;
  const rand = mulberry32(wave);
  const hpMul = FREEPLAY.hpGrowth ** k;
  const groups: SpawnGroup[] = [];
  for (let i = 0; i < FREEPLAY.groupsPerWave; i++) {
    groups.push({
      enemy: FREEPLAY.pool[Math.floor(rand() * FREEPLAY.pool.length)],
      count: FREEPLAY.baseCount + FREEPLAY.countPerWave * k,
      interval: Math.max(FREEPLAY.minInterval, FREEPLAY.baseInterval - FREEPLAY.intervalPerWave * k),
      delay: i * 3,
    });
  }
  if (k % FREEPLAY.bossEvery === 0) {
    groups.push({ enemy: "boss", count: k / FREEPLAY.bossEvery, interval: 4, delay: 0 });
  }
  return { groups, hpMul };
}
