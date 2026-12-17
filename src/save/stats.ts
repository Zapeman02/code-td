import { ENEMY_TYPES, type EnemyType } from "../shared/codes";
import type { WaveStats } from "../sim/world";

type Store = Pick<Storage, "getItem" | "setItem">;

/** Lifetime totals for the stats page. Stars and cleared levels come from Progress. */
export interface PlayerStats {
  version: 1;
  kills: Partial<Record<EnemyType, number>>;
  shots: number;
  misses: number;
  wavesCleared: number;
  leaks: number;
  deploys: number;
  defeats: number;
  /** Most waves cleared in one endless run. */
  endlessBest: number;
}

export const emptyPlayerStats = (): PlayerStats => ({ version: 1, kills: {}, shots: 0, misses: 0, wavesCleared: 0, leaks: 0, deploys: 0, defeats: 0, endlessBest: 0 });

export function totalKills(s: PlayerStats): number {
  return Object.values(s.kills).reduce((n, k) => n + k, 0);
}

export function recordWave(s: PlayerStats, wave: number, w: WaveStats, endless: boolean): PlayerStats {
  const kills = { ...s.kills };
  for (const [type, n] of Object.entries(w.kills) as [EnemyType, number][]) kills[type] = (kills[type] ?? 0) + n;
  return {
    ...s,
    kills,
    shots: s.shots + w.shots,
    misses: s.misses + w.misses,
    wavesCleared: s.wavesCleared + 1,
    leaks: s.leaks + w.leaks.length,
    endlessBest: endless ? Math.max(s.endlessBest, wave) : s.endlessBest,
  };
}

const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

function parse(data: unknown): PlayerStats | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.version !== 1) return null;
  const rawKills = typeof d.kills === "object" && d.kills !== null ? (d.kills as Record<string, unknown>) : {};
  const kills: PlayerStats["kills"] = {};
  for (const type of ENEMY_TYPES) if (count(rawKills[type]) > 0) kills[type] = count(rawKills[type]);
  return {
    version: 1,
    kills,
    shots: count(d.shots),
    misses: count(d.misses),
    wavesCleared: count(d.wavesCleared),
    leaks: count(d.leaks),
    deploys: count(d.deploys),
    defeats: count(d.defeats),
    endlessBest: count(d.endlessBest),
  };
}

export class StatsStore {
  constructor(
    private readonly storage: Store,
    private readonly key = "codetd.stats",
  ) {}

  load(): PlayerStats {
    try {
      const raw = this.storage.getItem(this.key);
      return (raw && parse(JSON.parse(raw))) || emptyPlayerStats();
    } catch {
      return emptyPlayerStats();
    }
  }

  write(s: PlayerStats): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(s));
    } catch {
      /* storage unavailable */
    }
  }
}
