import type { TurretType } from "../shared/codes";
import type { Snapshot } from "../worker/protocol";
import { button, el, setText } from "./dom";

const STAGE_W = 1280;
const STAGE_H = 720;
const BOX_W = 340;
const GAP = 14;
const PAD = 6;

export interface TutorialContext {
  snapshot(): Snapshot | null;
  placeType(): TurretType | null;
  selectedId(): number | null;
  terminalOpen(): boolean;
  /** Another overlay (intro card, result) owns the screen; the tutorial waits. */
  busy(): boolean;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Step {
  title: string;
  text: string;
  /** CSS selector inside the stage, or a rect in stage px. Omit for a centered message. */
  target?: string | ((ctx: TutorialContext) => Rect | null);
  /** The step finishes when this returns true. Omit for a NEXT button. */
  done?: (ctx: TutorialContext) => boolean;
  /** Needs a selected turret; if it gets deselected the tutorial goes back to SELECT IT. */
  needsSelection?: boolean;
}

const firstTurret = (ctx: TutorialContext): Rect | null => {
  const t = ctx.snapshot()?.turrets[0];
  return t ? { x: t.x - 32, y: t.y - 32, w: 64, h: 64 } : null;
};

const STEPS: readonly Step[] = [
  { title: "WELCOME", text: "Enemies drive along the road toward your base. Stop them with turrets that you program in Python." },
  { title: "BASE HP AND WATER", text: "Every enemy that gets through damages your base. Water is your money: turrets, upgrades and code deploys cost water.", target: ".sidebar .plate" },
  { title: "PICK A TURRET", text: "Click the Gunner card (or press Q). Hover any card to see what it does.", target: '[data-testid="card-gunner"]', done: (c) => c.placeType() === "gunner" },
  {
    title: "BUILD IT",
    text: "Click on the sand, away from the road. A red ring means you can't build there.",
    target: () => ({ x: 0, y: 0, w: 1000, h: 720 }),
    done: (c) => (c.snapshot()?.turrets.length ?? 0) > 0,
  },
  { title: "SELECT IT", text: "Click your new turret to select it.", target: firstTurret, done: (c) => c.selectedId() !== null },
  { title: "TURRET PANEL", text: "Upgrades, CPU, cooling and sell live here. The cone on the map shows what the turret can see.", target: '[data-testid="turret-panel"]', needsSelection: true },
  { title: "OPEN THE CODE", text: "Click EDIT CODE to open the turret's brain.", target: '[data-testid="btn-edit"]', done: (c) => c.terminalOpen(), needsSelection: true },
  { title: "YOUR CODE", text: "action(turret, enemies) runs every time the turret needs a decision. Return fire(), scan() or wait().", target: '[data-testid="editor"]' },
  { title: "API LIST", text: "Everything you can use. Click an entry to open the manual with examples.", target: ".reference" },
  { title: "DEPLOY", text: "After a change, DEPLOY installs the code. It costs 1 water per changed token, so small edits are cheap.", target: '[data-testid="term-deploy"]' },
  { title: "CLOSE", text: "Close the terminal for now. Your code is kept, also in the next level.", target: '[data-testid="term-cancel"]', done: (c) => !c.terminalOpen() },
  { title: "START THE WAVE", text: "Press START WAVE (or Space). The buttons above set game speed.", target: '[data-testid="btn-start"]', done: (c) => c.snapshot()?.phase === "wave" },
  { title: "GOOD LUCK", text: "Watch your turret work. Between waves, improve the code and build more. The manual (M) has everything." },
];

const SELECT_STEP = STEPS.findIndex((s) => s.title === "SELECT IT");

export class Tutorial {
  private readonly root = el("div", "tut hidden");
  private readonly spot = el("div", "tut-spot");
  private readonly box = el("div", "plate tut-box");
  private readonly count = el("div", "tut-count");
  private readonly title = el("div", "tut-title");
  private readonly text = el("div", "tut-text");
  private readonly next: HTMLButtonElement;
  private index = -1;
  private lastRect = "";

  constructor(private readonly stage: HTMLElement, private readonly ctx: TutorialContext) {
    this.root.dataset.testid = "tutorial";
    this.next = button("NEXT", "tut-next", () => this.advance(), "go");
    const actions = el("div", "tut-actions");
    actions.append(button("SKIP TUTORIAL", "tut-skip", () => this.stop(), "btn small"), this.next);
    this.box.append(this.count, this.title, this.text, actions);
    this.root.append(this.spot, this.box);
    stage.append(this.root);
  }

  isActive(): boolean {
    return this.index >= 0;
  }

  start(): void {
    this.index = 0;
    this.show();
  }

  stop(): void {
    this.index = -1;
    this.root.classList.add("hidden");
  }

  /** Call every frame. */
  update(): void {
    if (this.index < 0) return;
    const busy = this.ctx.busy();
    this.root.classList.toggle("hidden", busy);
    if (busy) return;
    const step = STEPS[this.index];
    if (step.needsSelection && this.ctx.selectedId() === null && !this.ctx.terminalOpen()) {
      this.index = SELECT_STEP;
      this.show();
      return;
    }
    if (step.done?.(this.ctx)) {
      this.advance();
      return;
    }
    this.place(step);
  }

  private advance(): void {
    this.index++;
    if (this.index >= STEPS.length) this.stop();
    else this.show();
  }

  private show(): void {
    const step = STEPS[this.index];
    setText(this.count, `${this.index + 1} / ${STEPS.length}`);
    setText(this.title, step.title);
    setText(this.text, step.text);
    const last = this.index === STEPS.length - 1;
    this.next.classList.toggle("hidden", !!step.done);
    setText(this.next, last ? "FINISH" : "NEXT");
    this.lastRect = "";
    this.root.classList.remove("hidden");
    this.place(step);
  }

  private targetRect(step: Step): Rect | null {
    if (!step.target) return null;
    if (typeof step.target === "function") return step.target(this.ctx);
    const node = this.stage.querySelector<HTMLElement>(step.target);
    if (!node || node.offsetParent === null) return null;
    const s = this.stage.getBoundingClientRect();
    const scale = s.width / STAGE_W;
    const r = node.getBoundingClientRect();
    return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale };
  }

  private place(step: Step): void {
    const r = this.targetRect(step);
    const key = r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}` : "none";
    if (key === this.lastRect) return;
    this.lastRect = key;
    this.spot.classList.toggle("none", !r);
    const boxH = this.box.offsetHeight || 160;
    if (!r) {
      this.box.style.left = `${(STAGE_W - BOX_W) / 2}px`;
      this.box.style.top = `${(STAGE_H - boxH) / 2}px`;
      return;
    }
    Object.assign(this.spot.style, { left: `${r.x - PAD}px`, top: `${r.y - PAD}px`, width: `${r.w + PAD * 2}px`, height: `${r.h + PAD * 2}px` });
    const big = r.w > STAGE_W / 2;
    let top = big ? r.y + 20 : r.y + r.h + GAP;
    if (top + boxH > STAGE_H - 10) top = r.y - boxH - GAP;
    if (top < 10) top = Math.min(STAGE_H - boxH - 10, r.y + r.h / 2 - boxH / 2);
    let left = r.x + r.w / 2 - BOX_W / 2;
    if (!big && top < r.y + r.h && top + boxH > r.y) left = r.x - BOX_W - GAP < 10 ? r.x + r.w + GAP : r.x - BOX_W - GAP;
    left = Math.max(10, Math.min(STAGE_W - BOX_W - 10, left));
    this.box.style.left = `${left}px`;
    this.box.style.top = `${top}px`;
  }
}
