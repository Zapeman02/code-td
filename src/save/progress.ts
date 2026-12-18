import { LEVELS, turretChapter, type LevelDef } from "../data/levels";
import type { LevelResult } from "../sim/world";
import { MAX_TIER, TURRETS, hookStub, type Tiers } from "../data/towers";
import { migrateCode } from "../shared/migrateCode";
import { DEFAULT_CODE, TURRET_TYPES, type TurretType, type UnlockKey } from "../shared/codes";

type Store = Pick<Storage, "getItem" | "setItem">;

export interface Progress {
  version: 1;
  /** Best stars per level id: [cleared, no leaks, compact code]. */
  stars: Record<string, [boolean, boolean, boolean]>;
  /** Last deployed code per turret type, used as starter code in new levels. */
  codeByType: Partial<Record<TurretType, string>>;
  /** Unlock keys and enemy types whose intro card was shown. */
  seen: string[];
  /** Workshop: highest unlocked tier per upgrade path. */
  tiers: Partial<Record<TurretType, Tiers>>;
}

export const emptyProgress = (): Progress => ({ version: 1, stars: {}, codeByType: {}, seen: [], tiers: {} });

export function isCleared(p: Progress, id: string): boolean {
  return p.stars[id]?.[0] === true;
}

export function starCount(p: Progress, id: string): number {
  return (p.stars[id] ?? []).filter(Boolean).length;
}

export function totalStars(p: Progress): number {
  return LEVELS.reduce((n, l) => n + starCount(p, l.id), 0);
}

export function maxStars(): number {
  return LEVELS.length * 3;
}

/** Stars per level, on average, an area needs before the next one opens. */
export const AREA_STARS_PER_LEVEL = 2;

export function areaLevels(chapter: number): LevelDef[] {
  return LEVELS.filter((l) => l.chapter === chapter);
}

/** Stars earned in an area (spending them in the workshop doesn't lower this). */
export function areaStars(p: Progress, chapter: number): number {
  return areaLevels(chapter).reduce((n, l) => n + starCount(p, l.id), 0);
}

export function areaStarsNeeded(chapter: number): number {
  return areaLevels(chapter).length * AREA_STARS_PER_LEVEL;
}

/** An area opens once the one before has its boss beaten and enough stars. */
export function isAreaOpen(p: Progress, chapter: number): boolean {
  if (chapter <= 1) return true;
  const prev = areaLevels(chapter - 1);
  return isCleared(p, prev[prev.length - 1].id) && areaStars(p, chapter - 1) >= areaStarsNeeded(chapter - 1);
}

export function isLevelOpen(p: Progress, level: LevelDef): boolean {
  const i = LEVELS.indexOf(level);
  if (i <= 0) return true;
  const prev = LEVELS[i - 1];
  return prev.chapter === level.chapter ? isCleared(p, prev.id) : isAreaOpen(p, level.chapter);
}

export function isEndlessOpen(p: Progress): boolean {
  return isCleared(p, LEVELS[0].id);
}

/** Campaign levels get every unlock up to and including their own; endless gets what cleared levels gave. */
export function unlocksFor(p: Progress, level: LevelDef): UnlockKey[] {
  const i = LEVELS.indexOf(level);
  const source = i >= 0 ? LEVELS.slice(0, i + 1) : LEVELS.filter((l) => isCleared(p, l.id));
  return source.flatMap((l) => l.introduces);
}

export function unlockedTiers(p: Progress, type: TurretType): Tiers {
  return p.tiers[type] ?? [0, 0];
}

export function tierUnlocks(p: Progress): Record<TurretType, Tiers> {
  return Object.fromEntries(TURRET_TYPES.map((t) => [t, unlockedTiers(p, t)])) as Record<TurretType, Tiers>;
}

export function starsSpent(p: Progress): number {
  let n = 0;
  for (const type of TURRET_TYPES) {
    const tiers = unlockedTiers(p, type);
    TURRETS[type].paths.forEach((path, i) => {
      for (const t of path.tiers.slice(0, tiers[i])) n += t.stars;
    });
  }
  return n;
}

export function starsAvailable(p: Progress): number {
  return totalStars(p) - starsSpent(p);
}

/** Why tier `index` (0-based) on a path can't be unlocked now, or null if it can. Already unlocked gives "Unlocked". */
/** A turret behind an unlock is open once a level introducing it can be played. */
export function isTurretOpen(p: Progress, type: TurretType): boolean {
  const key = TURRETS[type].unlock;
  return key === undefined || LEVELS.some((l) => l.introduces.includes(key) && isLevelOpen(p, l));
}

export function tierLock(p: Progress, type: TurretType, path: 0 | 1, index: number): string | null {
  if (!isTurretOpen(p, type)) return `Unlocks in area ${turretChapter(type) ?? "?"}`;
  const have = unlockedTiers(p, type)[path];
  if (index < have) return "Unlocked";
  if (index > have) return `Unlock tier ${index} first`;
  const stars = TURRETS[type].paths[path].tiers[index].stars;
  if (starsAvailable(p) < stars) return `Needs ${stars}★`;
  return null;
}

/** Spends stars on the next tier of a path. Ability tiers add an inactive hook stub to the type's script. */
export function unlockTier(p: Progress, type: TurretType, path: 0 | 1): Progress {
  const have = unlockedTiers(p, type);
  if (have[path] >= MAX_TIER || tierLock(p, type, path, have[path]) !== null) return p;
  const tier = TURRETS[type].paths[path].tiers[have[path]];
  const next: [number, number] = [have[0], have[1]];
  next[path]++;
  let codeByType = p.codeByType;
  const code = p.codeByType[type] ?? DEFAULT_CODE;
  if (tier.ability && !code.includes(`def on_${tier.ability.id}(`)) {
    codeByType = { ...codeByType, [type]: `${code.trimEnd()}\n\n\n${hookStub(tier.ability)}` };
  }
  return { ...p, tiers: { ...p.tiers, [type]: next }, codeByType };
}

export function recordResult(p: Progress, r: LevelResult): Progress {
  const old = p.stars[r.levelId] ?? [false, false, false];
  const best = r.stars.map((s, i) => s || old[i]) as [boolean, boolean, boolean];
  return { ...p, stars: { ...p.stars, [r.levelId]: best } };
}

export function recordCode(p: Progress, type: TurretType, code: string): Progress {
  if (p.codeByType[type] === code) return p;
  return { ...p, codeByType: { ...p.codeByType, [type]: code } };
}

export function markSeen(p: Progress, keys: readonly string[]): Progress {
  const fresh = keys.filter((k) => !p.seen.includes(k));
  return fresh.length === 0 ? p : { ...p, seen: [...p.seen, ...fresh] };
}

const isStars = (v: unknown): v is [boolean, boolean, boolean] => Array.isArray(v) && v.length === 3 && v.every((b) => typeof b === "boolean");

function parse(data: unknown): Progress | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.version !== 1 || typeof d.stars !== "object" || d.stars === null || typeof d.codeByType !== "object" || d.codeByType === null || !Array.isArray(d.seen)) return null;
  const stars: Progress["stars"] = {};
  for (const [id, v] of Object.entries(d.stars)) if (isStars(v)) stars[id] = v;
  const codeByType: Progress["codeByType"] = {};
  for (const type of TURRET_TYPES) {
    const code = (d.codeByType as Record<string, unknown>)[type];
    if (typeof code === "string") codeByType[type] = migrateCode(code);
  }
  const seen = d.seen.filter((k): k is string => typeof k === "string");
  const tiers: Progress["tiers"] = {};
  const rawTiers = typeof d.tiers === "object" && d.tiers !== null ? (d.tiers as Record<string, unknown>) : {};
  for (const type of TURRET_TYPES) {
    const v = rawTiers[type];
    if (Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_TIER)) tiers[type] = [v[0], v[1]];
  }
  return { version: 1, stars, codeByType, seen, tiers };
}

export class ProgressStore {
  constructor(
    private readonly storage: Store,
    private readonly key = "codetd.progress",
  ) {}

  /** False on a first launch: nothing has been saved yet. */
  exists(): boolean {
    try {
      return this.storage.getItem(this.key) !== null;
    } catch {
      return false;
    }
  }

  load(): Progress {
    try {
      const raw = this.storage.getItem(this.key);
      return (raw && parse(JSON.parse(raw))) || emptyProgress();
    } catch {
      return emptyProgress();
    }
  }

  write(p: Progress): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(p));
    } catch {
      /* storage unavailable */
    }
  }
}
