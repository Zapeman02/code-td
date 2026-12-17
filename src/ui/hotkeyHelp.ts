import { button, el } from "./dom";

const KEYS: readonly [string, string][] = [
  ["Q – O", "Pick gunner / cannon / sniper / cryo / missile / purifier / barricade / radar / spotter"],
  ["SHIFT + CLICK", "Place and keep placing"],
  ["RIGHT-CLICK", "Cancel placing or moving"],
  ["SPACE", "Start wave / resume"],
  ["1 2 3", "Game speed"],
  ["V", "Show all scan cones"],
  ["M", "Manual"],
  ["S", "Sound on / off"],
  ["ESC", "Close / deselect"],
  ["F3", "Performance overlay"],
  ["?", "This list"],
];

/** In-game list of keyboard shortcuts, toggled with ? or the controls button. */
export class HotkeyHelp {
  private readonly root = el("div", "plate hotkeys hidden");

  constructor(parent: HTMLElement) {
    this.root.dataset.testid = "hotkeys";
    const head = el("div", "wr-head");
    head.append(el("div", "wr-title", "HOTKEYS"), button("×", "btn-hotkeys-close", () => this.close(), "btn small"));
    const list = el("div", "hk-list");
    for (const [key, what] of KEYS) list.append(el("kbd", undefined, key), el("span", undefined, what));
    this.root.append(head, list);
    parent.append(this.root);
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  toggle(): void {
    this.root.classList.toggle("hidden");
  }

  close(): void {
    this.root.classList.add("hidden");
  }
}
