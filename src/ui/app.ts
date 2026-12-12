import { GameClient } from "../game/client";
import { canPlaceClient } from "../game/placement";
import { MAPS } from "../data/maps";
import { TURRETS, TURRET_RADIUS } from "../data/towers";
import { Renderer, type RenderUi } from "../render/renderer";
import { Library } from "../save/library";
import { SaveStore, SettingsStore } from "../save/save";
import type { SaveState } from "../sim/save";
import type { TurretType } from "../shared/codes";
import { distSq } from "../sim/geometry";
import { Path } from "../sim/path";
import type { Snapshot, Speed, TurretView } from "../worker/protocol";
import { ApiManual } from "./apiManual";
import { ApiMarket } from "./apiMarket";
import { Archive } from "./archive";
import { Controls } from "./controls";
import { DebugOverlay } from "./debugOverlay";
import { button, el } from "./dom";
import { Hud } from "./hud";
import { LogStore } from "./logStore";
import { Overlays } from "./overlays";
import { Shop } from "./shop";
import { SidebarLog } from "./sidebarLog";
import { Terminal } from "./terminal";
import { TurretPanel } from "./turretPanel";

const STAGE_W = 1280;
const STAGE_H = 720;
const HOTKEYS: Record<string, TurretType> = { KeyQ: "gunner", KeyW: "cannon", KeyE: "sniper", KeyR: "cryo" };

export class App {
  private readonly map = MAPS[0];
  private readonly path = new Path(this.map.path);
  private readonly client = new GameClient();
  private readonly logs = new LogStore();
  private readonly library = new Library(window.localStorage);
  private readonly saves = new SaveStore(window.localStorage);
  private readonly settingsStore = new SettingsStore(window.localStorage);
  private settings = this.settingsStore.load();
  private pendingSave: SaveState | null = null;
  private readonly ui: RenderUi = { selectedId: null, placement: null, showAllCones: false };
  private readonly wrapper = el("div", "scale");
  private readonly canvas = el("canvas");
  private readonly renderer: Renderer;
  private readonly overlays: Overlays;
  private readonly hud: Hud;
  private readonly shop: Shop;
  private readonly sidebarLog: SidebarLog;
  private readonly controls: Controls;
  private readonly panel: TurretPanel;
  private readonly terminal: Terminal;
  private readonly market: ApiMarket;
  private readonly manual: ApiManual;
  private readonly archive: Archive;
  private readonly debug: DebugOverlay;
  private placeType: TurretType | null = null;
  private mouse: { x: number; y: number } | null = null;
  private resultShown = false;
  private pauseKey = "";

  constructor(host: HTMLElement) {
    const stage = el("div", "stage");
    this.canvas.id = "game";
    this.canvas.width = this.map.width;
    this.canvas.height = this.map.height;
    this.renderer = new Renderer(this.canvas, this.map);

    const sidebar = el("aside", "sidebar");
    const layer = el("div", "map-layer");
    stage.append(this.canvas, sidebar, layer);
    this.wrapper.append(stage);
    host.append(this.wrapper);

    this.hud = new Hud(sidebar);
    this.shop = new Shop(sidebar, (type) => this.pickType(type));
    sidebar.append(
      button("API BLACK MARKET", "btn-market", () => this.openMarket()),
      button("SCRIPT ARCHIVE", "btn-archive", () => this.openArchive()),
      button("MANUAL", "btn-manual", () => this.manual.open()),
    );
    this.sidebarLog = new SidebarLog(sidebar, this.logs);
    this.controls = new Controls(sidebar, {
      setSpeed: (speed) => this.setSpeed(speed),
      setAuto: (on) => this.client.send({ type: "setAutoStart", on }),
      startWave: () => this.startWave(),
    });

    this.overlays = new Overlays(stage, {
      newGame: () => this.newGame(),
      continueGame: () => {
        if (this.pendingSave) this.client.load(this.pendingSave);
        this.applySettings();
      },
    });
    this.panel = new TurretPanel(layer, {
      close: () => this.select(null),
      upgrade: (id) => this.client.send({ type: "upgrade", id }),
      upgradeCpu: (id) => this.client.send({ type: "upgradeCpu", id }),
      upgradeCooling: (id) => this.client.send({ type: "upgradeCooling", id }),
      edit: (id) => this.editTurret(id),
      sell: (id) => {
        this.client.send({ type: "sell", id });
        this.select(null);
      },
    });
    this.terminal = new Terminal(layer, this.client, this.library, { toast: (t) => this.overlays.toast(t), close: () => this.terminal.close(), openManual: (id) => this.manual.open(id) });
    this.market = new ApiMarket(layer, { buy: (key) => this.client.send({ type: "buyUnlock", key }), close: () => this.market.close() });
    this.archive = new Archive(layer, this.library, this.terminal, {
      close: () => this.archive.close(),
      loaded: () => {
        this.archive.close();
        this.overlays.toast("SCRIPT LOADED");
      },
    });

    this.manual = new ApiManual(stage, {
      close: () => this.manual.close(),
      openMarket: () => {
        this.manual.close();
        this.openMarket();
      },
      canInsert: () => this.terminal.canInsert(),
      insert: (code) => this.terminal.insert(code),
    });

    this.debug = new DebugOverlay(layer);
    this.bindClient();
    this.bindInput();
    window.addEventListener("resize", () => this.layout());
    window.addEventListener("pagehide", () => this.client.dispose());
    this.layout();
  }

  start(): void {
    this.client.start();
    requestAnimationFrame(this.loop);
  }

  private bindClient(): void {
    this.client.onProgress = (text) => this.overlays.setProgress(text);
    this.client.onReady = () => {
      this.overlays.hideLoading();
      if (new URLSearchParams(window.location.search).get("stress") === "1") {
        this.client.send({ type: "stress" });
        return;
      }
      this.applySettings();
      this.pendingSave = this.saves.load();
      this.overlays.showMenu(this.pendingSave ? this.pendingSave.wave : null);
    };
    this.client.onSave = (s) => this.saves.write(s);
    this.client.onFatal = (message) => this.overlays.showFatal(message);
    this.client.onEffects = (effects) => this.renderer.addEffects(effects);
    this.client.onLogs = (lines) => this.logs.push(lines);
    this.client.onCommandResult = (r) => {
      if (!r.ok) this.overlays.toast(r.error ?? "COMMAND FAILED");
    };
    this.client.onEvents = (events) => {
      for (const e of events) {
        if (e.type === "waveStart") this.overlays.toast(`WAVE ${e.wave} INCOMING`);
        else if (e.type === "waveEnd") this.overlays.toast(`WAVE ${e.wave} CLEARED`);
        else if (e.type === "gameOver") this.showResult(() => this.overlays.showGameOver(e.wave));
        else if (e.type === "win") this.showResult(() => this.overlays.showWin());
      }
    };
    this.client.onSnapshot = () => {
      const snap = this.client.snapshot;
      if (snap) {
        this.debug.onSnapshot(snap);
        this.applySnapshot(snap);
      }
    };
  }

  private newGame(): void {
    this.resultShown = false;
    this.terminal.close();
    this.market.close();
    this.archive.close();
    this.manual.close();
    this.select(null);
    this.cancelPlacement();
    this.client.newGame();
    this.applySettings();
  }

  private applySettings(): void {
    this.ui.showAllCones = this.settings.showAllCones;
    this.client.send({ type: "setSpeed", speed: this.settings.speed });
  }

  private setSpeed(speed: Speed): void {
    this.settings = { ...this.settings, speed };
    this.settingsStore.write(this.settings);
    this.client.send({ type: "setSpeed", speed });
  }

  private showResult(show: () => void): void {
    if (this.resultShown) return;
    this.resultShown = true;
    this.terminal.close();
    this.manual.close();
    show();
  }

  private applySnapshot(snap: Snapshot): void {
    if (this.ui.selectedId !== null && !snap.turrets.some((t) => t.id === this.ui.selectedId)) this.ui.selectedId = null;
    const selected = this.selectedTurret(snap);
    this.hud.update(snap);
    this.shop.update(snap.water, this.placeType);
    this.sidebarLog.update(selected);
    this.controls.update(snap);
    this.panel.update(selected, snap);
    this.market.update(snap);
    this.terminal.update(snap);
    this.manual.setUnlocks(new Set(snap.unlocks));
    if (this.archive.isOpen()) this.archive.refreshButtons();
    this.onErrorPause(snap);
  }

  private onErrorPause(snap: Snapshot): void {
    const p = snap.errorPause;
    const key = p ? `${snap.wave}:${p.turretId}:${p.text}` : "";
    if (key === this.pauseKey) return;
    this.pauseKey = key;
    if (!p) return;
    this.overlays.toast("CODE ERROR · FIX IT, THEN RESUME");
    this.select(p.turretId);
    this.editTurret(p.turretId);
  }

  private selectedTurret(snap: Snapshot): TurretView | null {
    return snap.turrets.find((t) => t.id === this.ui.selectedId) ?? null;
  }

  private bindInput(): void {
    this.canvas.addEventListener("mousemove", (ev) => {
      this.mouse = this.toMap(ev);
    });
    this.canvas.addEventListener("mouseleave", () => {
      this.mouse = null;
    });
    this.canvas.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      this.cancelPlacement();
    });
    this.canvas.addEventListener("click", (ev) => {
      const p = this.toMap(ev);
      if (this.placeType) this.tryPlace(this.placeType, p.x, p.y, ev.shiftKey);
      else this.selectAt(p.x, p.y);
    });
    window.addEventListener("keydown", (ev) => this.onKey(ev));
  }

  private onKey(ev: KeyboardEvent): void {
    if (ev.defaultPrevented) return;
    if (ev.key === "Escape") {
      if (this.manual.isOpen()) this.manual.close();
      else if (this.archive.isOpen()) this.archive.close();
      else if (this.market.isOpen()) this.market.close();
      else if (this.terminal.isOpen()) this.terminal.close();
      else if (this.placeType) this.cancelPlacement();
      else this.select(null);
      return;
    }
    if (ev.key === "F3") {
      ev.preventDefault();
      this.debug.toggle();
      return;
    }
    const target = ev.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    if (this.modalOpen() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const type = HOTKEYS[ev.code];
    if (type) this.pickType(type);
    else if (ev.code === "KeyM") this.manual.open();
    else if (ev.code === "KeyV") {
      this.ui.showAllCones = !this.ui.showAllCones;
      this.settings = { ...this.settings, showAllCones: this.ui.showAllCones };
      this.settingsStore.write(this.settings);
    }
    else if (ev.code === "Space") {
      ev.preventDefault();
      this.startWave();
    } else if (ev.key === "1" || ev.key === "2" || ev.key === "3") this.setSpeed(Number(ev.key) as Speed);
  }

  private modalOpen(): boolean {
    return this.overlays.isMenuOpen() || this.terminal.isOpen() || this.market.isOpen() || this.archive.isOpen() || this.manual.isOpen();
  }

  private toMap(ev: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: ((ev.clientX - rect.left) * this.map.width) / rect.width, y: ((ev.clientY - rect.top) * this.map.height) / rect.height };
  }

  private pickType(type: TurretType): void {
    if (this.placeType === type) {
      this.cancelPlacement();
      return;
    }
    const water = this.client.snapshot?.water ?? 0;
    if (water < TURRETS[type].cost) {
      this.overlays.toast("NOT ENOUGH WATER");
      return;
    }
    this.placeType = type;
    this.shop.update(water, type);
  }

  private cancelPlacement(): void {
    this.placeType = null;
    this.ui.placement = null;
    this.shop.update(this.client.snapshot?.water ?? 0, null);
  }

  private tryPlace(type: TurretType, x: number, y: number, keep: boolean): void {
    const snap = this.client.snapshot;
    if (!snap) return;
    if (!canPlaceClient(this.map, this.path, snap.turrets, x, y)) {
      this.overlays.toast("CAN'T BUILD HERE");
      return;
    }
    if (snap.water < TURRETS[type].cost) {
      this.overlays.toast("NOT ENOUGH WATER");
      return;
    }
    this.client.send({ type: "place", turretType: type, x, y });
    if (!keep) this.cancelPlacement();
  }

  private selectAt(x: number, y: number): void {
    const turrets = this.client.snapshot?.turrets ?? [];
    let best: TurretView | null = null;
    let bestD = TURRET_RADIUS * TURRET_RADIUS;
    for (const t of turrets) {
      const d = distSq(t.x, t.y, x, y);
      if (d <= bestD) {
        best = t;
        bestD = d;
      }
    }
    this.select(best ? best.id : null);
  }

  private select(id: number | null): void {
    this.ui.selectedId = id;
    const snap = this.client.snapshot;
    if (snap) {
      const t = this.selectedTurret(snap);
      this.panel.update(t, snap);
      this.sidebarLog.update(t);
    }
  }

  private startWave(): void {
    if (this.overlays.isMenuOpen()) return;
    this.client.send({ type: this.client.snapshot?.errorPause ? "resume" : "startWave" });
  }

  private editTurret(id: number): void {
    const t = this.client.snapshot?.turrets.find((x) => x.id === id);
    if (!t) return;
    this.market.close();
    void this.terminal.open(t);
  }

  private openMarket(): void {
    this.terminal.close();
    this.archive.close();
    this.market.open();
  }

  private openArchive(): void {
    this.market.close();
    this.archive.open();
  }

  private layout(): void {
    const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    const style = this.wrapper.style;
    style.transform = `scale(${s})`;
    style.left = `${(window.innerWidth - STAGE_W * s) / 2}px`;
    style.top = `${(window.innerHeight - STAGE_H * s) / 2}px`;
    this.renderer.setPixelScale((window.devicePixelRatio || 1) * s);
  }

  private loop = (): void => {
    const mouse = this.mouse;
    const snap = this.client.snapshot;
    if (this.placeType && mouse && snap) {
      this.ui.placement = { type: this.placeType, x: mouse.x, y: mouse.y, valid: canPlaceClient(this.map, this.path, snap.turrets, mouse.x, mouse.y) };
    } else {
      this.ui.placement = null;
    }
    this.renderer.render(this.client, this.ui, performance.now() / 1000);
    this.debug.onFrame(performance.now());
    requestAnimationFrame(this.loop);
  };
}

