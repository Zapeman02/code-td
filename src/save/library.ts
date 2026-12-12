import { migrateCode } from "../shared/migrateCode";

export interface Snippet {
  name: string;
  source: string;
  savedAt: number;
}

export class Library {
  constructor(
    private readonly storage: Pick<Storage, "getItem" | "setItem">,
    private readonly key = "codetd.library",
  ) {}

  list(): Snippet[] {
    return this.read().sort((a, b) => b.savedAt - a.savedAt);
  }

  save(name: string, source: string): void {
    const rest = this.read().filter((s) => s.name !== name);
    const latest = rest.reduce((max, s) => Math.max(max, s.savedAt), 0);
    rest.push({ name, source, savedAt: Math.max(Date.now(), latest + 1) });
    this.write(rest);
  }

  remove(name: string): void {
    this.write(this.read().filter((s) => s.name !== name));
  }

  private read(): Snippet[] {
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return [];
      const data: unknown = JSON.parse(raw);
      if (!Array.isArray(data)) return [];
      return data.filter(isSnippet).map((s) => ({ ...s, source: migrateCode(s.source) }));
    } catch {
      return [];
    }
  }

  private write(items: Snippet[]): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(items));
    } catch {
      /* storage unavailable */
    }
  }
}

function isSnippet(v: unknown): v is Snippet {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  return typeof s.name === "string" && typeof s.source === "string" && typeof s.savedAt === "number";
}
