import { WIN_WAVE } from "../data/economy";
import { FREEPLAY, ROUNDS, type SpawnGroup } from "../data/rounds";
import { enemyThreat, waveThreat } from "../data/threat";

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

/** Threat of the last hand-written wave: freeplay grows from there. */
const START_THREAT = waveThreat(ROUNDS[ROUNDS.length - 1]);

/** A threat budget that grows every wave, split evenly over the groups; bosses come out of it first. */
export function freeplayWave(wave: number, base = WIN_WAVE): { groups: SpawnGroup[]; hpMul: number } {
  const k = wave - base;
  const rand = mulberry32(wave);
  const hpMul = FREEPLAY.startHpMul * FREEPLAY.hpGrowth ** k;
  let budget = START_THREAT * FREEPLAY.threatGrowth ** k;
  const groups: SpawnGroup[] = [];
  if (k % FREEPLAY.bossEvery === 0) {
    const count = k / FREEPLAY.bossEvery;
    groups.push({ enemy: "boss", count, interval: 4, delay: 0 });
    budget -= count * enemyThreat("boss", hpMul);
  }
  const share = budget / FREEPLAY.groupsPerWave;
  for (let i = 0; i < FREEPLAY.groupsPerWave; i++) {
    const enemy = FREEPLAY.pool[Math.floor(rand() * FREEPLAY.pool.length)];
    const camoChance = enemy === "runner" ? FREEPLAY.runnerCamo : Math.min(FREEPLAY.camoMax, FREEPLAY.camoStart + FREEPLAY.camoPerWave * k);
    const camo = rand() < camoChance;
    groups.push({
      enemy,
      camo,
      count: Math.max(1, Math.round(share / enemyThreat(enemy, hpMul, camo))),
      interval: Math.max(FREEPLAY.minInterval, FREEPLAY.baseInterval - FREEPLAY.intervalPerWave * k),
      delay: i * 3,
    });
  }
  return { groups, hpMul };
}
