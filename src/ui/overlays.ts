import type { LevelDef } from "../data/levels";
import type { LevelResult } from "../sim/world";
import { button, el } from "./dom";
import { starLabel } from "./worldMap";

const TOAST_MS = 2200;
const BANNER_MS = 2600;
const MAX_TOASTS = 4;
const MIN_WIDTH = 1000;

export interface OverlayActions {
  play(): void;
  continueGame(): void;
  retry(): void;
  nextLevel(): void;
  worldMap(): void;
  tutorial(): void;
  settings(): void;
  stats(): void;
}

export interface SavedRun {
  levelName: string;
  wave: number;
}

export class Overlays {
  private readonly menu = el("div", "overlay result menu hidden");
  private readonly loading = el("div", "overlay loading");
  private readonly loadingText = el("div", "loading-text", "Loading");
  private readonly toasts = el("div", "toasts");
  private readonly gameOver = el("div", "overlay result hidden");
  private readonly win = el("div", "overlay result complete hidden");
  private readonly record = el("div", "overlay result record hidden");
  private readonly fatal = el("div", "overlay fatal hidden");
  private readonly fatalText = el("div", "fatal-text");
  private readonly desktopOnly = el("div", "desktop-only hidden", "DESKTOP ONLY — OPEN ON A SCREEN AT LEAST 1280 PX WIDE");

  constructor(stage: HTMLElement, private readonly actions: OverlayActions) {
    this.loading.id = "loading";
    this.loading.dataset.testid = "loading";
    this.loading.append(el("div", "loading-title", "TURRET.PY"), this.loadingText, el("div", "cursor", "_"));
    this.toasts.dataset.testid = "toasts";
    this.fatal.append(el("div", "result-title", "FATAL ERROR"), this.fatalText);
    this.menu.dataset.testid = "menu";
    stage.append(this.toasts, this.menu, this.gameOver, this.win, this.record, this.fatal, this.loading);
    document.body.append(this.desktopOnly);
    this.checkWidth();
    window.addEventListener("resize", () => this.checkWidth());
  }

  setProgress(text: string): void {
    this.loadingText.textContent = text;
  }

  hideLoading(): void {
    this.loading.classList.add("hidden");
  }

  isMenuOpen(): boolean {
    return !this.menu.classList.contains("hidden");
  }

  showMenu(saved: SavedRun | null): void {
    const plate = el("div", "plate menu-plate");
    plate.append(el("div", "menu-title", "TURRET.PY"), el("div", "menu-sub", "PROGRAM YOUR TURRETS. HOLD THE ROAD."));
    const buttons = el("div", "menu-buttons");
    if (saved !== null) {
      buttons.append(
        button(`CONTINUE · ${saved.levelName.toUpperCase()} · WAVE ${saved.wave + 1}`, "btn-continue", () => {
          this.menu.classList.add("hidden");
          this.actions.continueGame();
        }, "go"),
      );
    }
    buttons.append(
      button("WORLD MAP", "btn-play", () => {
        this.menu.classList.add("hidden");
        this.actions.play();
      }, saved === null ? "go" : "btn"),
    );
    buttons.append(
      button("TUTORIAL", "btn-tutorial", () => {
        this.menu.classList.add("hidden");
        this.actions.tutorial();
      }),
    );
    buttons.append(button("STATS", "btn-stats", () => this.actions.stats()));
    buttons.append(button("SETTINGS", "btn-settings", () => this.actions.settings()));
    const help = el("div", "menu-help");
    help.append(
      el("div", undefined, "PLACE TURRETS ON THE WASTELAND, AWAY FROM THE ROAD."),
      el("div", undefined, "CLICK A TURRET, THEN EDIT CODE TO PROGRAM IT."),
      el("div", undefined, "YOUR CODE CARRIES OVER TO THE NEXT LEVEL."),
    );
    plate.append(buttons, help);
    this.menu.replaceChildren(plate);
    this.menu.classList.remove("hidden");
  }

  showFatal(message: string): void {
    this.fatalText.textContent = message;
    this.fatal.classList.remove("hidden");
  }

  toast(text: string): void {
    const t = el("div", "toast plate", text);
    t.dataset.testid = "toast";
    this.toasts.append(t);
    while (this.toasts.children.length > MAX_TOASTS) this.toasts.firstElementChild?.remove();
    window.setTimeout(() => t.remove(), TOAST_MS);
  }

  /** Big warning across the top of the map, e.g. when a boss rolls in. */
  banner(title: string, sub: string): void {
    const b = el("div", "banner");
    b.dataset.testid = "banner";
    b.append(el("div", "banner-title", title), el("div", "banner-sub", sub));
    this.toasts.parentElement?.append(b);
    window.setTimeout(() => b.remove(), BANNER_MS);
  }

  hideResults(): void {
    this.gameOver.classList.add("hidden");
    this.win.classList.add("hidden");
    this.record.classList.add("hidden");
  }

  /** Endless run just passed the old record: celebrate, then play on. */
  showHighScore(wave: number, previous: number, onContinue: () => void): void {
    this.record.dataset.testid = "highscore";
    const burst = el("div", "record-burst");
    for (let i = 0; i < 12; i++) {
      const ray = el("i");
      ray.style.transform = `rotate(${i * 30}deg)`;
      burst.append(ray);
    }
    const number = el("div", "record-wave");
    number.append(burst, el("span", undefined, String(wave)));
    const resume = button("CONTINUE", "btn-record-continue", () => {
      this.record.classList.add("hidden");
      onContinue();
    }, "go");
    this.record.replaceChildren(
      el("div", "result-title win record-title", "NEW HIGH SCORE"),
      number,
      el("div", "result-sub", `WAVES HELD · OLD BEST ${previous}`),
      resume,
    );
    this.record.classList.remove("hidden");
    resume.focus();
  }

  showGameOver(wave: number): void {
    this.gameOver.dataset.testid = "gameover";
    const row = el("div", "result-buttons");
    row.append(
      button("RETRY", "btn-retry", () => this.actions.retry(), "go"),
      button("WORLD MAP", "btn-map-over", () => this.actions.worldMap(), "btn"),
    );
    this.gameOver.replaceChildren(
      el("div", "result-title", "HULL BREACHED"),
      el("div", "result-sub", `YOU HELD ${Math.max(0, wave - 1)} WAVES · YOUR CODE IS SAVED`),
      row,
    );
    this.gameOver.classList.remove("hidden");
  }

  showLevelComplete(level: LevelDef, result: LevelResult, hasNext: boolean): void {
    this.win.dataset.testid = "win";
    const stars = el("div", "result-stars");
    result.stars.forEach((on, i) => {
      const box = el("div", on ? "result-star on" : "result-star");
      box.style.animationDelay = `${0.25 + i * 0.35}s`;
      box.append(el("div", "big-star", "★"), el("div", "star-goal", starLabel(i, level)));
      stars.append(box);
    });
    const stats = el("div", "result-sub small", `${result.leaks} LEAKS · LONGEST SCRIPT ${result.codeLines} LINES (EXCL. HOOKS)`);
    const row = el("div", "result-buttons");
    if (hasNext) row.append(button("NEXT LEVEL", "btn-next", () => this.actions.nextLevel(), "go"));
    row.append(
      button("RETRY", "btn-retry-level", () => this.actions.retry(), "btn"),
      button("WORLD MAP", "btn-map", () => this.actions.worldMap(), hasNext ? "btn" : "go"),
    );
    this.win.replaceChildren(el("div", "result-title win", "LEVEL CLEARED"), el("div", "result-level", level.name.toUpperCase()), stars, stats, row);
    this.win.classList.remove("hidden");
  }

  private checkWidth(): void {
    this.desktopOnly.classList.toggle("hidden", window.innerWidth >= MIN_WIDTH);
  }
}
