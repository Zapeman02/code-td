import { AMMO } from "../data/ammo";
import { TURRETS } from "../data/towers";
import type { TurretType } from "../shared/codes";
import { RELEASED_TURRETS, turretChapter } from "../data/levels";
import { padlockIcon } from "./svg";
import { drawTurretIcon } from "../render/sprites";
import { computeStats } from "../sim/turret";
import { button, el, setText, toggleClass } from "./dom";

const ICON_W = 40;
const ICON_H = 30;
const ICON_RES = 2;
/** Names longer than this get a smaller font so they stay on one line. */
const LONG_NAME = 11;
/** Turrets per shop page; the arrows flip to the next chapter's turrets. */
const PAGE_SIZE = 4;
/** One page per wheel gesture, so a trackpad swipe doesn't flip through every page. */
const WHEEL_GAP_MS = 350;
const HOTKEYS: Record<TurretType, string> = { gunner: "Q", cannon: "W", sniper: "E", cryo: "R", missile: "T", purifier: "Y", barricade: "U", radar: "I", spotter: "O" };

export class Shop {
  private readonly cards = new Map<TurretType, HTMLElement>();
  private readonly tooltip = el("div", "tooltip hidden");
  private readonly tooltipTitle = el("div", "tooltip-title");
  private readonly tooltipBody = el("div", "tooltip-body");

  private page = 0;
  private readonly pageText = el("span", "shop-page");
  private readonly prev: HTMLButtonElement;
  private readonly next: HTMLButtonElement;

  constructor(parent: HTMLElement, private readonly onPick: (type: TurretType) => void) {
    const head = el("div", "label shop-head");
    this.prev = button("◀", "shop-prev", () => this.turn(-1), "shop-arrow");
    this.next = button("▶", "shop-next", () => this.turn(1), "shop-arrow");
    const nav = el("span", "shop-nav");
    nav.append(this.prev, this.pageText, this.next);
    head.append(el("span", undefined, "TURRETS"), nav);
    parent.append(head);
    const grid = el("div", "grid");
    let lastWheel = 0;
    grid.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      if (Math.abs(ev.deltaY) < 4 || ev.timeStamp - lastWheel < WHEEL_GAP_MS) return;
      lastWheel = ev.timeStamp;
      const target = this.page + Math.sign(ev.deltaY);
      if (target >= 0 && target < this.pages) this.turn(target - this.page);
    }, { passive: false });
    for (const type of RELEASED_TURRETS) {
      const def = TURRETS[type];
      const card = el("div", "card");
      card.dataset.testid = `card-${type}`;
      const icon = el("canvas");
      icon.width = ICON_W * ICON_RES;
      icon.height = ICON_H * ICON_RES;
      icon.style.width = `${ICON_W}px`;
      icon.style.height = `${ICON_H}px`;
      const ctx = icon.getContext("2d");
      if (ctx) {
        ctx.scale(ICON_RES, ICON_RES);
        drawTurretIcon(ctx, type, 14, ICON_H / 2);
      }
      const lock = el("div", "card-lock");
      lock.dataset.testid = `card-lock-${type}`;
      lock.append(padlockIcon(30), el("div", "card-lock-ch", `CHAPTER ${turretChapter(type)}`));
      card.append(icon, el("div", def.name.length > LONG_NAME ? "card-name long" : "card-name", def.name.toUpperCase()), el("div", "price", String(def.cost)), lock);
      card.addEventListener("click", () => this.onPick(type));
      card.addEventListener("mouseenter", () => this.showTooltip(type, card));
      card.addEventListener("mouseleave", () => this.tooltip.classList.add("hidden"));
      this.cards.set(type, card);
      grid.append(card);
    }
    this.tooltip.append(this.tooltipTitle, this.tooltipBody);
    parent.append(grid, this.tooltip);
    this.showPage();
  }

  private get pages(): number {
    return Math.ceil(RELEASED_TURRETS.length / PAGE_SIZE);
  }

  private turn(delta: number): void {
    this.page = (this.page + delta + this.pages) % this.pages;
    this.showPage();
  }

  private showPage(): void {
    RELEASED_TURRETS.forEach((type, i) => this.cards.get(type)?.classList.toggle("hidden", Math.floor(i / PAGE_SIZE) !== this.page));
    setText(this.pageText, `${this.page + 1}/${this.pages}`);
  }

  private unlocks: ReadonlySet<string> = new Set();

  setUnlocks(unlocks: ReadonlySet<string>): void {
    this.unlocks = unlocks;
  }

  isLocked(type: TurretType): boolean {
    const key = TURRETS[type].unlock;
    return key !== undefined && !this.unlocks.has(key);
  }

  update(water: number, active: TurretType | null): void {
    const activePage = active ? Math.floor(RELEASED_TURRETS.indexOf(active) / PAGE_SIZE) : this.page;
    if (activePage !== this.page) {
      this.page = activePage;
      this.showPage();
    }
    for (const [type, card] of this.cards) {
      toggleClass(card, "locked", this.isLocked(type));
      toggleClass(card, "disabled", water < TURRETS[type].cost);
      toggleClass(card, "sel", type === active);
    }
  }

  private showTooltip(type: TurretType, card: HTMLElement): void {
    const def = TURRETS[type];
    const stats = computeStats(def, [0, 0]);
    setText(this.tooltipTitle, `${def.name.toUpperCase()} [${HOTKEYS[type]}]`);
    this.tooltipBody.replaceChildren(
      el("div", "tooltip-desc", def.description),
      ...(this.isLocked(type) ? [el("div", "tooltip-lock", `UNLOCKS IN CHAPTER ${turretChapter(type)}`)] : []),
      el("div", undefined, `DAMAGE ${stats.damage}  COOLDOWN ${def.cooldown}s  RANGE ${def.baseRange}`),
      el("div", "tooltip-ammo", "AMMO"),
      ...def.ammo.map((a) => el("div", undefined, `${AMMO[a].name} · ${AMMO[a].cost === 0 ? "free" : `${AMMO[a].cost} water`}`)),
    );
    this.tooltip.style.top = `${card.offsetTop}px`;
    this.tooltip.classList.remove("hidden");
  }
}
