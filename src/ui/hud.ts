import { START_HULL, WIN_WAVE } from "../data/economy";
import type { Snapshot } from "../worker/protocol";
import { el, setText } from "./dom";

export class Hud {
  private readonly hull = el("div", "stat-value");
  private readonly water = el("div", "stat-value water");
  private readonly bar = el("i");
  private readonly wave = el("div", "round");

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
    parent.append(plate, this.wave);
  }

  update(snap: Snapshot): void {
    setText(this.hull, String(snap.hull));
    setText(this.water, String(Math.floor(snap.water)));
    const width = `${Math.max(0, Math.min(100, (snap.hull / START_HULL) * 100))}%`;
    if (this.bar.style.width !== width) this.bar.style.width = width;
    let text: string;
    if (snap.wave > WIN_WAVE) text = `WAVE ${snap.wave} · FREEPLAY`;
    else {
      text = `WAVE ${String(snap.wave).padStart(2, "0")} / ${WIN_WAVE}`;
      if (snap.phase === "build") text += " · BUILD";
      else if (snap.phase === "wave") text += " · INCOMING";
    }
    if (snap.errorPause) text += " · PAUSED";
    setText(this.wave, text);
  }
}
