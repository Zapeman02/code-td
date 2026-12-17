import { ENEMIES } from "../data/enemies";
import type { WaveStats } from "../sim/world";
import { button, el } from "./dom";

const MAX_LEAK_ROWS = 4;

/** Post-wave card: how the code spent the wave and what got through. */
export class WaveReport {
  private readonly root = el("div", "plate wave-report hidden");

  constructor(parent: HTMLElement) {
    this.root.dataset.testid = "wave-report";
    parent.append(this.root);
  }

  show(wave: number, s: WaveStats): void {
    const missPct = s.shots > 0 ? Math.round((s.misses / s.shots) * 100) : 0;
    const stat = (label: string, value: string): HTMLElement => {
      const row = el("div", "wr-stat");
      row.append(el("span", undefined, label), el("b", undefined, value));
      return row;
    };
    const leaks = el("div", "wr-leaks");
    if (s.leaks.length === 0) leaks.append(el("div", "wr-ok", "NO LEAKS"));
    else {
      leaks.append(el("div", "card-label", `LEAKED · ${s.leaks.length}`));
      for (const l of s.leaks.slice(0, MAX_LEAK_ROWS)) {
        const row = el("div", "wr-leak");
        row.append(el("b", undefined, ENEMIES[l.type].name.toUpperCase()), el("span", undefined, l.reason));
        leaks.append(row);
      }
      if (s.leaks.length > MAX_LEAK_ROWS) leaks.append(el("div", "wr-more", `… ${s.leaks.length - MAX_LEAK_ROWS} more`));
    }
    const head = el("div", "wr-head");
    head.append(el("div", "wr-title", `WAVE ${wave} REPORT`), button("×", "btn-wave-report-close", () => this.hide(), "btn small"));
    this.root.replaceChildren(
      head,
      stat("SHOTS", String(s.shots)),
      stat("MISSED", `${s.misses} (${missPct}%)`),
      stat("OVERKILL DAMAGE", String(Math.round(s.overkill))),
      stat("TIME SCANNING", `${s.scanSeconds.toFixed(1)}s`),
      leaks,
    );
    this.root.classList.remove("hidden");
  }

  hide(): void {
    this.root.classList.add("hidden");
  }
}
