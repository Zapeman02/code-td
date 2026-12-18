import { TURRETS, type UpgradeTier } from "../data/towers";
import { isTurretOpen, starsAvailable, tierLock, type Progress } from "../save/progress";
import type { TurretType } from "../shared/codes";
import { RELEASED_TURRETS, turretChapter } from "../data/levels";
import { drawTurretIcon } from "../render/sprites";
import { button, el } from "./dom";
import { padlockIcon } from "./svg";

export interface WorkshopActions {
  unlock(type: TurretType, path: 0 | 1): void;
  back(): void;
}

/** Spend stars on upgrade tiers: one tree per turret, two paths of three tiers. */
/** Turrets per page; the arrows flip to the next chapter's turrets. */
const PAGE_SIZE = 4;

const PIC_W = 76;
const PIC_H = 56;
const PIC_ZOOM = 2.4;

function turretPicture(type: TurretType): HTMLCanvasElement {
  const canvas = el("canvas", "ws-pic");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(PIC_W * dpr);
  canvas.height = Math.round(PIC_H * dpr);
  canvas.style.width = `${PIC_W}px`;
  canvas.style.height = `${PIC_H}px`;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(dpr * PIC_ZOOM, dpr * PIC_ZOOM);
    drawTurretIcon(ctx, type, PIC_W / PIC_ZOOM / 2 - 4, PIC_H / PIC_ZOOM / 2);
  }
  return canvas;
}

export class Workshop {
  private readonly root = el("div", "screen workshop hidden");
  private readonly stars = el("div", "world-total");
  private readonly grid = el("div", "ws-grid");
  private readonly pageText = el("div", "ws-page");
  private page = 0;
  private progress: Progress | null = null;

  constructor(stage: HTMLElement, private readonly actions: WorkshopActions) {
    this.root.dataset.testid = "workshop";
    const head = el("div", "world-head");
    const title = el("div", "world-title");
    title.append(el("small", undefined, "SPEND STARS ON UPGRADES"), el("div", undefined, "WORKSHOP"));
    const right = el("div", "world-head-right");
    right.append(this.stars, button("WORLD MAP", "btn-workshop-back", () => this.actions.back()));
    head.append(title, right);
    const hint = el("div", "ws-hint", "Unlocked tiers can be bought with water on any turret in a level. A turret can take tier 1 on both paths, then specializes in one.");
    const prev = button("◀", "ws-prev", () => this.turn(-1), "ws-arrow left");
    const next = button("▶", "ws-next", () => this.turn(1), "ws-arrow right");
    this.root.append(head, prev, this.grid, next, this.pageText, hint);
    stage.append(this.root);
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  open(progress: Progress): void {
    this.render(progress);
    this.root.classList.remove("hidden");
  }

  close(): void {
    this.root.classList.add("hidden");
  }

  render(p: Progress): void {
    this.stars.replaceChildren(el("span", "star on", "★"), document.createTextNode(` ${starsAvailable(p)} AVAILABLE`));
    this.stars.dataset.testid = "workshop-stars";
    this.progress = p;
    const pages = Math.ceil(RELEASED_TURRETS.length / PAGE_SIZE);
    const shown = RELEASED_TURRETS.slice(this.page * PAGE_SIZE, (this.page + 1) * PAGE_SIZE);
    this.grid.replaceChildren(...shown.map((type) => this.tree(p, type)));
    this.pageText.textContent = `${this.page + 1} / ${pages}`;
  }

  private turn(delta: number): void {
    const pages = Math.ceil(RELEASED_TURRETS.length / PAGE_SIZE);
    this.page = (this.page + delta + pages) % pages;
    if (this.progress) this.render(this.progress);
  }

  private tree(p: Progress, type: TurretType): HTMLElement {
    const def = TURRETS[type];
    const box = el("div", "plate ws-tree");
    const head = el("div", "ws-turret");
    head.append(turretPicture(type), el("span", "", def.name.toUpperCase()));
    box.append(head);
    const paths = el("div", "ws-paths");
    for (const path of [0, 1] as const) {
      const col = el("div", "ws-path");
      col.append(el("div", "path-name", def.paths[path].name.toUpperCase()));
      def.paths[path].tiers.forEach((tier, i) => col.append(this.node(p, type, path, i, tier)));
      paths.append(col);
    }
    box.append(paths);
    if (!isTurretOpen(p, type)) {
      box.classList.add("closed");
      const lock = el("div", "ws-lock");
      lock.dataset.testid = `ws-lock-${type}`;
      lock.append(padlockIcon(56), el("div", "ws-lock-ch", `CHAPTER ${turretChapter(type)}`));
      box.append(lock);
    }
    return box;
  }

  private node(p: Progress, type: TurretType, path: 0 | 1, index: number, tier: UpgradeTier): HTMLElement {
    const lock = tierLock(p, type, path, index);
    const state = lock === "Unlocked" ? "owned" : lock === null ? "ready" : "locked";
    const node = button("", `ws-${type}-${path}-${index}`, () => this.actions.unlock(type, path), `ws-node ${state}`);
    node.disabled = state !== "ready";
    const head = el("div", "ws-node-head");
    head.append(el("span", "tier-name", `${index + 1} · ${tier.name.toUpperCase()}`));
    const cost = el("span", "ws-cost");
    if (state === "owned") cost.textContent = "✓";
    else cost.append(el("span", "star on", "★"), document.createTextNode(String(tier.stars)));
    head.append(cost);
    node.append(head, el("span", "tier-desc", tier.description));
    if (state === "locked" && lock) {
      const reason = el("span", "ws-reason");
      reason.append(padlockIcon(11), document.createTextNode(` ${lock.toUpperCase()}`));
      node.append(reason);
    }
    const hook = tier.ability ? `\n\nCode it with:\ndef on_${tier.ability.id}(turret, enemies):\n    ${tier.ability.defaultCode.replace(/\n/g, "\n    ")}` : "";
    node.title = (state === "ready" ? `Unlock for ${tier.stars} star` : tier.name) + hook;
    return node;
  }
}
