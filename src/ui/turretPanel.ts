import { COOLING_LEVELS, CPU_LEVELS, MAX_TIER, TURRETS, tierBlock, tierLabel, type TurretDef } from "../data/towers";
import { computeStats } from "../sim/turret";
import { moveCost } from "../sim/world";
import type { Snapshot, TurretState, TurretView } from "../worker/protocol";
import { button, el, setDisabled, setText, toggleClass, turretName } from "./dom";
import { padlockIcon } from "./svg";

const STATE_TEXT: Record<TurretState, string> = {
  idle: "IDLE",
  scan: "SCANNING",
  fire: "FIRING",
  wait: "WAITING",
  stall: "STALLED",
  overheat: "OVERHEATED",
};
const HOT_THRESHOLD = 80;
/** The panel opens on the map half the turret is not on. */
const MAP_MID_X = 500;

export interface PanelActions {
  close(): void;
  upgrade(id: number, path: 0 | 1): void;
  upgradeCpu(id: number): void;
  upgradeCooling(id: number): void;
  move(id: number): void;
  aim(id: number): void;
  edit(id: number): void;
  sell(id: number): void;
}

const fmt = (n: number): string => String(Number(n.toFixed(1)));

class PathColumn {
  readonly root = el("div", "path-col");
  private readonly name = el("div", "path-name");
  private readonly pips = [el("i"), el("i"), el("i")];
  private readonly buy: HTMLButtonElement;
  private readonly tierName = el("span", "tier-name");
  private readonly tierDesc = el("span", "tier-desc");
  private readonly tierFoot = el("span", "tier-foot");
  private readonly footText = el("span");

  constructor(path: 0 | 1, onBuy: () => void) {
    const pipRow = el("div", "path-pips");
    pipRow.append(...this.pips);
    const head = el("div", "path-head");
    head.append(this.name, pipRow);
    this.buy = button("", `btn-upgrade-${path}`, onBuy, "tier-btn");
    this.tierFoot.append(padlockIcon(12), this.footText);
    this.buy.append(this.tierName, this.tierDesc, this.tierFoot);
    this.root.append(head, this.buy);
  }

  update(def: TurretDef, path: 0 | 1, view: TurretView, snap: Snapshot): void {
    const p = def.paths[path];
    const owned = view.tiers[path];
    setText(this.name, p.name.toUpperCase());
    this.pips.forEach((pip, i) => toggleClass(pip, "on", i < owned));
    if (owned >= MAX_TIER) {
      this.show("MAXED", "All tiers owned.", "", "maxed");
      return;
    }
    const next = p.tiers[owned];
    const block = tierBlock(view.tiers, path, snap.tierUnlocks[view.type]);
    if (block && block !== "Maxed") {
      this.show(tierLabel(path, owned, next.name), next.description, block.toUpperCase(), "locked");
      return;
    }
    const state = snap.water >= next.cost ? "afford" : "poor";
    this.show(tierLabel(path, owned, next.name), next.description, `${next.cost} WATER`, state);
  }

  private show(name: string, desc: string, foot: string, state: "afford" | "poor" | "locked" | "maxed"): void {
    setText(this.tierName, name);
    setText(this.tierDesc, desc);
    setText(this.footText, foot);
    for (const s of ["afford", "poor", "locked", "maxed"] as const) toggleClass(this.buy, s, s === state);
    setDisabled(this.buy, state !== "afford");
  }
}

export class TurretPanel {
  private readonly root = el("div", "panel plate hidden");
  private readonly title = el("div", "panel-title");
  private readonly dmg = el("b");
  private readonly range = el("b");
  private readonly rate = el("b");
  private readonly dps = el("b");
  private readonly heat = el("div", "heatbar");
  private readonly heatMask = el("i");
  private readonly state = el("span", "panel-state");
  private readonly decision = el("div", "panel-decision");
  private readonly columns: [PathColumn, PathColumn];
  private readonly cpuBtn: HTMLButtonElement;
  private readonly coolBtn: HTMLButtonElement;
  private readonly sellBtn: HTMLButtonElement;
  private readonly moveBtn: HTMLButtonElement;
  private currentId = -1;

  constructor(parent: HTMLElement, private readonly actions: PanelActions) {
    this.root.dataset.testid = "turret-panel";
    const head = el("div", "panel-head");
    head.append(this.title, button("X", "panel-close", () => this.actions.close(), "btn small"));
    const stats = el("div", "panel-stats");
    for (const [label, value] of [["DMG", this.dmg], ["RANGE", this.range], ["RATE", this.rate], ["DPS", this.dps]] as const) {
      const cell = el("div");
      cell.append(el("small", undefined, label), value);
      stats.append(cell);
    }
    this.dps.dataset.testid = "panel-dps";
    this.dps.title = "Damage per second this wave";
    this.heat.dataset.testid = "panel-heat";
    this.heat.append(this.heatMask);
    const heatRow = el("div", "panel-heat-row");
    heatRow.append(el("small", undefined, "HEAT"), this.heat, this.state);
    this.columns = [
      new PathColumn(0, () => this.actions.upgrade(this.currentId, 0)),
      new PathColumn(1, () => this.actions.upgrade(this.currentId, 1)),
    ];
    const paths = el("div", "panel-paths");
    paths.append(this.columns[0].root, this.columns[1].root);
    this.cpuBtn = button("", "btn-cpu", () => this.actions.upgradeCpu(this.currentId));
    this.coolBtn = button("", "btn-cooling", () => this.actions.upgradeCooling(this.currentId));
    const edit = button("EDIT CODE", "btn-edit", () => this.actions.edit(this.currentId), "btn edit wide");
    const aim = button("AIM · FREE", "btn-aim", () => this.actions.aim(this.currentId));
    aim.title = "Click the map to set the home direction. scan() without angle= uses it (turret.home).";
    this.sellBtn = button("", "btn-sell", () => this.actions.sell(this.currentId), "btn sell");
    this.moveBtn = button("", "btn-move", () => this.actions.move(this.currentId));
    const buttons = el("div", "panel-buttons");
    buttons.append(this.cpuBtn, this.coolBtn, this.moveBtn, this.sellBtn, aim, edit);
    this.root.append(head, stats, heatRow, this.decision, paths, buttons);
    parent.append(this.root);
  }

  update(turret: TurretView | null, snap: Snapshot): void {
    toggleClass(this.root, "hidden", turret === null);
    if (!turret) {
      this.currentId = -1;
      return;
    }
    this.currentId = turret.id;
    const def: TurretDef = TURRETS[turret.type];
    const stats = computeStats(def, turret.tiers);
    toggleClass(this.root, "right", turret.x < MAP_MID_X);
    setText(this.title, turretName(turret.type, turret.id));
    setText(this.dmg, fmt(stats.damage));
    setText(this.range, String(Math.round(turret.range)));
    setText(this.rate, fmt(1 / stats.cooldown));
    setText(this.dps, fmt(turret.dps));
    const heat = Math.max(0, Math.min(100, turret.heat));
    const mask = `${100 - heat}%`;
    if (this.heatMask.style.width !== mask) this.heatMask.style.width = mask;
    const rounded = String(Math.round(heat));
    if (this.heat.dataset.value !== rounded) this.heat.dataset.value = rounded;
    toggleClass(this.heat, "hot", heat > HOT_THRESHOLD);
    setText(this.state, STATE_TEXT[turret.state]);
    const ability = stats.ability ? ` · ${stats.ability.id.toUpperCase()} ${turret.abilityReady ? "READY" : "LOADING"}` : "";
    setText(this.decision, `> ${turret.lastDecision || "idle"} · ${turret.lastOps}/${turret.cpuBudget} ops${ability}`);

    this.columns[0].update(def, 0, turret, snap);
    this.columns[1].update(def, 1, turret, snap);

    if (turret.cpuLevel >= CPU_LEVELS.length - 1) {
      setText(this.cpuBtn, "MAX CPU");
      setDisabled(this.cpuBtn, true);
    } else {
      const next = CPU_LEVELS[turret.cpuLevel + 1];
      setText(this.cpuBtn, `CPU ${next.budget} · ${next.cost}`);
      setDisabled(this.cpuBtn, snap.water < next.cost);
    }
    if (turret.coolLevel >= COOLING_LEVELS.length - 1) {
      setText(this.coolBtn, "MAX COOLING");
      setDisabled(this.coolBtn, true);
    } else {
      const next = COOLING_LEVELS[turret.coolLevel + 1];
      setText(this.coolBtn, `COOLING ${next.rate}/S · ${next.cost}`);
      setDisabled(this.coolBtn, snap.water < next.cost);
    }
    setText(this.sellBtn, `SELL · +${turret.sellValue}`);
    const move = moveCost(turret.type);
    setText(this.moveBtn, `MOVE · ${move}`);
    setDisabled(this.moveBtn, snap.water < move);
  }
}
