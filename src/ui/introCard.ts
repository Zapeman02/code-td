import { ENEMIES } from "../data/enemies";
import { UNLOCKS } from "../data/unlocks";
import { drawEnemy, spriteScale } from "../render/sprites";
import { ENEMY_TYPES, type EnemyType, type UnlockKey } from "../shared/codes";
import { button, el } from "./dom";

export type Intro = { kind: "enemy"; type: EnemyType } | { kind: "camo" } | { kind: "unlock"; key: UnlockKey };

/** The key that marks an intro as seen in progress. */
export function introKey(item: Intro): string {
  return item.kind === "enemy" ? item.type : item.kind === "camo" ? "camo" : item.key;
}

const TAGS: Record<Intro["kind"], string> = { enemy: "NEW ENEMY", camo: "NEW TRAIT", unlock: "NEW API" };
const CAMO_TEXT = "Any enemy can come in camo. Camo enemies are left out of enemies, so your code can't see them. A Gunner with Long barrels or a Sniper with Thermal Scope sees them, and later a Radar turret shows them to every turret near it.";
const CAMO_ART: readonly EnemyType[] = ["runner", "basic", "armored"];

const ART_W = 400;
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
    plate.append(el("div", `intro-tag ${item.kind}`, TAGS[item.kind]));
    if (item.kind === "enemy") this.enemy(plate, ENEMIES[item.type].name, ENEMIES[item.type].description, [item.type], false);
    else if (item.kind === "camo") this.enemy(plate, "Camo", CAMO_TEXT, CAMO_ART, true);
    else this.unlock(plate, item.key);
    plate.append(button(left > 0 ? `NEXT · ${left} MORE` : "GOT IT", "intro-ok", () => this.next(), "go"));
    this.root.replaceChildren(plate);
    this.root.classList.remove("hidden");
  }

  /** Title, text and the enemies driving across the art strip, one after another. */
  private enemy(plate: HTMLElement, name: string, text: string, types: readonly EnemyType[], camo: boolean): void {
    plate.append(el("div", "intro-title", name.toUpperCase()), el("div", "intro-text", text));
    const canvas = el("canvas", "intro-art");
    const scale = spriteScale();
    canvas.width = Math.round(ART_W * scale);
    canvas.height = Math.round(ART_H * scale);
    canvas.style.width = `${ART_W}px`;
    canvas.style.height = `${ART_H}px`;
    plate.append(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const start = performance.now();
    const frame = (now: number): void => {
      const t = (now - start) / 1000;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, ART_W, ART_H);
      ctx.fillStyle = "#6e5434";
      ctx.fillRect(0, ART_H / 2 - 16, ART_W, 32);
      types.forEach((type, i) => {
        const def = ENEMIES[type];
        const x = ((t * def.speed + (i * (ART_W + 80)) / types.length) % (ART_W + 80)) - 40;
        drawEnemy(ctx, ENEMY_TYPES.indexOf(type), x, ART_H / 2, 0, def.radius * 1.6, 1, camo);
      });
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
