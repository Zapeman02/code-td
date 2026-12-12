import type { LogStore } from "./logStore";
import type { TurretView } from "../worker/protocol";
import { el, setText, turretName } from "./dom";

const VISIBLE_LINES = 12;
const PREFIX = { info: "", warn: "! ", error: "x " } as const;

export class SidebarLog {
  private readonly label = el("div", "label", "LOG");
  private readonly box = el("div", "log");
  private lastKey = "";

  constructor(parent: HTMLElement, private readonly store: LogStore) {
    this.box.dataset.testid = "sidebar-log";
    parent.append(this.label, this.box);
  }

  update(turret: TurretView | null): void {
    if (!turret) {
      setText(this.label, "LOG");
      if (this.lastKey !== "none") {
        this.lastKey = "none";
        this.box.replaceChildren(el("span", "placeholder", "Select a turret"));
      }
      return;
    }
    const head = `> ${turret.lastDecision || "idle"} · ${turret.lastOps}/${turret.cpuBudget} ops`;
    const key = `${turret.id}|${head}|${this.store.getVersion()}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    setText(this.label, `${turretName(turret.type, turret.id)} LOG`);
    const lines = this.store.get(turret.id).slice(-VISIBLE_LINES);
    this.box.replaceChildren(
      el("div", undefined, head),
      ...lines.map((l) => el("div", l.level === "info" ? undefined : l.level === "warn" ? "w" : "e", PREFIX[l.level] + l.text)),
    );
    this.box.scrollTop = this.box.scrollHeight;
  }
}
