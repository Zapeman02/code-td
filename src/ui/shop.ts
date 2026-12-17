import { AMMO } from "../data/ammo";
import { TURRETS } from "../data/towers";
import { TURRET_TYPES, type TurretType } from "../shared/codes";
import { drawTurretIcon } from "../render/sprites";
import { computeStats } from "../sim/turret";
import { el, setText, toggleClass } from "./dom";

const ICON_W = 40;
const ICON_H = 30;
const ICON_RES = 2;
const HOTKEYS: Record<TurretType, string> = { gunner: "Q", cannon: "W", sniper: "E", cryo: "R" };

export class Shop {
  private readonly cards = new Map<TurretType, HTMLElement>();
  private readonly tooltip = el("div", "tooltip hidden");
  private readonly tooltipTitle = el("div", "tooltip-title");
  private readonly tooltipBody = el("div", "tooltip-body");

  constructor(parent: HTMLElement, private readonly onPick: (type: TurretType) => void) {
    parent.append(el("div", "label", "TURRETS"));
    const grid = el("div", "grid");
    for (const type of TURRET_TYPES) {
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
      card.append(icon, el("div", "card-name", def.name.toUpperCase()), el("div", "price", String(def.cost)));
      card.addEventListener("click", () => this.onPick(type));
      card.addEventListener("mouseenter", () => this.showTooltip(type, card));
      card.addEventListener("mouseleave", () => this.tooltip.classList.add("hidden"));
      this.cards.set(type, card);
      grid.append(card);
    }
    this.tooltip.append(this.tooltipTitle, this.tooltipBody);
    parent.append(grid, this.tooltip);
  }

  update(water: number, active: TurretType | null): void {
    for (const [type, card] of this.cards) {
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
      el("div", undefined, `DAMAGE ${stats.damage}  COOLDOWN ${def.cooldown}s  RANGE ${def.baseRange}`),
      el("div", "tooltip-ammo", "AMMO"),
      ...def.ammo.map((a) => el("div", undefined, `${AMMO[a].name} · ${AMMO[a].cost === 0 ? "free" : `${AMMO[a].cost} water`}`)),
    );
    this.tooltip.style.top = `${card.offsetTop}px`;
    this.tooltip.classList.remove("hidden");
  }
}
