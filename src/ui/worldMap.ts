import { ENEMIES } from "../data/enemies";
import { LEVELS, newEnemies, type LevelDef } from "../data/levels";
import { MAPS } from "../data/maps";
import { UNLOCKS } from "../data/unlocks";
import { renderBackground } from "../render/background";
import { isCleared, isEndlessOpen, isLevelOpen, starsAvailable, totalStars, type Progress } from "../save/progress";
import { button, el } from "./dom";
import { padlockIcon, svg } from "./svg";

const PREVIEW_SCALE = 0.34;
const STAR_LABELS = ["CLEAR ALL WAVES", "NO LEAKS", (l: LevelDef) => `LONGEST SCRIPT ≤ ${l.maxCodeLines} LINES (on_ HOOKS DON'T COUNT)`] as const;

export interface WorldMapActions {
  play(level: LevelDef): void;
  endless(): void;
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
  private readonly workshopBtn: HTMLButtonElement;
  private readonly nextArea = el("button", "area-arrow");
  private readonly previews = new Map<number, string>();
  private progress: Progress | null = null;
  private selected: LevelDef = LEVELS[0];

  constructor(stage: HTMLElement, private readonly actions: WorldMapActions) {
    this.root.dataset.testid = "world-map";
    const head = el("div", "world-head");
    const title = el("div", "world-title");
    title.append(el("small", undefined, "AREA 1"), el("div", undefined, LEVELS[0].area.toUpperCase()));
    this.endlessBtn = button("ENDLESS", "btn-endless", () => this.actions.endless());
    this.workshopBtn = button("WORKSHOP", "btn-workshop", () => this.actions.workshop());
    const right = el("div", "world-head-right");
    right.append(
      this.total,
      this.workshopBtn,
      button("PRACTICE", "btn-practice", () => this.actions.practice()),
      button("TUTORIAL", "btn-world-tutorial", () => this.actions.tutorial()),
      this.endlessBtn,
      button("MENU", "btn-world-menu", () => this.actions.menu()),
    );
    head.append(title, right);
    this.nextArea.dataset.testid = "btn-next-area";
    this.nextArea.disabled = true;
    this.root.append(this.trail(), this.nodes, head, this.card, this.nextArea);
    stage.append(this.root);
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  open(progress: Progress, focus?: LevelDef): void {
    this.progress = progress;
    this.selected = focus && isLevelOpen(progress, focus) ? focus : (LEVELS.find((l) => !isCleared(progress, l.id)) ?? LEVELS[LEVELS.length - 1]);
    this.total.replaceChildren(el("span", "star on", "★"), document.createTextNode(` ${totalStars(progress)} / ${LEVELS.length * 3}`));
    const spare = starsAvailable(progress);
    this.workshopBtn.textContent = spare > 0 ? `WORKSHOP · ★${spare}` : "WORKSHOP";
    this.workshopBtn.classList.toggle("has-stars", spare > 0);
    this.endlessBtn.disabled = !isEndlessOpen(progress);
    this.endlessBtn.title = this.endlessBtn.disabled ? "Clear the first level to unlock" : "Endless waves on the Dust Road";
    this.renderNodes();
    this.renderCard();
    this.renderNextArea(progress);
    this.root.classList.remove("hidden");
  }

  close(): void {
    this.root.classList.add("hidden");
  }

  /** Chapter 2 arrow: locked until every level in this area is cleared. */
  private renderNextArea(progress: Progress): void {
    const done = LEVELS.every((l) => isCleared(progress, l.id));
    this.nextArea.classList.toggle("locked", !done);
    this.nextArea.title = done ? "Area 2 · coming soon" : "Clear every level to unlock area 2";
    this.nextArea.replaceChildren(
      done ? el("span", "area-arrow-icon", "▶") : padlockIcon(22),
      el("span", "area-arrow-label", done ? "AREA 2 · SOON" : "AREA 2"),
    );
  }

  private trail(): SVGSVGElement {
    const root = svg("svg", { class: "world-trail", width: 1280, height: 720, viewBox: "0 0 1280 720" });
    const pts = LEVELS.map((l) => l.node);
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
      ...LEVELS.map((level, i) => {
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
    const index = LEVELS.indexOf(level) + 1;
    const stars = p.stars[level.id] ?? [false, false, false];
    const preview = el("img", "level-preview");
    preview.src = this.preview(level.mapIndex);
    preview.alt = MAPS[level.mapIndex].name;

    const facts = el("div", "level-facts");
    facts.append(el("span", undefined, `${level.waves.length} WAVES`), el("span", "water", `${level.startWater} WATER`));

    const fresh = el("div", "level-new");
    const enemies = newEnemies(level);
    const unlocks = UNLOCKS.filter((u) => level.introduces.includes(u.key));
    if (enemies.length + unlocks.length > 0) {
      fresh.append(el("div", "card-label", "NEW HERE"));
      for (const e of enemies) fresh.append(el("div", "new-item enemy", ENEMIES[e].name.toUpperCase()));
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
    });

    const play = button(isCleared(p, level.id) ? "PLAY AGAIN" : "PLAY", "btn-play-level", () => this.actions.play(level), "go");
    this.card.dataset.testid = "level-card";
    this.card.replaceChildren(el("div", "level-num", `LEVEL ${index}`), el("div", "level-title", level.name.toUpperCase()), preview, facts, fresh, goals, play);
  }

  private preview(mapIndex: number): string {
    let url = this.previews.get(mapIndex);
    if (!url) {
      url = renderBackground(MAPS[mapIndex], PREVIEW_SCALE).toDataURL();
      this.previews.set(mapIndex, url);
    }
    return url;
  }
}
