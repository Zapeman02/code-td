import { ENEMIES } from "../data/enemies";
import { UNLOCKS } from "../data/unlocks";
import { drawEnemy, spriteScale } from "../render/sprites";
import { ENEMY_TYPES, type EnemyType, type UnlockKey } from "../shared/codes";
import { button, el } from "./dom";

export type Intro = { kind: "enemy"; type: EnemyType } | { kind: "unlock"; key: UnlockKey };

const ART_W = 360;
const ART_H = 90;
const TYPE_MS = 28;

export class IntroCard {
  private readonly root = el("div", "overlay intro hidden");
  private queue: Intro[] = [];
  private raf = 0;
  private timer = 0;
  private onDone: (() => void) | null = null;

  constructor(stage: HTMLElement) {
    this.root.dataset.testid = "intro";
    stage.append(this.root);
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  show(items: Intro[], onDone: () => void): void {
    if (items.length === 0) return;
    this.queue = [...items];
    this.onDone = onDone;
    this.next();
  }

  close(): void {
    this.stop();
    this.queue = [];
    this.root.classList.add("hidden");
  }

  private next(): void {
    this.stop();
    const item = this.queue.shift();
    if (!item) {
      this.root.classList.add("hidden");
      this.onDone?.();
      this.onDone = null;
      return;
    }
    const plate = el("div", "plate intro-plate");
    const left = this.queue.length;
    const tag = item.kind === "enemy" ? "NEW ENEMY" : "NEW API";
    plate.append(el("div", `intro-tag ${item.kind}`, tag));
    if (item.kind === "enemy") this.enemy(plate, item.type);
    else this.unlock(plate, item.key);
    plate.append(button(left > 0 ? `NEXT · ${left} MORE` : "GOT IT", "intro-ok", () => this.next(), "go"));
    this.root.replaceChildren(plate);
    this.root.classList.remove("hidden");
  }

  private enemy(plate: HTMLElement, type: EnemyType): void {
    const def = ENEMIES[type];
    plate.append(el("div", "intro-title", def.name.toUpperCase()), el("div", "intro-text", def.description));
    const canvas = el("canvas", "intro-art");
    const scale = spriteScale();
    canvas.width = Math.round(ART_W * scale);
    canvas.height = Math.round(ART_H * scale);
    canvas.style.width = `${ART_W}px`;
    canvas.style.height = `${ART_H}px`;
    plate.append(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const index = ENEMY_TYPES.indexOf(type);
    const start = performance.now();
    const frame = (now: number): void => {
      const t = (now - start) / 1000;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, ART_W, ART_H);
      ctx.fillStyle = "#6e5434";
      ctx.fillRect(0, ART_H / 2 - 16, ART_W, 32);
      const x = ((t * def.speed) % (ART_W + 80)) - 40;
      drawEnemy(ctx, index, x, ART_H / 2, 0, def.radius * 1.6);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  private unlock(plate: HTMLElement, key: UnlockKey): void {
    const def = UNLOCKS.find((u) => u.key === key);
    if (!def) return;
    plate.append(el("div", "intro-title", def.name.toUpperCase()), el("div", "intro-text", def.description));
    const code = el("pre", "code-pre intro-code");
    plate.append(code);
    let i = 0;
    this.timer = window.setInterval(() => {
      i++;
      code.textContent = def.example.slice(0, i) + (i < def.example.length ? "▌" : "");
      if (i >= def.example.length) window.clearInterval(this.timer);
    }, TYPE_MS);
  }

  private stop(): void {
    cancelAnimationFrame(this.raf);
    window.clearInterval(this.timer);
  }
}
