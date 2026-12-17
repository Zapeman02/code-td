/** Share of the music volume while a level is being played: the same track, kept in the background. */
const GAME_MUL = 0.15;
const FADE_S = 2;
const SILENT = 0.001;
const FADE_STEP_S = 0.05;

/** One looping track, quieter in levels. Starts on the first user gesture (autoplay rules). */
export class Music {
  private readonly audio = new Audio("/music/menu.mp3");
  private volume = 0.5;
  private muted = false;
  private inGame = false;
  private started = false;
  private fade = 0;

  constructor() {
    this.audio.loop = true;
    this.audio.volume = 0;
    const start = (): void => {
      this.started = true;
      this.apply();
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = volume;
    this.muted = muted;
    this.apply();
  }

  setInGame(inGame: boolean): void {
    if (inGame === this.inGame) return;
    this.inGame = inGame;
    this.apply();
  }

  dispose(): void {
    window.clearInterval(this.fade);
    this.audio.pause();
  }

  private apply(): void {
    if (!this.started) return;
    const target = this.muted ? 0 : this.volume * (this.inGame ? GAME_MUL : 1);
    if (target > 0 && this.audio.paused) void this.audio.play().catch(() => undefined);
    window.clearInterval(this.fade);
    const from = this.audio.volume;
    const steps = Math.round(FADE_S / FADE_STEP_S);
    let step = 0;
    this.fade = window.setInterval(() => {
      step++;
      this.audio.volume = step >= steps ? target : Music.blend(from, target, step / steps);
      if (step >= steps) {
        window.clearInterval(this.fade);
        if (target === 0) this.audio.pause();
      }
    }, FADE_STEP_S * 1000);
  }

  /** Fades in decibels, not linear volume: a linear drop sounds like a sudden cut at the end. */
  private static blend(from: number, to: number, t: number): number {
    const a = Math.max(from, SILENT);
    const b = Math.max(to, SILENT);
    const v = a * Math.pow(b / a, t);
    return v <= SILENT ? 0 : Math.min(1, v);
  }
}
