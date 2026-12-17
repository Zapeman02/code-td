import { START_HULL } from "../data/economy";
import { levelById } from "../data/levels";
import type { Snapshot } from "../worker/protocol";
import { el, setText } from "./dom";

export class Hud {
  private readonly hull = el("div", "stat-value");
  private readonly water = el("div", "stat-value water");
  private readonly bar = el("i");
  private readonly wave = el("div", "round");
  private readonly level = el("div", "level-name");
  private readonly best = el("div", "round best");
  private bestWave = 0;

  constructor(parent: HTMLElement) {
    const plate = el("div", "plate");
    const stats = el("div", "stats");
    const hullBox = el("div", "hull");
    hullBox.append(el("small", undefined, "BASE HP"), this.hull);
    const waterBox = el("div", "water-box");
    waterBox.append(el("small", undefined, "WATER"), this.water);
    stats.append(hullBox, waterBox);
    const track = el("div", "hullbar");
    track.append(this.bar);
    plate.append(stats, track);
    this.hull.dataset.testid = "hud-hull";
    this.water.dataset.testid = "hud-water";
    this.wave.dataset.testid = "hud-wave";
    this.level.dataset.testid = "hud-level";
    this.best.dataset.testid = "hud-best";
    parent.append(this.level, plate, this.wave, this.best);
  }

  /** Endless record shown under the wave counter. */
  setBest(wave: number): void {
    this.bestWave = wave;
  }

  update(snap: Snapshot): void {
    setText(this.hull, String(snap.hull));
    setText(this.water, String(Math.floor(snap.water)));
    const width = `${Math.max(0, Math.min(100, (snap.hull / START_HULL) * 100))}%`;
    if (this.bar.style.width !== width) this.bar.style.width = width;
    setText(this.level, (levelById(snap.levelId)?.name ?? "").toUpperCase());
    let text: string;
    if (snap.practice) text = `RUN ${snap.wave}${snap.phase === "wave" ? " · INCOMING" : " · BUILD"}`;
    else if (snap.endless && snap.wave > snap.totalWaves) text = `WAVE ${snap.wave} · ENDLESS`;
    else {
      text = `WAVE ${String(snap.wave).padStart(2, "0")} / ${snap.endless ? "∞" : String(snap.totalWaves).padStart(2, "0")}`;
      if (snap.phase === "build") text += " · BUILD";
      else if (snap.phase === "wave") text += " · INCOMING";
    }
    if (snap.errorPause) text += " · PAUSED";
    setText(this.wave, text);
    const showBest = snap.endless && !snap.practice && this.bestWave > 0;
    this.best.classList.toggle("hidden", !showBest);
    if (showBest) setText(this.best, `BEST ${this.bestWave}`);
  }
}
