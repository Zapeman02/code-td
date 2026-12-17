import { isSaveState, type SaveState } from "../sim/save";
import type { Speed } from "../worker/protocol";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export class SaveStore {
  constructor(
    private readonly storage: Store,
    private readonly key = "codetd.save",
  ) {}

  load(): SaveState | null {
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return null;
      const data: unknown = JSON.parse(raw);
      return isSaveState(data) ? data : null;
    } catch {
      return null;
    }
  }

  write(state: SaveState | null): void {
    try {
      if (state) this.storage.setItem(this.key, JSON.stringify(state));
      else this.storage.removeItem(this.key);
    } catch {
      /* storage unavailable */
    }
  }
}

export interface Settings {
  speed: Speed;
  showAllCones: boolean;
  sound: SoundLevels;
}

/** Each level is 0..1; music and sfx are scaled by master. */
export interface SoundLevels {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

const DEFAULT_SETTINGS: Settings = { speed: 1, showAllCones: false, sound: { master: 0.8, music: 0.5, sfx: 0.7, muted: false } };

export class SettingsStore {
  constructor(
    private readonly storage: Store,
    private readonly key = "codetd.settings",
  ) {}

  load(): Settings {
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const d = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
      const speed = d.speed === 1 || d.speed === 2 || d.speed === 3 ? d.speed : DEFAULT_SETTINGS.speed;
      const s = (typeof d.sound === "object" && d.sound !== null ? d.sound : {}) as Record<string, unknown>;
      const def = DEFAULT_SETTINGS.sound;
      const level = (v: unknown, fallback: number): number => (typeof v === "number" && v >= 0 && v <= 1 ? v : fallback);
      const sound = { master: level(s.master, def.master), music: level(s.music, def.music), sfx: level(s.sfx, def.sfx), muted: s.muted === true };
      return { speed, showAllCones: d.showAllCones === true, sound };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  write(s: Settings): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(s));
    } catch {
      /* storage unavailable */
    }
  }
}
