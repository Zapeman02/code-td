import { describe, expect, it } from "vitest";
import { ENEMIES, SPLIT_CHILD, SPLIT_COUNT } from "../../src/data/enemies";
import { WAVE_BONUS_BASE } from "../../src/data/economy";
import { LEVELS, type LevelDef } from "../../src/data/levels";
import type { SpawnGroup } from "../../src/data/rounds";
import { CROSSPATH_CAP, TURRETS, type Tiers } from "../../src/data/towers";
import { emptyProgress, tierUnlocks, unlockTier, unlocksFor, type Progress } from "../../src/save/progress";
import { TURRET_TYPES, type EnemyType, type Trait, type TurretType } from "../../src/shared/codes";
import { AMMO } from "../../src/data/ammo";
import { BOMBLET_DAMAGE_MUL } from "../../src/sim/world";
import { computeStats } from "../../src/sim/turret";

/** Waves that spawn faster than this are still fought over at least this long. */
const MIN_WINDOW = 8;

/**
 * Damage it takes to kill, per trait. Unlike threat.ts (which weighs waves for generation), armor counts
 * little since pierce ammo ignores it, and camo not at all since it costs sight, not damage.
 */
const KILL_MUL: Record<Trait, number> = { armored: 1.25, shielded: 1.5, fast: 1, splitter: 1, camo: 1, regen: 1.3, boss: 1 };

/** Damage needed to kill one enemy, children included, weighted up for fast enemies that spend less time in range. */
function killDamage(type: EnemyType, hpMul: number): number {
  const def = ENEMIES[type];
  const traitMul = def.traits.reduce((m, t) => m * KILL_MUL[t], 1);
  const children = def.traits.includes("splitter") ? SPLIT_COUNT * killDamage(SPLIT_CHILD, hpMul) : 0;
  return def.hp * hpMul * traitMul * Math.sqrt(def.speed / ENEMIES.basic.speed) + children;
}

/** A player who earned 2 stars on every earlier level and spent them round-robin in the workshop. */
function workshopFor(level: LevelDef): Progress {
  let p = emptyProgress();
  for (const l of LEVELS.slice(0, LEVELS.indexOf(level))) p = { ...p, stars: { ...p.stars, [l.id]: [true, true, false] } };
  for (let changed = true; changed; ) {
    changed = false;
    for (const type of TURRET_TYPES) {
      for (const path of [0, 1] as const) {
        const next = unlockTier(p, type, path);
        if (next !== p) changed = true;
        p = next;
      }
    }
  }
  return p;
}

/** Enemies of a wave one blast of this radius hits on average, weighted by how much damage each group needs. */
function splashHits(wave: readonly SpawnGroup[], radius: number, hpMul: number): number {
  let hits = 0;
  let weight = 0;
  for (const g of wave) {
    const spacing = ENEMIES[g.enemy].speed * g.interval;
    const w = g.count * killDamage(g.enemy, hpMul);
    hits += w * Math.min(g.count, 1 + (2 * radius) / spacing);
    weight += w;
  }
  return hits / weight;
}

/** Turret builds the level allows: every tier pair within the workshop and the cross-path cap, with total cost. */
function builds(level: LevelDef): { type: TurretType; tiers: Tiers; cost: number }[] {
  const unlocks = unlocksFor(emptyProgress(), level);
  const workshop = tierUnlocks(workshopFor(level));
  const out: { type: TurretType; tiers: Tiers; cost: number }[] = [];
  for (const type of TURRET_TYPES) {
    const def = TURRETS[type];
    if (def.damage === 0 || (def.unlock && !unlocks.includes(def.unlock))) continue;
    const [maxA, maxB] = workshop[type];
    for (let a = 0; a <= maxA; a++) {
      for (let b = 0; b <= maxB; b++) {
        if (a > CROSSPATH_CAP && b > CROSSPATH_CAP) continue;
        const tiers: Tiers = [a, b];
        const cost = def.cost + ([0, 1] as const).reduce<number>((sum, p) => sum + def.paths[p].tiers.slice(0, tiers[p]).reduce((c, t) => c + t.cost, 0), 0);
        out.push({ type, tiers, cost });
      }
    }
  }
  return out;
}

/** Best damage per second per water against this wave: splash counts once per enemy it reaches, bomblets as single hits. */
function bestDpsPerWater(level: LevelDef, wave: readonly SpawnGroup[]): number {
  const hpMul = level.hpMul ?? 1;
  let best = 0;
  for (const b of builds(level)) {
    const def = TURRETS[b.type];
    const s = computeStats(def, b.tiers);
    const radius = Math.max(s.splashRadius, ...def.ammo.map((a) => AMMO[a].splashRadius));
    const perShot = s.damage * (radius > 0 ? splashHits(wave, radius, hpMul) : 1) + s.damage * BOMBLET_DAMAGE_MUL * s.cluster;
    best = Math.max(best, (perShot * s.salvo) / s.cooldown / b.cost);
  }
  return best;
}

function waveReward(wave: readonly SpawnGroup[]): number {
  return wave.reduce((sum, g) => {
    const children = ENEMIES[g.enemy].traits.includes("splitter") ? SPLIT_COUNT * ENEMIES[SPLIT_CHILD].reward : 0;
    return sum + g.count * (ENEMIES[g.enemy].reward + children);
  }, 0);
}

function spawnWindow(wave: readonly SpawnGroup[]): number {
  return Math.max(MIN_WINDOW, ...wave.map((g) => g.delay + (g.count - 1) * g.interval));
}

/** Per wave: how many times over the damage a perfectly spent budget could deal outpaces the damage the wave brings per second. */
function waveScores(level: LevelDef): number[] {
  const hpMul = level.hpMul ?? 1;
  let water = level.startWater;
  return level.waves.map((wave, i) => {
    const score = (water * bestDpsPerWater(level, wave)) / (wave.reduce((sum, g) => sum + g.count * killDamage(g.enemy, hpMul), 0) / spawnWindow(wave));
    water += waveReward(wave) + WAVE_BONUS_BASE + i + 1;
    return score;
  });
}

/** Below this even the hardest wave asks for near-perfect play; Reed Hunt, cleared with 3 stars, scores about 1.5. */
const TOO_HARD = 1.25;
const TOO_EASY = 2.5;
const BOSS_TOO_EASY = 2;

const isBossLevel = (level: LevelDef): boolean => level.waves[level.waves.length - 1].some((g) => g.enemy === "boss");

/** A level is as hard as its hardest wave. */
function levelScore(level: LevelDef): number {
  return Math.min(...waveScores(level));
}

describe("difficulty", () => {
  it.each(LEVELS.map((level) => [level.name, level] as const))("%s is neither too easy nor too hard", (_, level) => {
    const score = levelScore(level);
    expect(score).toBeGreaterThanOrEqual(TOO_HARD);
    expect(score).toBeLessThanOrEqual(isBossLevel(level) ? BOSS_TOO_EASY : TOO_EASY);
  });
});
