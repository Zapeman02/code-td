import { Music } from "../audio/music";
import { Sfx, type SoundName } from "../audio/sfx";
import { GameClient } from "../game/client";
import { canPlaceClient } from "../game/placement";
import { ENDLESS, LEVELS, dailyLevel, turretChapter, introducesCamo, levelById, levelMap, newEnemies, nextLevel, practiceLevel, type LevelDef } from "../data/levels";
import { MAPS } from "../data/maps";
import { TURRETS, TURRET_RADIUS } from "../data/towers";
import { Renderer, type RenderUi } from "../render/renderer";
import { History } from "../save/history";
import { isLevelOpen, markSeen, recordCode, recordResult, ProgressStore, tierUnlocks, unlockTier, unlocksFor } from "../save/progress";
import { SaveStore, SettingsStore, type SoundLevels } from "../save/save";
import type { SaveState } from "../sim/save";
import type { LevelResult, WaveStats } from "../sim/world";
import { DEFAULT_CODE, ENEMY_TYPES, type TurretType } from "../shared/codes";
import { ENEMIES } from "../data/enemies";
import { angleTo, distSq } from "../sim/geometry";
import { Path } from "../sim/path";
import { EFFECT_KINDS, EFFECT_STRIDE, ENEMY_STRIDE, type LevelSetup, type PracticeConfig, type Snapshot, type Speed, type TurretView } from "../worker/protocol";
import { ApiManual } from "./apiManual";
import { Archive } from "./archive";
import { Controls } from "./controls";
import { DebugOverlay } from "./debugOverlay";
import { button, el } from "./dom";
import { HotkeyHelp } from "./hotkeyHelp";
import { Hud } from "./hud";
import { IntroCard, introKey, type Intro } from "./introCard";
import { LogStore } from "./logStore";
import { Overlays } from "./overlays";
import { PracticeDebugger } from "./practiceDebugger";
import { PracticeSetup } from "./practiceSetup";
import { SettingsPanel } from "./settingsPanel";
import { StatsPanel } from "./statsPanel";
import { recordWave, StatsStore, type PlayerStats } from "../save/stats";
import { BACKUP_EVERY, BackupStore, exportSave, importSave, saveFileName, storageAtRisk } from "../save/saveFile";
import { MirrorStorage } from "../save/mirrorStorage";
import { Shop } from "./shop";
import { SidebarLog } from "./sidebarLog";
import { Terminal } from "./terminal";
import { TurretPanel } from "./turretPanel";
import { Tutorial } from "./tutorial";
import { WaveReport } from "./waveReport";
import { Workshop } from "./workshop";
import { WorldMap } from "./worldMap";

const STAGE_W = 1280;
const STAGE_H = 720;
const BOSS = ENEMY_TYPES.indexOf("boss");
const FX_MUZZLE = EFFECT_KINDS.indexOf("muzzle");
const FX_EXPLOSION = EFFECT_KINDS.indexOf("explosion");
const FX_REWARD = EFFECT_KINDS.indexOf("reward");
const HOTKEYS: Record<string, TurretType> = { KeyQ: "gunner", KeyW: "cannon", KeyE: "sniper", KeyR: "cryo", KeyT: "missile", KeyY: "purifier", KeyU: "barricade", KeyI: "radar", KeyO: "spotter" };

export class App {
  private level: LevelDef = LEVELS[0];
  private map = MAPS[0];
  private path = new Path(this.map.path);
  private readonly client = new GameClient();
  private readonly logs = new LogStore();
  /** All saved data goes through here: it survives browsers that wipe storage while the tab is open. */
  private readonly storage = new MirrorStorage(window.localStorage);
  private readonly history = new History(this.storage);
  private readonly saves = new SaveStore(this.storage);
  private readonly progressStore = new ProgressStore(this.storage);
  private progress = this.progressStore.load();
  private readonly statsStore = new StatsStore(this.storage);
  private playerStats = this.statsStore.load();
  private readonly backupStore = new BackupStore(this.storage);
  /** The endless record celebration shows once per run. */
  private recordShown = false;
  /** A level is on screen: the menu pauses it instead of leaving it. */
  private inLevel = false;
  /** Pause state to restore when the menu's continue resumes a paused level; null when nothing is paused by the menu. */
  private resumePaused: boolean | null = null;
  private readonly settingsStore = new SettingsStore(this.storage);
  private settings = this.settingsStore.load();
  private pendingSave: SaveState | null = null;
  private readonly ui: RenderUi = { selectedId: null, placement: null, aim: null, showAllCones: false };
  private readonly wrapper = el("div", "scale");
  private readonly stage = el("div", "stage");
  private readonly canvas = el("canvas");
  private readonly renderer: Renderer;
  private readonly overlays: Overlays;
  private readonly hud: Hud;
  private readonly shop: Shop;
  private readonly sidebarLog: SidebarLog;
  private readonly controls: Controls;
  private readonly panel: TurretPanel;
  private readonly terminal: Terminal;
  private readonly worldMap: WorldMap;
  private readonly workshop: Workshop;
  private readonly practiceSetup: PracticeSetup;
  private readonly debugger: PracticeDebugger;
  private readonly intro: IntroCard;
  private readonly tutorial: Tutorial;
  private readonly manual: ApiManual;
  private readonly archive: Archive;
  private readonly debug: DebugOverlay;
  private readonly waveReport: WaveReport;
  private readonly hotkeys: HotkeyHelp;
  private placeType: TurretType | null = null;
  /** Turret being moved: the next map click picks its new spot. */
  private moveId: number | null = null;
  private aimId: number | null = null;
  private mouse: { x: number; y: number } | null = null;
  private resultShown = false;
  private pauseKey = "";
  private bossOnField = false;
  private readonly sfx = new Sfx();
  private readonly music = new Music();
  private readonly settingsPanel: SettingsPanel;
  private readonly statsPanel: StatsPanel;
  private lastHull: { levelId: string; hull: number } | null = null;
  private readonly overheated = new Set<number>();

  constructor(host: HTMLElement) {
    const stage = this.stage;
    this.canvas.id = "game";
    this.canvas.width = this.map.width;
    this.canvas.height = this.map.height;
    this.renderer = new Renderer(this.canvas, this.map);

    const sidebar = el("aside", "sidebar");
    const layer = el("div", "map-layer");
    stage.append(this.canvas, sidebar, layer);
    this.wrapper.append(stage);
    host.append(this.wrapper);

    sidebar.append(button("☰", "btn-menu", () => this.openMenu(), "btn small menu-btn"));
    this.hud = new Hud(sidebar);
    this.hud.setBest(this.playerStats.endlessBest);
    this.shop = new Shop(sidebar, (type) => this.pickType(type));
    const links = el("div", "side-links");
    links.append(button("SCRIPT HISTORY", "btn-archive", () => this.openArchive(), "btn small"), button("MANUAL", "btn-manual", () => this.manual.open(), "btn small"));
    sidebar.append(links);
    this.sidebarLog = new SidebarLog(sidebar, this.logs);
    this.debugger = new PracticeDebugger(sidebar, this.logs, {
      setPaused: (paused) => this.client.send({ type: "setPaused", paused }),
      step: () => this.client.send({ type: "stepTick" }),
      inspect: (id) => this.client.inspect(id),
      setup: () => this.openPractice(),
    });
    this.controls = new Controls(sidebar, {
      setSpeed: (speed) => this.setSpeed(speed),
      setAuto: (on) => this.client.send({ type: "setAutoStart", on }),
      startWave: () => this.startWave(),
      hotkeys: () => this.hotkeys.toggle(),
    });

    this.overlays = new Overlays(stage, {
      play: () => this.openWorldMap(),
      continueGame: () => this.continueGame(),
      retry: () => this.startLevel(this.level),
      nextLevel: () => {
        const next = nextLevel(this.level.id);
        if (next) this.startLevel(next);
      },
      worldMap: () => this.openWorldMap(),
      tutorial: () => this.startTutorial(),
      settings: () => this.settingsPanel.open(),
      stats: () => this.statsPanel.open(this.playerStats, this.progress),
      exportSave: () => this.exportSave(),
      importSave: (text) => this.importSave(text),
    });
    this.statsPanel = new StatsPanel(stage);
    this.settingsPanel = new SettingsPanel(stage, {
      setSound: (sound) => {
        this.applySound(sound);
        this.settings = { ...this.settings, sound };
        this.settingsStore.write(this.settings);
      },
      exportSave: () => this.exportSave(),
      importSave: (text) => this.importSave(text),
    });
    this.settingsPanel.set(this.settings.sound);
    this.applySound(this.settings.sound);
    stage.addEventListener("click", (ev) => {
      if (ev.target instanceof Element && ev.target.closest("button")) this.sfx.play("click", 0.6);
    });
    this.worldMap = new WorldMap(stage, {
      play: (level) => this.startLevel(level),
      endless: () => this.startLevel(ENDLESS),
      daily: () => this.startLevel(dailyLevel()),
      tutorial: () => this.startTutorial(),
      workshop: () => {
        this.worldMap.close();
        this.workshop.open(this.progress);
      },
      practice: () => this.openPractice(),
      menu: () => {
        this.worldMap.close();
        this.showMenu();
      },
    });
    this.workshop = new Workshop(stage, {
      unlock: (type, path) => {
        this.progress = unlockTier(this.progress, type, path);
        this.progressStore.write(this.progress);
        this.workshop.render(this.progress);
      },
      back: () => this.openWorldMap(),
    });
    this.practiceSetup = new PracticeSetup(stage, {
      start: (config) => this.startPractice(config),
      back: () => this.openWorldMap(),
    });
    this.intro = new IntroCard(stage);
    this.panel = new TurretPanel(layer, {
      close: () => this.select(null),
      upgrade: (id, path) => this.client.send({ type: "upgrade", id, path }),
      upgradeCpu: (id) => this.client.send({ type: "upgradeCpu", id }),
      upgradeCooling: (id) => this.client.send({ type: "upgradeCooling", id }),
      move: (id) => this.startMove(id),
      aim: (id) => this.startAim(id),
      edit: (id) => this.editTurret(id),
      sell: (id) => {
        this.client.send({ type: "sell", id });
        this.select(null);
      },
    });
    this.terminal = new Terminal(layer, this.client, this.history, {
      toast: (t) => this.overlays.toast(t),
      close: () => this.terminal.close(),
      openManual: (id) => this.manual.open(id),
      openHistory: () => this.openArchive(),
    });
    this.archive = new Archive(layer, this.history, this.terminal, {
      close: () => this.archive.close(),
      loaded: () => {
        this.archive.close();
        this.overlays.toast("SCRIPT LOADED");
      },
    });

    this.manual = new ApiManual(stage, {
      close: () => this.manual.close(),
      canInsert: () => this.terminal.canInsert(),
      insert: (code) => this.terminal.insert(code),
    });

    this.debug = new DebugOverlay(layer);
    this.waveReport = new WaveReport(layer);
    this.hotkeys = new HotkeyHelp(layer);
    this.tutorial = new Tutorial(stage, {
      snapshot: () => this.client.snapshot,
      placeType: () => this.placeType,
      selectedId: () => this.ui.selectedId,
      terminalOpen: () => this.terminal.isOpen(),
      busy: () => this.intro.isOpen() || this.resultShown || this.worldMap.isOpen() || this.workshop.isOpen() || this.practiceSetup.isOpen() || this.overlays.isMenuOpen() || this.manual.isOpen(),
    });
    this.bindClient();
    this.bindInput();
    window.addEventListener("resize", () => this.layout());
    window.addEventListener("pagehide", () => {
      this.client.dispose();
      this.sfx.dispose();
      this.music.dispose();
    });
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
      this.openWorldMap();
      if (!this.progressStore.exists()) this.welcome();
      const devLevel = import.meta.env.DEV ? levelById(new URLSearchParams(window.location.search).get("level") ?? "") : undefined;
      if (devLevel) this.startLevel(devLevel);
    };
    this.client.onSave = (s) => this.saves.write(s);
    this.client.onDeployed = (id, source) => {
      this.sfx.play("deploy");
      this.rememberCode(id, source);
      this.saveStats({ ...this.playerStats, deploys: this.playerStats.deploys + 1 });
    };
    this.client.onFatal = (message) => this.overlays.showFatal(message);
    this.client.onEffects = (effects) => {
      this.renderer.addEffects(effects);
      this.playEffects(effects);
    };
    this.client.onLogs = (lines) => this.logs.push(lines);
    this.client.onCommandResult = (r) => {
      if (!r.ok) this.overlays.toast(r.error ?? "COMMAND FAILED");
      else if (r.command === "place") this.sfx.play("place");
      else if (r.command === "sell") this.sfx.play("sell");
    };
    this.client.onEvents = (events) => {
      for (const e of events) {
        if (e.type === "waveStart") {
          this.overlays.toast(`WAVE ${e.wave} INCOMING`);
          this.waveReport.hide();
        } else if (e.type === "waveEnd") {
          this.overlays.toast(`WAVE ${e.wave} CLEARED`);
          this.sfx.play("cleared");
          this.waveReport.show(e.wave, e.stats);
          this.onWaveStats(e.wave, e.stats);
        }
        else if (e.type === "gameOver") {
          window.setTimeout(() => this.sfx.play("lose", 0.3), 300);
          this.saveStats({ ...this.playerStats, defeats: this.playerStats.defeats + 1 });
          this.showResult(() => this.overlays.showGameOver(e.wave));
        }
        else if (e.type === "win") this.showResult(() => this.levelCleared(e.result));
      }
    };
    this.client.onSnapshot = () => {
      const snap = this.client.snapshot;
      if (snap) {
        this.debug.onSnapshot(snap);
        this.applySnapshot(snap);
        this.checkBoss();
      }
    };
  }

  private saveStats(stats: PlayerStats): void {
    this.playerStats = stats;
    this.statsStore.write(stats);
    this.hud.setBest(stats.endlessBest);
  }

  /** Adds the wave to lifetime stats; passing the endless record pauses for a celebration. */
  private onWaveStats(wave: number, stats: WaveStats): void {
    const endless = this.level.id === ENDLESS.id;
    const previous = this.playerStats.endlessBest;
    this.saveStats(recordWave(this.playerStats, wave, stats, endless));
    if (!endless || previous === 0 || wave <= previous || this.recordShown) return;
    this.recordShown = true;
    this.client.send({ type: "setPaused", paused: true });
    this.waveReport.hide();
    this.sfx.play("cleared");
    this.overlays.showHighScore(wave, previous, () => this.client.send({ type: "setPaused", paused: false }));
  }

  private welcome(): void {
    const begin = (): void => this.progressStore.write(this.progress);
    this.overlays.showWelcome({
      tutorial: () => {
        begin();
        this.startTutorial();
      },
      skip: begin,
    });
  }

  private exportSave(): void {
    this.backupStore.write({ ...this.backupStore.load(), clears: 0 });
    const link = el("a");
    link.href = URL.createObjectURL(new Blob([exportSave(this.storage)], { type: "application/json" }));
    link.download = saveFileName();
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  private importSave(text: string): void {
    if (!window.confirm("Replace all progress, scripts and stats with this save file?")) return;
    this.client.onSave = undefined;
    const error = importSave(window.localStorage, text);
    if (error) {
      this.client.onSave = (s) => this.saves.write(s);
      this.overlays.toast(error.toUpperCase());
      return;
    }
    window.location.reload();
  }

  private showMenu(): void {
    this.pendingSave = this.saves.load();
    const level = this.pendingSave ? levelById(this.pendingSave.levelId) : undefined;
    this.overlays.showMenu(this.pendingSave && level ? { levelName: level.name, wave: this.pendingSave.wave } : null);
  }

  private openMenu(): void {
    const snap = this.client.snapshot;
    if (this.inLevel && !this.resultShown && snap) {
      this.resumePaused = snap.paused;
      this.client.send({ type: "setPaused", paused: true });
      this.music.setInGame(false);
      this.overlays.showMenu({ levelName: this.level.name, wave: snap.phase === "wave" ? snap.wave - 1 : snap.wave }, true);
      return;
    }
    this.closeAll();
    this.music.setInGame(false);
    this.showMenu();
  }

  private openWorldMap(): void {
    this.inLevel = false;
    this.resumePaused = null;
    this.closeAll();
    this.workshop.close();
    this.practiceSetup.close();
    this.music.setInGame(false);
    this.worldMap.open(this.progress, LEVELS.includes(this.level) ? this.level : undefined, this.playerStats.endlessBest);
  }

  private openPractice(): void {
    this.inLevel = false;
    this.resumePaused = null;
    this.closeAll();
    this.worldMap.close();
    this.practiceSetup.open();
  }

  private startPractice(config: PracticeConfig): void {
    const level = practiceLevel(config.enemies);
    this.enterLevel(level);
    const unlocks = LEVELS.filter((l) => isLevelOpen(this.progress, l)).flatMap((l) => l.introduces);
    this.client.startPractice(config, { ...this.setup(level), unlocks });
  }

  private startTutorial(): void {
    this.startLevel(LEVELS[0]);
    this.tutorial.start();
  }

  private closeAll(): void {
    this.tutorial.stop();
    this.terminal.close();
    this.archive.close();
    this.manual.close();
    this.intro.close();
    this.overlays.hideResults();
    this.waveReport.hide();
    this.select(null);
    this.cancelPlacement();
  }

  private setup(level: LevelDef): LevelSetup {
    return { unlocks: unlocksFor(this.progress, level), starterCode: this.progress.codeByType, tierUnlocks: tierUnlocks(this.progress) };
  }

  private enterLevel(level: LevelDef): void {
    this.level = level;
    this.map = levelMap(level);
    this.path = new Path(this.map.path);
    this.renderer.setMap(this.map);
    this.resultShown = false;
    this.recordShown = false;
    this.inLevel = true;
    this.resumePaused = null;
    this.closeAll();
    this.worldMap.close();
    this.workshop.close();
    this.practiceSetup.close();
    this.music.setInGame(true);
    this.applySettings();
  }

  private startLevel(level: LevelDef): void {
    this.enterLevel(level);
    this.client.startLevel(level.id, this.setup(level));
    this.showIntros(level);
  }

  private continueGame(): void {
    if (this.resumePaused !== null) {
      this.client.send({ type: "setPaused", paused: this.resumePaused });
      this.resumePaused = null;
      this.music.setInGame(true);
      return;
    }
    const save = this.pendingSave;
    const level = save ? levelById(save.levelId) : undefined;
    if (!save || !level) {
      this.openWorldMap();
      return;
    }
    this.enterLevel(level);
    this.client.load(save, this.setup(level));
  }

  private showIntros(level: LevelDef): void {
    const items: Intro[] = [
      ...newEnemies(level).filter((t) => t !== "basic").map((type): Intro => ({ kind: "enemy", type })),
      ...(introducesCamo(level) ? [{ kind: "camo" } as const] : []),
      ...level.introduces.map((key): Intro => ({ kind: "unlock", key })),
    ].filter((i) => !this.progress.seen.includes(introKey(i)));
    if (items.length === 0) return;
    this.intro.show(items, () => {
      this.progress = markSeen(this.progress, items.map(introKey));
      this.progressStore.write(this.progress);
    });
  }

  private levelCleared(result: LevelResult): void {
    this.progress = recordResult(this.progress, result);
    this.progressStore.write(this.progress);
    const types = new Set(this.client.snapshot?.turrets.map((t) => t.type));
    for (const type of types) {
      const code = this.progress.codeByType[type];
      if (code) this.history.commit(code, { kind: "clear", type, levelId: result.levelId, stars: result.stars });
    }
    const backup = this.backupStore.load();
    const clears = backup.clears + 1;
    const warn = !backup.safariWarned && storageAtRisk(navigator.userAgent, window.self !== window.top);
    this.backupStore.write({ clears, safariWarned: backup.safariWarned || warn });
    this.overlays.showLevelComplete(this.level, result, nextLevel(this.level.id) !== undefined, !warn && clears >= BACKUP_EVERY);
    if (warn) this.overlays.showStorageWarning();
  }

  private rememberCode(id: number, source: string): void {
    const t = this.client.snapshot?.turrets.find((x) => x.id === id);
    if (!t || source === DEFAULT_CODE) return;
    this.progress = recordCode(this.progress, t.type, source);
    this.progressStore.write(this.progress);
    this.history.commit(source, { kind: "deploy", type: t.type, levelId: this.level.id });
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
    this.shop.setUnlocks(new Set(snap.unlocks));
    this.shop.update(snap.water, this.placeType);
    this.sidebarLog.update(selected);
    this.stage.classList.toggle("practice", snap.practice);
    if (snap.practice) this.debugger.update(snap, selected ?? snap.turrets[0] ?? null);
    this.controls.update(snap);
    this.panel.update(selected, snap);
    this.terminal.update(snap);
    this.manual.setUnlocks(new Set(snap.unlocks));
    if (this.archive.isOpen()) this.archive.refreshButtons();
    this.onErrorPause(snap);
    this.playLeaks(snap);
    this.playOverheat(snap);
  }

  private checkBoss(): void {
    const buf = this.client.enemies;
    let boss = false;
    for (let i = 0; i < buf.length && !boss; i += ENEMY_STRIDE) boss = buf[i] === BOSS;
    if (boss && !this.bossOnField) this.sfx.play("boss");
    if (boss && !this.bossOnField) this.overlays.banner(`${ENEMIES.boss.name.toUpperCase()} INCOMING`, ENEMIES.boss.description.toUpperCase());
    this.bossOnField = boss;
  }

  private applySound(s: SoundLevels): void {
    this.sfx.setVolume(s.master * s.sfx, s.muted);
    this.music.setVolume(s.master * s.music, s.muted);
  }

  /** Shots by turret type, explosions, kills and water from the effect stream. */
  private playEffects(effects: Float32Array): void {
    const turrets = this.client.snapshot?.turrets ?? [];
    for (let i = 0; i + EFFECT_STRIDE <= effects.length; i += EFFECT_STRIDE) {
      const kind = effects[i];
      if (kind === FX_MUZZLE) {
        const x = effects[i + 1];
        const y = effects[i + 2];
        const t = turrets.find((v) => Math.fround(v.x) === x && Math.fround(v.y) === y);
        if (t) this.sfx.play(t.type satisfies SoundName, 0.7);
      } else if (kind === FX_EXPLOSION) this.sfx.play("explosion", 0.3);
      else if (kind === FX_REWARD && effects[i + 4] === 1) this.sfx.play("water", 0.4);
      else if (kind === FX_REWARD) {
        this.sfx.play("kill");
        this.sfx.play("water", 0.7);
      }
    }
  }

  private playOverheat(snap: Snapshot): void {
    const now = new Set<number>();
    for (const t of snap.turrets) if (t.state === "overheat") now.add(t.id);
    for (const id of now) if (!this.overheated.has(id)) this.sfx.play("overheat");
    this.overheated.clear();
    for (const id of now) this.overheated.add(id);
  }

  private playLeaks(snap: Snapshot): void {
    const last = this.lastHull;
    if (last && last.levelId === snap.levelId && snap.hull < last.hull) this.sfx.play("leak");
    this.lastHull = { levelId: snap.levelId, hull: snap.hull };
  }

  private onErrorPause(snap: Snapshot): void {
    const p = snap.errorPause;
    const key = p ? `${snap.wave}:${p.turretId}:${p.text}` : "";
    if (key === this.pauseKey) return;
    this.pauseKey = key;
    if (!p) return;
    this.sfx.play("error");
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
      if (this.aimId !== null) this.aimAt(this.aimId, p.x, p.y);
      else if (this.moveId !== null) this.tryMove(this.moveId, p.x, p.y);
      else if (this.placeType) this.tryPlace(this.placeType, p.x, p.y, ev.shiftKey);
      else this.selectAt(p.x, p.y);
    });
    window.addEventListener("keydown", (ev) => this.onKey(ev));
  }

  private onKey(ev: KeyboardEvent): void {
    if (ev.defaultPrevented) return;
    if (ev.key === "Escape") {
      if (this.settingsPanel.isOpen()) this.settingsPanel.close();
      else if (this.manual.isOpen()) this.manual.close();
      else if (this.archive.isOpen()) this.archive.close();
      else if (this.terminal.isOpen()) this.terminal.close();
      else if (this.hotkeys.isOpen()) this.hotkeys.close();
      else if (this.placeType || this.moveId !== null || this.aimId !== null) this.cancelPlacement();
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
    else if (ev.code === "KeyS") {
      this.settingsPanel.toggleMute();
      this.overlays.toast(this.settingsPanel.isMuted() ? "SOUND OFF" : "SOUND ON");
    }
    else if (ev.key === "?") this.hotkeys.toggle();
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
    return (
      this.overlays.isMenuOpen() ||
      this.worldMap.isOpen() ||
      this.workshop.isOpen() ||
      this.practiceSetup.isOpen() ||
      this.intro.isOpen() ||
      this.terminal.isOpen() ||
      this.archive.isOpen() ||
      this.manual.isOpen()
    );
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
    const chapter = turretChapter(type);
    if (chapter === null) return;
    if (this.shop.isLocked(type) && !this.client.snapshot?.practice) {
      this.overlays.toast(`UNLOCKS IN AREA ${chapter}`);
      return;
    }
    if (water < TURRETS[type].cost) {
      this.overlays.toast("NOT ENOUGH WATER");
      return;
    }
    this.moveId = null;
    this.placeType = type;
    this.shop.update(water, type);
  }

  private startMove(id: number): void {
    this.placeType = null;
    this.moveId = id;
    this.shop.update(this.client.snapshot?.water ?? 0, null);
    this.overlays.toast("CLICK A NEW SPOT · RIGHT-CLICK TO CANCEL");
  }

  private startAim(id: number): void {
    this.placeType = null;
    this.moveId = null;
    this.aimId = id;
    this.shop.update(this.client.snapshot?.water ?? 0, null);
    this.overlays.toast("CLICK WHERE IT SHOULD LOOK · RIGHT-CLICK TO CANCEL");
  }

  private aimAt(id: number, x: number, y: number): void {
    const t = this.client.snapshot?.turrets.find((t) => t.id === id);
    if (t) this.client.send({ type: "aim", id, angle: angleTo(t.x, t.y, x, y) });
    this.cancelPlacement();
  }

  private tryMove(id: number, x: number, y: number): void {
    const snap = this.client.snapshot;
    if (!snap) return;
    if (!canPlaceClient(this.map, this.path, snap.turrets.filter((t) => t.id !== id), x, y)) {
      this.overlays.toast("CAN'T BUILD HERE");
      return;
    }
    this.client.send({ type: "move", id, x, y });
    this.cancelPlacement();
  }

  private cancelPlacement(): void {
    this.placeType = null;
    this.moveId = null;
    this.aimId = null;
    this.ui.placement = null;
    this.ui.aim = null;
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
    if (this.overlays.isMenuOpen() || this.worldMap.isOpen() || this.workshop.isOpen() || this.practiceSetup.isOpen() || this.intro.isOpen()) return;
    this.client.send({ type: this.client.snapshot?.errorPause ? "resume" : "startWave" });
  }

  private editTurret(id: number): void {
    const t = this.client.snapshot?.turrets.find((x) => x.id === id);
    if (!t) return;
    void this.terminal.open(t);
  }

  private openArchive(): void {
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
    const moving = this.moveId !== null ? snap?.turrets.find((t) => t.id === this.moveId) : undefined;
    const type = moving?.type ?? this.placeType;
    if (type && mouse && snap) {
      const others = moving ? snap.turrets.filter((t) => t !== moving) : snap.turrets;
      const angle = this.path.aimFrom(mouse.x, mouse.y);
      this.ui.placement = { type, x: mouse.x, y: mouse.y, angle, valid: canPlaceClient(this.map, this.path, others, mouse.x, mouse.y) };
    } else {
      this.ui.placement = null;
    }
    const aiming = this.aimId !== null ? snap?.turrets.find((t) => t.id === this.aimId) : undefined;
    this.ui.aim = aiming && mouse ? { id: aiming.id, angle: angleTo(aiming.x, aiming.y, mouse.x, mouse.y) } : null;
    this.renderer.render(this.client, this.ui, performance.now() / 1000);
    this.tutorial.update();
    this.debug.onFrame(performance.now());
    requestAnimationFrame(this.loop);
  };
}

