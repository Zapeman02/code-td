type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const PREFIX = "codetd.";
const GAME = "turret-py";

interface SaveFile {
  game: typeof GAME;
  version: 1;
  exported: string;
  data: Record<string, string>;
}

function ownKeys(storage: Store): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(PREFIX)) keys.push(key);
  }
  return keys;
}

/** Every game key in storage as one JSON file, so progress survives browsers that drop iframe storage. */
export function exportSave(storage: Store, now = new Date()): string {
  const data: Record<string, string> = {};
  for (const key of ownKeys(storage)) data[key] = storage.getItem(key) ?? "";
  const file: SaveFile = { game: GAME, version: 1, exported: now.toISOString(), data };
  return JSON.stringify(file);
}

export function saveFileName(now = new Date()): string {
  return `turret-py-save-${now.toISOString().slice(0, 10)}.json`;
}

/** Replaces all game keys with the file's. Returns an error message, or null when it worked. */
export function importSave(storage: Store, text: string): string | null {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return "Not a save file";
  }
  const f = file as Partial<SaveFile>;
  if (typeof f !== "object" || f === null || f.game !== GAME || f.version !== 1 || typeof f.data !== "object" || f.data === null) return "Not a Turret.py save file";
  const entries = Object.entries(f.data);
  if (entries.some(([k, v]) => !k.startsWith(PREFIX) || typeof v !== "string")) return "Save file is damaged";
  const backup = ownKeys(storage).map((k) => [k, storage.getItem(k) ?? ""] as const);
  try {
    replaceAll(storage, entries);
  } catch {
    replaceAll(storage, backup);
    return "Could not write the save";
  }
  return null;
}

function replaceAll(storage: Store, entries: readonly (readonly [string, string])[]): void {
  for (const key of ownKeys(storage)) storage.removeItem(key);
  for (const [k, v] of entries) storage.setItem(k, v);
}

/** Cleared levels between backup reminders. */
export const BACKUP_EVERY = 3;

export interface BackupState {
  /** Levels cleared since the last export. */
  clears: number;
  safariWarned: boolean;
}

export class BackupStore {
  constructor(
    private readonly storage: Pick<Storage, "getItem" | "setItem">,
    private readonly key = "codetd.backup",
  ) {}

  load(): BackupState {
    try {
      const d = JSON.parse(this.storage.getItem(this.key) ?? "{}") as Partial<Record<keyof BackupState, unknown>>;
      return { clears: typeof d.clears === "number" && d.clears >= 0 ? Math.floor(d.clears) : 0, safariWarned: d.safariWarned === true };
    } catch {
      return { clears: 0, safariWarned: false };
    }
  }

  write(b: BackupState): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(b));
    } catch {
      /* storage unavailable */
    }
  }
}

/** Safari keeps storage of games embedded on another site (like itch.io) only for the session. */
export function storageAtRisk(userAgent: string, embedded: boolean): boolean {
  return embedded && /safari/i.test(userAgent) && !/chrome|chromium|crios|fxios|edg|android/i.test(userAgent);
}
