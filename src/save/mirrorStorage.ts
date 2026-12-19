type Backing = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

/**
 * Keeps every key in memory as well as in the browser's storage. Some browsers wipe embedded game storage
 * while the tab is open; the copy here survives that, every write puts the lost keys back, and exports read from it.
 */
export class MirrorStorage {
  private readonly items = new Map<string, string>();

  constructor(private readonly backing: Backing) {
    try {
      for (let i = 0; i < backing.length; i++) {
        const key = backing.key(i);
        const value = key === null ? null : backing.getItem(key);
        if (key !== null && value !== null) this.items.set(key, value);
      }
    } catch {
      /* storage unavailable */
    }
  }

  get length(): number {
    return this.items.size;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
    try {
      this.backing.setItem(key, value);
    } catch {
      /* storage unavailable or full: the copy here still holds it */
    }
    this.restore();
  }

  removeItem(key: string): void {
    this.items.delete(key);
    try {
      this.backing.removeItem(key);
    } catch {
      /* storage unavailable */
    }
    this.restore();
  }

  /** Puts back keys the browser lost. Keys it still holds are left alone: another tab may have written them. */
  private restore(): void {
    try {
      for (const [key, value] of this.items) if (this.backing.getItem(key) === null) this.backing.setItem(key, value);
    } catch {
      /* storage unavailable or full */
    }
  }
}
