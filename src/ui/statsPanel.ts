import { ENEMIES } from "../data/enemies";
import { LEVELS } from "../data/levels";
import { ENEMY_TYPES } from "../shared/codes";
import { isCleared, maxStars, totalStars, type Progress } from "../save/progress";
import { totalKills, type PlayerStats } from "../save/stats";
import { button, el } from "./dom";

const fmt = (n: number): string => n.toLocaleString("en-US");

/** Lifetime numbers from the menu: records, totals and kills per enemy. */
export class StatsPanel {
  private readonly root = el("div", "overlay stats-overlay hidden");
  private readonly body = el("div", "stats-body");

  constructor(stage: HTMLElement) {
    this.root.dataset.testid = "stats";
    const plate = el("div", "plate stats-plate");
    plate.append(el("div", "result-title", "STATS"), this.body, button("CLOSE", "stats-close", () => this.close(), "go"));
    this.root.append(plate);
    stage.append(this.root);
  }

  open(stats: PlayerStats, progress: Progress): void {
    const cleared = LEVELS.filter((l) => isCleared(progress, l.id)).length;
    const accuracy = stats.shots > 0 ? `${Math.round(((stats.shots - stats.misses) / stats.shots) * 100)}%` : "-";
    const tiles: [string, string][] = [
      ["ENDLESS BEST", stats.endlessBest > 0 ? `WAVE ${stats.endlessBest}` : "-"],
      ["ENEMIES DESTROYED", fmt(totalKills(stats))],
      ["WARLORDS DOWN", fmt(stats.kills.boss ?? 0)],
      ["STARS", `${totalStars(progress)} / ${maxStars()}`],
      ["LEVELS CLEARED", `${cleared} / ${LEVELS.length}`],
      ["WAVES HELD", fmt(stats.wavesCleared)],
      ["SHOTS FIRED", fmt(stats.shots)],
      ["ACCURACY", accuracy],
      ["SCRIPTS DEPLOYED", fmt(stats.deploys)],
      ["ENEMIES LEAKED", fmt(stats.leaks)],
      ["HULLS BREACHED", fmt(stats.defeats)],
    ];
    const grid = el("div", "stats-grid");
    for (const [label, value] of tiles) {
      const tile = el("div", "stats-tile");
      tile.append(el("div", "stats-value", value), el("div", "stats-label", label));
      grid.append(tile);
    }
    const kills = ENEMY_TYPES.map((type) => ({ type, n: stats.kills[type] ?? 0 })).sort((a, b) => b.n - a.n);
    const top = Math.max(1, kills[0].n);
    const list = el("div", "stats-kills");
    for (const { type, n } of kills) {
      const row = el("div", "stats-kill");
      const bar = el("div", "stats-bar");
      const fill = el("i");
      fill.style.width = `${(n / top) * 100}%`;
      bar.append(fill);
      row.append(el("span", "stats-kill-name", ENEMIES[type].name.toUpperCase()), bar, el("span", "stats-kill-n", fmt(n)));
      list.append(row);
    }
    this.body.replaceChildren(grid, el("div", "card-label", "KILLS BY ENEMY"), list);
    this.root.classList.remove("hidden");
  }

  close(): void {
    this.root.classList.add("hidden");
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }
}
