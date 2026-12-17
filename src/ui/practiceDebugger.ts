import type { DecisionEnemy, DecisionRequest } from "../brain/brain";
import { TRAITS, TRAIT_BIT } from "../shared/codes";
import type { Snapshot, TurretView } from "../worker/protocol";
import type { LogStore } from "./logStore";
import { button, el, setText, turretName } from "./dom";

const MAX_ENEMIES = 8;
const INSPECT_INTERVAL_MS = 300;

export interface PracticeDebuggerActions {
  setPaused(paused: boolean): void;
  step(): void;
  inspect(id: number): Promise<{ tick: number; request: DecisionRequest | null }>;
  setup(): void;
}

const fixed = (n: number, digits = 0): string => n.toFixed(digits);

function enemyLine(i: number, e: DecisionEnemy): string {
  const traits = TRAITS.filter((t) => (e.traits & TRAIT_BIT[t]) !== 0).join(",");
  return `[${i}] #${e.id} hp ${fixed(e.hp, 1)}/${fixed(e.maxHp)} dist ${fixed(e.distance)} prog ${fixed(e.progress, 2)} x ${fixed(e.x)} y ${fixed(e.y)}${traits ? ` ${traits}` : ""}`;
}

/** Practice-only sidebar: pause/step, per-tick print console and what the code saw. */
export class PracticeDebugger {
  private readonly root = el("div", "dbg");
  private readonly tick = el("div", "dbg-tick");
  private readonly pauseBtn: HTMLButtonElement;
  private readonly stepBtn: HTMLButtonElement;
  private readonly console = el("div", "dbg-box dbg-console");
  private readonly inspectBox = el("div", "dbg-box dbg-inspect");
  private paused = false;
  private lastKey = "";
  private lastInspect = 0;
  private inspectTick = -1;

  constructor(parent: HTMLElement, private readonly store: LogStore, private readonly actions: PracticeDebuggerActions) {
    this.pauseBtn = button("PAUSE", "btn-debug-pause", () => this.actions.setPaused(!this.paused), "speed-btn");
    this.stepBtn = button("STEP", "btn-debug-step", () => this.actions.step(), "speed-btn");
    this.tick.dataset.testid = "debug-tick";
    this.console.dataset.testid = "debug-console";
    this.inspectBox.dataset.testid = "debug-inspect";
    const row = el("div", "speed");
    row.append(this.pauseBtn, this.stepBtn, button("SETUP", "btn-practice-setup", () => this.actions.setup(), "speed-btn"));
    this.root.append(el("div", "label", "DEBUGGER"), this.tick, row, el("div", "dbg-label", "PRINT"), this.console, el("div", "dbg-label", "SEEN BY CODE"), this.inspectBox);
    parent.append(this.root);
  }

  update(snap: Snapshot, turret: TurretView | null): void {
    this.paused = snap.paused;
    setText(this.pauseBtn, snap.paused ? "RUN" : "PAUSE");
    this.pauseBtn.classList.toggle("on", snap.paused);
    this.stepBtn.disabled = !snap.paused || snap.phase !== "wave";
    setText(this.tick, `TICK ${snap.tick}${snap.paused ? " · PAUSED" : ""}`);
    if (!turret) return;
    this.renderConsole(turret);
    const now = performance.now();
    if (snap.tick !== this.inspectTick && (snap.paused || now - this.lastInspect > INSPECT_INTERVAL_MS)) {
      this.inspectTick = snap.tick;
      this.lastInspect = now;
      void this.actions.inspect(turret.id).then((r) => this.renderInspect(turret, r.tick, r.request));
    }
  }

  private renderConsole(turret: TurretView): void {
    const key = `${turret.id}|${this.store.getVersion()}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const lines = this.store.get(turret.id);
    this.console.replaceChildren(
      ...(lines.length === 0
        ? [el("span", "placeholder", "print() output shows here")]
        : lines.map((l) => el("div", l.level === "info" ? undefined : l.level === "warn" ? "w" : "e", `${l.tick !== undefined ? `t${l.tick} ` : ""}${l.text}`))),
    );
    this.console.scrollTop = this.console.scrollHeight;
  }

  private renderInspect(turret: TurretView, tick: number, r: DecisionRequest | null): void {
    if (!r) {
      this.inspectBox.replaceChildren(el("span", "placeholder", "No decision yet"));
      return;
    }
    const call = r.hook === "guide" ? "guide(missile, enemies)" : r.hook ? `on_${r.hook}(turret, enemies)` : "action(turret, enemies)";
    const shown = r.enemies.slice(0, MAX_ENEMIES);
    this.inspectBox.replaceChildren(
      el("div", "w", `t${tick} ${call}`),
      el("div", undefined, `${turretName(turret.type, turret.id)} x ${fixed(r.x)} y ${fixed(r.y)} angle ${fixed(r.angle, 1)} heat ${fixed(r.heat, 2)}`),
      el("div", "w", `enemies: ${r.enemies.length}`),
      ...shown.map((e, i) => el("div", undefined, enemyLine(i, e))),
      ...(r.enemies.length > shown.length ? [el("div", "placeholder", `… ${r.enemies.length - shown.length} more`)] : []),
    );
  }
}
