import { button, el } from "./dom";

const TOAST_MS = 2200;
const MAX_TOASTS = 4;
const MIN_WIDTH = 1000;

export interface OverlayActions {
  newGame(): void;
  continueGame(): void;
}

export class Overlays {
  private readonly menu = el("div", "overlay result menu hidden");
  private readonly loading = el("div", "overlay loading");
  private readonly loadingText = el("div", "loading-text", "Loading");
  private readonly toasts = el("div", "toasts");
  private readonly gameOver = el("div", "overlay result hidden");
  private readonly win = el("div", "overlay result hidden");
  private readonly fatal = el("div", "overlay fatal hidden");
  private readonly fatalText = el("div", "fatal-text");
  private readonly desktopOnly = el("div", "desktop-only hidden", "DESKTOP ONLY — OPEN ON A SCREEN AT LEAST 1280 PX WIDE");

  constructor(stage: HTMLElement, private readonly actions: OverlayActions) {
    this.loading.id = "loading";
    this.loading.dataset.testid = "loading";
    this.loading.append(el("div", "loading-title", "CODE TD"), this.loadingText, el("div", "cursor", "_"));
    this.toasts.dataset.testid = "toasts";
    this.fatal.append(el("div", "result-title", "FATAL ERROR"), this.fatalText);
    this.menu.dataset.testid = "menu";
    stage.append(this.toasts, this.menu, this.gameOver, this.win, this.fatal, this.loading);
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

  showMenu(savedWave: number | null): void {
    const plate = el("div", "plate menu-plate");
    plate.append(el("div", "menu-title", "CODE TD"), el("div", "menu-sub", "PROGRAM YOUR TURRETS. HOLD THE ROAD."));
    const buttons = el("div", "menu-buttons");
    if (savedWave !== null) {
      buttons.append(
        button(`CONTINUE · WAVE ${savedWave + 1}`, "btn-continue", () => {
          this.menu.classList.add("hidden");
          this.actions.continueGame();
        }, "go"),
      );
    }
    buttons.append(
      button("NEW GAME", "btn-new", () => {
        this.menu.classList.add("hidden");
        this.actions.newGame();
      }, savedWave === null ? "go" : "btn"),
    );
    const help = el("div", "menu-help");
    help.append(
      el("div", undefined, "PLACE TURRETS ON THE WASTELAND, AWAY FROM THE ROAD."),
      el("div", undefined, "CLICK A TURRET, THEN EDIT CODE TO PROGRAM IT."),
      el("div", undefined, "DEPLOY NEW CODE BETWEEN WAVES."),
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

  showGameOver(wave: number): void {
    this.gameOver.dataset.testid = "gameover";
    this.gameOver.replaceChildren(
      el("div", "result-title", "HULL BREACHED"),
      el("div", "result-sub", `YOU HELD ${Math.max(0, wave - 1)} WAVES`),
      button("RETRY", "btn-retry", () => {
        this.gameOver.classList.add("hidden");
        this.actions.newGame();
      }, "go"),
    );
    this.gameOver.classList.remove("hidden");
  }

  showWin(): void {
    this.win.dataset.testid = "win";
    const row = el("div", "result-buttons");
    row.append(
      button("FREEPLAY", "btn-freeplay", () => this.win.classList.add("hidden"), "go"),
      button("NEW GAME", "btn-newgame", () => {
        this.win.classList.add("hidden");
        this.actions.newGame();
      }, "btn"),
    );
    this.win.replaceChildren(el("div", "result-title", "THE WASTELAND HOLDS"), row);
    this.win.classList.remove("hidden");
  }

  private checkWidth(): void {
    this.desktopOnly.classList.toggle("hidden", window.innerWidth >= MIN_WIDTH);
  }
}
