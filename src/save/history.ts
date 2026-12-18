import { migrateCode } from "../shared/migrateCode";
import { TURRET_TYPES, type TurretType } from "../shared/codes";

type Store = Pick<Storage, "getItem" | "setItem">;

export type CommitKind = "deploy" | "clear" | "save";

export interface Commit {
  id: number;
  /** Content hash of the code; the code lives once in `blobs`. */
  hash: string;
  /** Hash of the previous commit on the same line (turret type, or save name). */
  parent: string | null;
  kind: CommitKind;
  time: number;
  type?: TurretType;
  levelId?: string;
  stars?: [boolean, boolean, boolean];
  /** Saves only: the name given in the terminal. */
  name?: string;
  /** Saves only: the name was deleted from the archive; the version stays in history. */
  deleted?: true;
}

export interface CommitMeta {
  kind: CommitKind;
  type?: TurretType;
  levelId?: string;
  stars?: [boolean, boolean, boolean];
  name?: string;
}

interface HistoryData {
  version: 1;
  blobs: Record<string, string>;
  commits: Commit[];
}

const MAX_COMMITS = 300;

/** FNV-1a, 32 bit, as 8 hex chars. Good enough to dedupe scripts of a few KB. */
export function hashCode(source: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    h ^= source.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const sameLine = (c: Commit, meta: CommitMeta): boolean => (meta.kind === "save" ? c.kind === "save" && c.name === meta.name && !c.deleted : c.kind !== "save" && c.type === meta.type);

/** Every deployed, saved and level-clearing version of the player's scripts, content-addressed. */
export class History {
  constructor(
    private readonly storage: Store,
    private readonly key = "codetd.history",
    private readonly legacyKey = "codetd.library",
  ) {}

  /** Newest first. */
  list(): Commit[] {
    return [...this.read().commits].reverse();
  }

  source(hash: string): string {
    return this.read().blobs[hash] ?? "";
  }

  /** Latest commit per save name, newest first. */
  named(): Commit[] {
    const seen = new Set<string>();
    return this.list().filter((c) => c.kind === "save" && c.name !== undefined && !c.deleted && !seen.has(c.name) && seen.add(c.name) !== undefined);
  }

  /** Takes a name out of the archive. Its versions stay in history; saving the name again starts it fresh. */
  deleteName(name: string): void {
    const data = this.read();
    for (const c of data.commits) if (c.kind === "save" && c.name === name) c.deleted = true;
    this.write(data);
  }

  /** Adds a commit unless the code equals the latest one on the same line (except level clears, which always mark a milestone). */
  commit(source: string, meta: CommitMeta, time = Date.now()): Commit | null {
    const data = this.read();
    const hash = hashCode(source);
    const prev = [...data.commits].reverse().find((c) => sameLine(c, meta));
    if (meta.kind !== "clear" && prev?.hash === hash) return null;
    const last = data.commits[data.commits.length - 1];
    const commit: Commit = { id: (last?.id ?? 0) + 1, hash, parent: prev?.hash ?? null, time: Math.max(time, last?.time ?? 0), ...meta };
    data.blobs[hash] = source;
    data.commits.push(commit);
    this.write(data);
    return commit;
  }

  private read(): HistoryData {
    try {
      const raw = this.storage.getItem(this.key);
      if (raw) return parse(JSON.parse(raw)) ?? empty();
      return this.migrateLibrary();
    } catch {
      return empty();
    }
  }

  /** The old flat script library becomes save commits. */
  private migrateLibrary(): HistoryData {
    const data = empty();
    const raw = this.storage.getItem(this.legacyKey);
    const items: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(items)) return data;
    const snippets = items
      .filter((s): s is { name: string; source: string; savedAt: number } => typeof s?.name === "string" && typeof s?.source === "string" && typeof s?.savedAt === "number")
      .sort((a, b) => a.savedAt - b.savedAt);
    snippets.forEach((s, i) => {
      const source = migrateCode(s.source);
      const hash = hashCode(source);
      data.blobs[hash] = source;
      data.commits.push({ id: i + 1, hash, parent: null, kind: "save", time: s.savedAt, name: s.name });
    });
    if (snippets.length > 0) this.write(data);
    return data;
  }

  private write(data: HistoryData): void {
    const commits = data.commits.slice(-MAX_COMMITS);
    const used = new Set(commits.map((c) => c.hash));
    const blobs = Object.fromEntries(Object.entries(data.blobs).filter(([h]) => used.has(h)));
    try {
      this.storage.setItem(this.key, JSON.stringify({ version: 1, blobs, commits }));
    } catch {
      /* storage unavailable */
    }
  }
}

const empty = (): HistoryData => ({ version: 1, blobs: {}, commits: [] });

const KINDS: readonly CommitKind[] = ["deploy", "clear", "save"];

function isCommit(v: unknown): v is Commit {
  if (typeof v !== "object" || v === null) return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c.id === "number" &&
    typeof c.hash === "string" &&
    (c.parent === null || typeof c.parent === "string") &&
    KINDS.includes(c.kind as CommitKind) &&
    typeof c.time === "number" &&
    (c.type === undefined || (TURRET_TYPES as readonly unknown[]).includes(c.type)) &&
    (c.levelId === undefined || typeof c.levelId === "string") &&
    (c.name === undefined || typeof c.name === "string") &&
    (c.deleted === undefined || c.deleted === true)
  );
}

function parse(data: unknown): HistoryData | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.version !== 1 || typeof d.blobs !== "object" || d.blobs === null || !Array.isArray(d.commits)) return null;
  const blobs: Record<string, string> = {};
  for (const [h, s] of Object.entries(d.blobs)) if (typeof s === "string") blobs[h] = s;
  return { version: 1, blobs, commits: d.commits.filter((c): c is Commit => isCommit(c) && c.hash in blobs) };
}
