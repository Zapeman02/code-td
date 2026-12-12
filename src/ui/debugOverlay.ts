import type { Snapshot } from "../worker/protocol";
import { el, setText } from "./dom";

const WINDOW_MS = 1000;

export class DebugOverlay {
  private readonly root = el("div", "debug hidden");
  private frames = 0;
  private simSum = 0;
  private simCount = 0;
  private windowStart = performance.now();
  private fps = 0;
  private simMs = 0;
  private snap: Snapshot | null = null;

  constructor(parent: HTMLElement) {
    this.root.dataset.testid = "debug";
    parent.append(this.root);
  }

  toggle(): void {
    this.root.classList.toggle("hidden");
  }

  onFrame(now: number): void {
    this.frames++;
    if (now - this.windowStart < WINDOW_MS) return;
    this.fps = (this.frames * 1000) / (now - this.windowStart);
    this.simMs = this.simCount > 0 ? this.simSum / this.simCount : 0;
    this.frames = 0;
    this.simSum = 0;
    this.simCount = 0;
    this.windowStart = now;
    this.render();
  }

  onSnapshot(snap: Snapshot): void {
    this.snap = snap;
    this.simSum += snap.simMs;
    this.simCount++;
  }

  private render(): void {
    if (this.root.classList.contains("hidden")) return;
    const s = this.snap;
    this.root.dataset.fps = this.fps.toFixed(1);
    this.root.dataset.simMs = this.simMs.toFixed(2);
    setText(
      this.root,
      `FPS ${this.fps.toFixed(0)}  SIM ${this.simMs.toFixed(2)}ms  EN ${s?.enemyCount ?? 0}  PR ${s?.projectileCount ?? 0}  TU ${s?.turrets.length ?? 0}`,
    );
  }
}
