export const SOUNDS = [
  "gunner", "cannon", "sniper", "cryo", "missile", "explosion", "kill", "water",
  "leak", "cleared", "place", "deploy", "error", "click", "boss", "sell", "overheat", "lose", "purifier", "barricade", "radar", "spotter",
] as const;
export type SoundName = (typeof SOUNDS)[number];

/** Shortest gap between two plays of the same sound, so rapid fire doesn't turn into noise. */
const MIN_GAP: Partial<Record<SoundName, number>> = { gunner: 0.07, water: 0.09, kill: 0.06, explosion: 0.08, cryo: 0.1 };
const DEFAULT_GAP = 0.05;
/** Small random pitch change keeps repeats from sounding mechanical. */
const PITCH_JITTER = 0.06;

/** Short Web Audio effects; the context starts on the first user gesture (browser autoplay rules). */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundName, number>();
  private volume = 0.7;
  private muted = false;

  constructor() {
    const unlock = (): void => {
      this.start();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = volume;
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : volume;
  }

  play(name: SoundName, gain = 1): void {
    const ctx = this.ctx;
    const buffer = this.buffers.get(name);
    if (!ctx || !this.master || !buffer || this.muted || this.volume <= 0) return;
    const last = this.lastPlayed.get(name) ?? -Infinity;
    if (ctx.currentTime - last < (MIN_GAP[name] ?? DEFAULT_GAP)) return;
    this.lastPlayed.set(name, ctx.currentTime);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * PITCH_JITTER;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start();
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }

  private start(): void {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(ctx.destination);
    for (const name of SOUNDS) {
      fetch(`sfx/${name}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => this.buffers.set(name, buffer))
        .catch(() => undefined);
    }
  }
}
