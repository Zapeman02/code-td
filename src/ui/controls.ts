import type { Snapshot, Speed } from "../worker/protocol";
import { button, el, setDisabled, setText, toggleClass } from "./dom";

const SPEEDS: readonly Speed[] = [1, 2, 3];

export class Controls {
  private readonly speedButtons = new Map<Speed, HTMLButtonElement>();
  private readonly auto: HTMLButtonElement;
  private readonly start: HTMLButtonElement;
  private autoOn = false;

  constructor(
    parent: HTMLElement,
    private readonly actions: { setSpeed(speed: Speed): void; setAuto(on: boolean): void; startWave(): void; hotkeys(): void },
  ) {
    const row = el("div", "speed");
    for (const s of SPEEDS) {
      const b = button(`${s}×`, `speed-${s}`, () => this.actions.setSpeed(s), "speed-btn");
      this.speedButtons.set(s, b);
      row.append(b);
    }
    this.auto = button("AUTO", "btn-auto", () => this.actions.setAuto(!this.autoOn), "speed-btn auto-btn");
    row.append(this.auto, button("?", "btn-hotkeys", () => this.actions.hotkeys(), "speed-btn hk-btn"));
    this.start = button("START WAVE", "btn-start", () => this.actions.startWave(), "go");
    parent.append(row, this.start);
  }

  update(snap: Snapshot): void {
    this.autoOn = snap.autoStart;
    for (const [s, b] of this.speedButtons) toggleClass(b, "on", s === snap.speed);
    toggleClass(this.auto, "on", snap.autoStart);
    const paused = snap.errorPause !== null;
    setDisabled(this.start, snap.phase !== "build" && !paused);
    setText(this.start, paused ? "RESUME" : snap.phase === "wave" ? "WAVE IN PROGRESS" : "START WAVE");
  }
}
