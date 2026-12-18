import { ENEMIES } from "../data/enemies";
import { AREAS, LEVELS, dailyLevel, introducesCamo, levelMap, newEnemies, type LevelDef } from "../data/levels";
import type { MapDef } from "../data/maps";
import { UNLOCKS } from "../data/unlocks";
import { renderBackground } from "../render/background";
import { areaStars, areaStarsNeeded, isAreaOpen, isCleared, isEndlessOpen, isLevelOpen, maxStars, starsAvailable, totalStars, type Progress } from "../save/progress";
import { button, el } from "./dom";
import { padlockIcon, svg } from "./svg";

const PREVIEW_SCALE = 0.34;
const STAR_LABELS = ["CLEAR ALL WAVES", "NO LEAKS", (l: LevelDef) => `LONGEST SCRIPT ≤ ${l.maxCodeLines} LINES`] as const;
/** Index of the code-length star, which gets a note about hooks. */
const CODE_STAR = 2;

export interface WorldMapActions {
  play(level: LevelDef): void;
  endless(): void;
  daily(): void;
  tutorial(): void;
  workshop(): void;
  practice(): void;
  menu(): void;
}

export function starRow(stars: readonly boolean[], className: string): HTMLElement {
  const row = el("div", className);
  for (const on of stars) row.append(el("span", on ? "star on" : "star", "★"));
  return row;
}

export function starLabel(i: number, level: LevelDef): string {
  const l = STAR_LABELS[i];
  return typeof l === "string" ? l : l(level);
}

export class WorldMap {
  private readonly root = el("div", "screen world hidden");
  private readonly nodes = el("div", "world-nodes");
  private readonly card = el("div", "plate level-card");
  private readonly total = el("div", "world-total");
  private readonly endlessBtn: HTMLButtonElement;
  private readonly dailyBtn: HTMLButtonElement;
  private readonly workshopBtn: HTMLButtonElement;
  private readonly nextArea = el("button", "area-arrow");
  private readonly prevArea = el("button", "area-arrow left");
  private readonly modes = el("div", "world-modes hidden");
  private readonly areaLabel = el("small");
  private readonly areaName = el("div");
  private readonly trailHost = el("div");
  private readonly previews = new Map<MapDef, string>();
  private progress: Progress | null = null;
  private selected: LevelDef = LEVELS[0];
  private chapter = 1;

  constructor(stage: HTMLElement, private readonly actions: WorldMapActions) {
    this.root.dataset.testid = "world-map";
    const head = el("div", "world-head");
    const title = el("div", "world-title");
    title.append(this.areaLabel, this.areaName);
    this.endlessBtn = button("ENDLESS", "btn-endless", () => this.actions.endless());
    this.dailyBtn = button("DAILY", "btn-daily", () => this.actions.daily());
    this.workshopBtn = button("WORKSHOP", "btn-workshop", () => this.actions.workshop());
    // Side modes sit in one drop-down so the map header stays short.
    this.modes.append(
      this.dailyBtn,
      this.endlessBtn,
      button("PRACTICE", "btn-practice", () => this.actions.practice()),
      button("TUTORIAL", "btn-world-tutorial", () => this.actions.tutorial()),
    );
    this.modes.addEventListener("click", () => this.modes.classList.add("hidden"));
    const modesWrap = el("div", "world-modes-wrap");
    modesWrap.append(button("MODES ▾", "btn-modes", () => this.modes.classList.toggle("hidden")), this.modes);
    this.root.addEventListener("click", (ev) => {
      if (!modesWrap.contains(ev.target as Node)) this.modes.classList.add("hidden");
    });
    const right = el("div", "world-head-right");
    right.append(this.total, this.workshopBtn, modesWrap, button("MENU", "btn-world-menu", () => this.actions.menu()));
    head.append(title, right);
    this.nextArea.dataset.testid = "btn-next-area";
    this.nextArea.addEventListener("click", () => this.showChapter(this.chapter + 1));
    this.prevArea.dataset.testid = "btn-prev-area";
    this.prevArea.addEventListener("click", () => this.showChapter(this.chapter - 1));
    this.prevArea.replaceChildren(el("span", "area-arrow-icon", "◀"), el("span", "area-arrow-label", "AREA 1"));
    this.root.append(this.trailHost, this.nodes, head, this.card, this.nextArea, this.prevArea);
    stage.append(this.root);
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  open(progress: Progress, focus?: LevelDef, endlessBest = 0): void {
    this.progress = progress;
    this.selected = focus && isLevelOpen(progress, focus) ? focus : (LEVELS.find((l) => !isCleared(progress, l.id)) ?? LEVELS[LEVELS.length - 1]);
    this.total.replaceChildren(el("span", "star on", "★"), document.createTextNode(` ${totalStars(progress)} / ${maxStars()}`));
    const spare = starsAvailable(progress);
    this.workshopBtn.textContent = spare > 0 ? `WORKSHOP · ★${spare}` : "WORKSHOP";
    this.workshopBtn.classList.toggle("has-stars", spare > 0);
    this.endlessBtn.disabled = !isEndlessOpen(progress);
    const daily = dailyLevel();
    const best = progress.stars[daily.id];
    this.dailyBtn.disabled = this.endlessBtn.disabled;
    this.dailyBtn.textContent = best ? `DAILY ${best.map((s) => (s ? "★" : "☆")).join("")}` : "DAILY";
    this.dailyBtn.title = this.dailyBtn.disabled ? "Clear the first level to unlock" : `Today: ${daily.map?.name}, ${daily.waves.length} waves. A new map every day.`;
    this.endlessBtn.textContent = endlessBest > 0 ? `ENDLESS · BEST ${endlessBest}` : "ENDLESS";
    this.endlessBtn.title = this.endlessBtn.disabled ? "Clear the first level to unlock" : "Endless waves on the Dust Road";
    this.showChapter(this.selected.chapter);
    this.root.classList.remove("hidden");
  }

  private showChapter(chapter: number): void {
    this.chapter = chapter;
    if (this.selected.chapter !== chapter) this.selected = this.levels().find((l) => this.progress && !isCleared(this.progress, l.id)) ?? this.levels()[0];
    this.areaLabel.textContent = `AREA ${chapter}`;
    this.areaName.textContent = AREAS[chapter - 1].toUpperCase();
    this.trailHost.replaceChildren(this.trail());
    this.renderNodes();
    this.renderCard();
    this.renderAreaArrows();
  }

  private levels(): LevelDef[] {
    return LEVELS.filter((l) => l.chapter === this.chapter);
  }

  close(): void {
    this.modes.classList.add("hidden");
    this.root.classList.add("hidden");
  }

  /** Next area opens once this one's boss is beaten and it has enough stars. */
  private renderAreaArrows(): void {
    const p = this.progress;
    if (!p) return;
    const next = this.chapter + 1;
    const exists = next <= AREAS.length;
    const done = isAreaOpen(p, next);
    const levels = this.levels();
    const boss = levels[levels.length - 1];
    this.nextArea.classList.toggle("hidden", !exists);
    this.nextArea.classList.toggle("locked", !done);
    this.nextArea.disabled = !done;
    this.nextArea.title = done
      ? `Go to area ${next}`
      : `Beat ${boss.name} and earn ${areaStarsNeeded(this.chapter)}★ here (${areaStars(p, this.chapter)}/${areaStarsNeeded(this.chapter)}) to unlock area ${next}`;
    const label = done ? `AREA ${next}` : `AREA ${next} · ${areaStars(p, this.chapter)}/${areaStarsNeeded(this.chapter)}★`;
    this.nextArea.replaceChildren(done ? el("span", "area-arrow-icon", "▶") : padlockIcon(22), el("span", "area-arrow-label", label));
    this.prevArea.classList.toggle("hidden", this.chapter === 1);
    this.prevArea.replaceChildren(el("span", "area-arrow-icon", "◀"), el("span", "area-arrow-label", `AREA ${this.chapter - 1}`));
  }

  private trail(): SVGSVGElement {
    const root = svg("svg", { class: "world-trail", width: 1280, height: 720, viewBox: "0 0 1280 720" });
    const pts = this.levels().map((l) => l.node);
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const mx = (a.x + b.x) / 2;
      d += ` C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
    }
    root.append(svg("path", { d, class: "trail-shadow" }), svg("path", { d, class: "trail" }));
    return root;
  }

  private renderNodes(): void {
    const p = this.progress;
    if (!p) return;
    this.nodes.replaceChildren(
      ...this.levels().map((level, i) => {
        const open = isLevelOpen(p, level);
        const cleared = isCleared(p, level.id);
        const cls = ["world-node", open ? "open" : "locked", cleared ? "cleared" : "", level === this.selected ? "sel" : ""].join(" ");
        const node = button("", `node-${level.id}`, () => {
          this.selected = level;
          this.renderNodes();
          this.renderCard();
        }, cls);
        node.disabled = !open;
        node.style.left = `${level.node.x}px`;
        node.style.top = `${level.node.y}px`;
        const badge = el("div", "node-badge");
        if (open) badge.textContent = String(i + 1);
        else badge.append(padlockIcon(18));
        node.append(badge, el("div", "node-name", level.name.toUpperCase()), starRow(p.stars[level.id] ?? [false, false, false], "node-stars"));
        return node;
      }),
    );
  }

  private renderCard(): void {
    const p = this.progress;
    if (!p) return;
    const level = this.selected;
    const index = this.levels().indexOf(level) + 1;
    const stars = p.stars[level.id] ?? [false, false, false];
    const preview = el("img", "level-preview");
    preview.src = this.preview(level);
    preview.alt = levelMap(level).name;

    const facts = el("div", "level-facts");
    facts.append(el("span", undefined, `${level.waves.length} WAVES`), el("span", "water", `${level.startWater} WATER`));

    const fresh = el("div", "level-new");
    const enemies = newEnemies(level);
    const unlocks = UNLOCKS.filter((u) => level.introduces.includes(u.key));
    const camo = introducesCamo(level);
    if (enemies.length + unlocks.length > 0 || camo) {
      fresh.append(el("div", "card-label", "NEW HERE"));
      for (const e of enemies) fresh.append(el("div", "new-item enemy", ENEMIES[e].name.toUpperCase()));
      if (camo) fresh.append(el("div", "new-item enemy", "CAMO · ANY ENEMY CAN HAVE IT"));
      for (const u of unlocks) {
        const api = [...u.attributes, ...u.functions.map((f) => `${f}()`), ...u.fireKeywords.map((k) => `${k}=`)].join(", ");
        fresh.append(el("div", "new-item api", `${u.name.toUpperCase()} · ${api || u.description}`));
      }
    }

    const goals = el("div", "level-goals");
    goals.append(el("div", "card-label", "STARS"));
    stars.forEach((on, i) => {
      const row = el("div", on ? "goal done" : "goal");
      row.append(el("span", on ? "star on" : "star", "★"), el("span", undefined, starLabel(i, level)));
      goals.append(row);
      if (i === CODE_STAR) goals.append(el("div", "goal-note", "on_ hooks don't count"));
    });

    const play = button(isCleared(p, level.id) ? "PLAY AGAIN" : "PLAY", "btn-play-level", () => this.actions.play(level), "go");
    this.card.dataset.testid = "level-card";
    this.card.replaceChildren(el("div", "level-num", `LEVEL ${index}`), el("div", "level-title", level.name.toUpperCase()), preview, facts, fresh, goals, play);
  }

  private preview(level: LevelDef): string {
    const map = levelMap(level);
    let url = this.previews.get(map);
    if (!url) {
      url = renderBackground(map, PREVIEW_SCALE).toDataURL();
      this.previews.set(map, url);
    }
    return url;
  }
}
