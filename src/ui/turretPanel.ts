import { COOLING_LEVELS, CPU_LEVELS, TURRETS, type TurretDef } from "../data/towers";
import { computeStats } from "../sim/turret";
import type { Snapshot, TurretState, TurretView } from "../worker/protocol";
import { button, el, setDisabled, setText, toggleClass, turretName } from "./dom";

const STATE_TEXT: Record<TurretState, string> = {
  idle: "IDLE",
  scan: "SCANNING",
  fire: "FIRING",
  wait: "WAITING",
  stall: "STALLED",
  overheat: "OVERHEATED",
};
const HOT_THRESHOLD = 80;
const FLIP_X = 400;
const FLIP_Y = 470;
const MAX_LEVEL = 3;

export interface PanelActions {
  close(): void;
  upgrade(id: number): void;
  upgradeCpu(id: number): void;
  upgradeCooling(id: number): void;
  edit(id: number): void;
  sell(id: number): void;
}

const fmt = (n: number): string => String(Number(n.toFixed(1)));

export class TurretPanel {
  private readonly root = el("div", "panel plate hidden");
  private readonly title = el("div", "panel-title");
  private readonly dmg = el("b");
  private readonly range = el("b");
  private readonly rate = el("b");
  private readonly cpu = el("b");
  private readonly heat = el("div", "heatbar");
  private readonly heatMask = el("i");
  private readonly state = el("span", "panel-state");
  private readonly decision = el("div", "panel-decision");
  private readonly upgradeBtn: HTMLButtonElement;
  private readonly cpuBtn: HTMLButtonElement;
  private readonly coolBtn: HTMLButtonElement;
  private readonly sellBtn: HTMLButtonElement;
  private currentId = -1;

  constructor(parent: HTMLElement, private readonly actions: PanelActions) {
    this.root.dataset.testid = "turret-panel";
    const head = el("div", "panel-head");
    head.append(this.title, button("X", "panel-close", () => this.actions.close(), "btn small"));
    const stats = el("div", "panel-stats");
    for (const [label, value] of [["DMG", this.dmg], ["RANGE", this.range], ["RATE", this.rate], ["CPU", this.cpu]] as const) {
      const cell = el("div");
      cell.append(el("small", undefined, label), value);
      stats.append(cell);
    }
    this.heat.dataset.testid = "panel-heat";
    this.heat.append(this.heatMask);
    const heatRow = el("div", "panel-heat-row");
    heatRow.append(el("small", undefined, "HEAT"), this.heat, this.state);
    this.upgradeBtn = button("", "btn-upgrade", () => this.actions.upgrade(this.currentId));
    this.cpuBtn = button("", "btn-cpu", () => this.actions.upgradeCpu(this.currentId));
    this.coolBtn = button("", "btn-cooling", () => this.actions.upgradeCooling(this.currentId));
    const edit = button("EDIT CODE", "btn-edit", () => this.actions.edit(this.currentId), "btn wide");
    this.sellBtn = button("", "btn-sell", () => this.actions.sell(this.currentId));
    const buttons = el("div", "panel-buttons");
    buttons.append(this.upgradeBtn, this.cpuBtn, this.coolBtn, this.sellBtn, edit);
    this.root.append(head, stats, heatRow, this.decision, buttons);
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
    const stats = computeStats(def, turret.level);
    toggleClass(this.root, "top", turret.x < FLIP_X && turret.y > FLIP_Y);
    setText(this.title, `${turretName(turret.type, turret.id)} · LVL ${turret.level}`);
    setText(this.dmg, fmt(stats.damage));
    setText(this.range, String(Math.round(turret.range)));
    setText(this.rate, fmt(1 / stats.cooldown));
    setText(this.cpu, String(turret.cpuBudget));
    const heat = Math.max(0, Math.min(100, turret.heat));
    const mask = `${100 - heat}%`;
    if (this.heatMask.style.width !== mask) this.heatMask.style.width = mask;
    const rounded = String(Math.round(heat));
    if (this.heat.dataset.value !== rounded) this.heat.dataset.value = rounded;
    toggleClass(this.heat, "hot", heat > HOT_THRESHOLD);
    setText(this.state, STATE_TEXT[turret.state]);
    setText(this.decision, `> ${turret.lastDecision || "idle"} · ${turret.lastOps}/${turret.cpuBudget} ops`);

    if (turret.level >= MAX_LEVEL) {
      setText(this.upgradeBtn, "MAX LEVEL");
      setDisabled(this.upgradeBtn, true);
    } else {
      const next = def.upgrades[turret.level];
      setText(this.upgradeBtn, `UPGRADE: ${next.name.toUpperCase()} · ${next.cost}`);
      setDisabled(this.upgradeBtn, snap.water < next.cost);
    }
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
    setText(this.sellBtn, `SELL · ${turret.sellValue}`);
  }
}
