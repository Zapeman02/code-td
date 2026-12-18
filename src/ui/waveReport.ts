import { ENEMIES } from "../data/enemies";
import { CAMO_LEAK, type WaveStats } from "../sim/world";
import { button, el } from "./dom";

const MAX_LEAK_ROWS = 4;
const SHOW_SECONDS = 5;

/** Post-wave card: how the code spent the wave and what got through. */
export class WaveReport {
  private readonly root = el("div", "plate wave-report hidden");
  private readonly timer = el("div", "wr-timer");
  private tick = 0;

  constructor(parent: HTMLElement) {
    this.root.dataset.testid = "wave-report";
    // Clicking the report keeps it open.
    this.root.addEventListener("click", () => this.pin());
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
      if (s.leaks.some((l) => l.reason === CAMO_LEAK)) {
        const hint = el("div", "wr-hint", "Camo: a Gunner with Long barrels, a Sniper with Thermal scope or a Radar can see it.");
        hint.dataset.testid = "wr-camo-hint";
        leaks.append(hint);
      }
    }
    const head = el("div", "wr-head");
    const title = el("div", "wr-title-row");
    title.append(this.timer, el("div", "wr-title", `WAVE ${wave} REPORT`));
    head.append(title, button("×", "btn-wave-report-close", () => this.hide(), "btn small"));
    this.root.replaceChildren(
      head,
      stat("SHOTS", String(s.shots)),
      stat("MISSED", `${s.misses} (${missPct}%)`),
      stat("OVERKILL DAMAGE", String(Math.round(s.overkill))),
      stat("TIME SCANNING", `${s.scanSeconds.toFixed(1)}s`),
      leaks,
    );
    this.root.classList.remove("hidden");
    this.countdown();
  }

  hide(): void {
    window.clearInterval(this.tick);
    this.root.classList.add("hidden");
  }

  private pin(): void {
    window.clearInterval(this.tick);
    this.timer.classList.add("hidden");
  }

  private countdown(): void {
    this.timer.classList.remove("hidden");
    window.clearInterval(this.tick);
    let left = SHOW_SECONDS;
    this.timer.textContent = String(left);
    this.timer.style.setProperty("--wr-time", `${SHOW_SECONDS}s`);
    // Restart the ring animation for this report.
    this.timer.classList.remove("run");
    void this.timer.offsetWidth;
    this.timer.classList.add("run");
    this.tick = window.setInterval(() => {
      left--;
      if (left <= 0) this.hide();
      else this.timer.textContent = String(left);
    }, 1000);
  }
}
