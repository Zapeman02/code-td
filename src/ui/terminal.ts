import { indentWithTab } from "@codemirror/commands";
import { python, pythonLanguage } from "@codemirror/lang-python";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { setDiagnostics, type Diagnostic } from "@codemirror/lint";
import { EditorState, Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { basicSetup, EditorView } from "codemirror";
import type { ValidationError } from "../brain/brain";
import { AMMO } from "../data/ammo";
import { API_ENTRIES, API_GROUP_TITLES, type ApiGroup } from "../data/apiDocs";
import { TURRETS } from "../data/towers";
import { UNLOCKS } from "../data/unlocks";
import type { Library } from "../save/library";
import type { GameClient } from "../game/client";
import type { Snapshot, TurretView } from "../worker/protocol";
import { createCompletions } from "./completions";
import { button, el, setDisabled, setText, toggleClass, turretName } from "./dom";

const DEBOUNCE_MS = 300;

const amberTheme = EditorView.theme(
  {
    "&": { backgroundColor: "#120c05", color: "#ffb547", height: "100%" },
    ".cm-scroller": { fontFamily: "Menlo, Consolas, monospace", fontSize: "13px", lineHeight: "1.6" },
    ".cm-content": { caretColor: "#ffb547", textShadow: "0 0 6px #ff9d2a66" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#ffb547" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": { backgroundColor: "#5a3d15" },
    ".cm-activeLine": { backgroundColor: "#1c1208" },
    ".cm-gutters": { backgroundColor: "#0f0a05", color: "#8a6026", border: "none" },
    ".cm-activeLineGutter": { backgroundColor: "#1c1208", color: "#b9843a" },
    "&.cm-focused": { outline: "none" },
    ".cm-tooltip": { backgroundColor: "#1c1208", color: "#ffb547", border: "1px solid #5a3d15" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "#5a3d15", color: "#ffd39a" },
    ".cm-diagnostic-error": { borderLeft: "3px solid #e0643a" },
    ".cm-lintRange-error": { backgroundImage: "none", textDecoration: "underline wavy #e0643a" },
  },
  { dark: true },
);

const amberHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword, tags.self, tags.bool, tags.null], color: "#ffd39a", fontWeight: "bold" },
  { tag: [tags.string, tags.special(tags.string)], color: "#e9c27a" },
  { tag: [tags.number, tags.integer, tags.float], color: "#ffcf7f" },
  { tag: [tags.comment, tags.lineComment], color: "#8a6026" },
]);

const WAVE_TEXT = "WAVE RUNNING — DEPLOYS ARE QUEUED UNTIL THE WAVE ENDS";

interface Validation {
  errors: ValidationError[];
  lines: number;
  cost: number;
}

type TerminalClient = Pick<GameClient, "validate" | "deploy" | "getCode">;

export class Terminal {
  readonly backdrop = el("div", "backdrop hidden");
  private readonly title = el("span");
  private readonly cpu = el("span");
  private readonly locked = el("div", "term-locked hidden", WAVE_TEXT);
  private readonly editorHost = el("div", "editor");
  private readonly reference = el("div", "reference");
  private readonly costText = el("span");
  private readonly status = el("span", "term-status");
  private readonly errors = el("div", "term-errors");
  private readonly saveRow = el("span", "save-row hidden");
  private readonly saveName = el("input", "save-name");
  private readonly saveOk: HTMLButtonElement;
  private archiveName = "";
  private readonly saveNames = el("datalist");
  private readonly archivePick = el("select", "term-archive");
  private readonly deployBtn: HTMLButtonElement;
  private readonly revertBtn: HTMLButtonElement;
  private readonly view: EditorView;

  private turret: TurretView | null = null;
  private deployed = "";
  private validation: Validation | null = null;
  private deployError = "";
  private water = 0;
  private waveRunning = false;
  private runtimeError = "";
  private unlockKey = "";
  private unlocks: readonly string[] = [];
  private reqId = 0;
  private timer = 0;
  private open_ = false;
  private readonly completions = createCompletions({ turretType: () => this.turret?.type ?? null, unlocks: () => this.unlocks });

  constructor(
    parent: HTMLElement,
    private readonly client: TerminalClient,
    private readonly library: Library,
    private readonly hooks: { toast(text: string): void; close(): void; openManual(entryId?: string): void },
  ) {
    const modal = el("div", "terminal");
    modal.dataset.testid = "terminal";
    const head = el("div", "term-head");
    const headRight = el("span", "term-head-right");
    this.archivePick.dataset.testid = "term-archive";
    this.archivePick.addEventListener("change", () => this.loadFromArchive());
    headRight.append(this.archivePick, this.cpu, button("X", "term-close", () => this.hooks.close(), "term-btn term-x"));
    head.append(this.title, headRight);

    this.editorHost.dataset.testid = "editor";
    const body = el("div", "term-body");
    const left = el("div", "term-left");
    left.append(this.locked, this.editorHost);
    body.append(left, this.reference);

    this.locked.dataset.testid = "term-locked";
    this.costText.dataset.testid = "term-cost";
    this.status.dataset.testid = "term-status";
    this.errors.dataset.testid = "term-errors";
    this.saveName.dataset.testid = "term-save-name";
    this.saveName.placeholder = "NEW NAME OR PICK ONE";
    this.saveName.maxLength = 40;
    this.saveNames.id = "term-archive-names";
    this.saveName.setAttribute("list", this.saveNames.id);
    this.saveName.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        this.saveToArchive();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        this.saveRow.classList.add("hidden");
      }
    });
    this.saveName.addEventListener("input", () => this.refreshSaveOk());
    this.saveOk = button("SAVE", "term-save-ok", () => this.saveToArchive(), "term-btn");
    this.saveRow.append(this.saveName, this.saveNames, this.saveOk);

    const info = el("div", "term-info");
    info.append(this.costText, this.status);
    const actions = el("div", "term-actions");
    this.revertBtn = button("REVERT", "term-revert", () => this.setDoc(this.deployed), "term-btn");
    this.deployBtn = button("DEPLOY", "term-deploy", () => void this.deploy(), "term-btn deploy");
    actions.append(
      button("CANCEL", "term-cancel", () => this.hooks.close(), "term-btn"),
      this.revertBtn,
      button("SAVE TO ARCHIVE", "term-save", () => this.toggleSave(), "term-btn"),
      this.saveRow,
      this.deployBtn,
    );
    const foot = el("div", "term-foot");
    foot.append(info, this.errors, actions);

    modal.append(head, body, foot, el("div", "crt"));
    this.backdrop.append(modal);
    parent.append(this.backdrop);

    this.view = new EditorView({ state: this.createState(""), parent: this.editorHost });
  }

  isOpen(): boolean {
    return this.open_;
  }

  canLoad(): boolean {
    return this.open_;
  }

  async open(turret: TurretView): Promise<void> {
    this.turret = turret;
    this.open_ = true;
    this.validation = null;
    this.deployError = "";
    this.unlockKey = "";
    this.saveRow.classList.add("hidden");
    this.archiveName = "";
    this.backdrop.classList.remove("hidden");
    setText(this.title, `${turretName(turret.type, turret.id)} :: ACTION.PY`);
    setText(this.cpu, `CPU ${turret.cpuBudget}`);
    this.renderReference(turret);
    this.renderArchivePick();
    const id = turret.id;
    const source = await this.client.getCode(id);
    if (!this.open_ || this.turret?.id !== id) return;
    this.deployed = source;
    this.setDoc(source);
    this.view.focus();
  }

  close(): void {
    this.open_ = false;
    this.turret = null;
    window.clearTimeout(this.timer);
    this.reqId++;
    this.backdrop.classList.add("hidden");
  }

  canInsert(): boolean {
    return this.canLoad();
  }

  insert(code: string): void {
    if (!this.canLoad()) return;
    const { from } = this.view.state.selection.main;
    const line = this.view.state.doc.lineAt(from);
    const indent = /^\s*/.exec(line.text)?.[0] ?? "";
    const text = code.startsWith("def ") ? code : code.split("\n").join(`\n${indent}`);
    this.view.dispatch(this.view.state.replaceSelection(text));
    this.view.focus();
  }

  load(source: string, archiveName = ""): void {
    if (!this.canLoad()) return;
    this.archiveName = archiveName;
    this.setDoc(source);
  }

  update(snap: Snapshot): void {
    this.water = snap.water;
    this.waveRunning = snap.phase !== "build" && !snap.errorPause;
    this.unlocks = snap.unlocks;
    if (!this.open_) return;
    const pause = snap.errorPause;
    this.runtimeError = pause && pause.turretId === this.turret?.id ? pause.text : "";
    const view = snap.turrets.find((t) => t.id === this.turret?.id);
    if (view) {
      if (this.turret?.queued && !view.queued) void this.reloadDeployed(view.id);
      this.turret = view;
      setText(this.cpu, `CPU ${view.cpuBudget}`);
      const key = snap.unlocks.join(",");
      if (key !== this.unlockKey) {
        this.unlockKey = key;
        this.renderReference(view);
      }
    }
    this.syncBanner();
    this.refresh();
  }

  private async reloadDeployed(id: number): Promise<void> {
    const source = await this.client.getCode(id);
    if (!this.open_ || this.turret?.id !== id) return;
    this.deployed = source;
    this.refresh();
  }

  private createState(doc: string): EditorState {
    return EditorState.create({
      doc,
      extensions: [
        basicSetup,
        python(),
        pythonLanguage.data.of({ autocomplete: this.completions }),
        indentUnit.of("    "),
        Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => { void this.deploy(); return true; } }, indentWithTab])),
        amberTheme,
        syntaxHighlighting(amberHighlight),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) this.onDocChanged();
        }),
      ],
    });
  }

  private syncBanner(): void {
    setText(this.locked, this.runtimeError ? `RUNTIME ERROR: ${this.runtimeError} — FIX, DEPLOY, THEN RESUME` : WAVE_TEXT);
    toggleClass(this.locked, "hidden", !this.waveRunning && !this.runtimeError);
  }

  private get source(): string {
    return this.view.state.doc.toString();
  }

  private setDoc(source: string): void {
    this.view.setState(this.createState(source));
    this.onDocChanged(0);
  }

  private onDocChanged(delay = DEBOUNCE_MS): void {
    this.validation = null;
    this.deployError = "";
    this.reqId++;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.runValidation(), delay);
    this.refresh();
  }

  private async runValidation(): Promise<void> {
    const id = ++this.reqId;
    const source = this.source;
    const result = await this.client.validate(source);
    if (id !== this.reqId || !this.open_) return;
    this.validation = result;
    const doc = this.view.state.doc;
    const diagnostics: Diagnostic[] = result.errors.map((e) => {
      const line = doc.line(Math.min(Math.max(e.line, 1), doc.lines));
      return { from: line.from, to: Math.max(line.to, Math.min(line.from + 1, doc.length)), severity: "error", message: e.message };
    });
    this.view.dispatch(setDiagnostics(this.view.state, diagnostics));
    this.renderErrors(result.errors);
    this.refresh();
  }

  private renderErrors(errors: readonly ValidationError[]): void {
    this.errors.replaceChildren(
      ...errors.map((e) => {
        const item = el("div", "term-error", `line ${e.line}: ${e.message}`);
        item.addEventListener("click", () => {
          const doc = this.view.state.doc;
          const line = doc.line(Math.min(Math.max(e.line, 1), doc.lines));
          this.view.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
          this.view.focus();
        });
        return item;
      }),
    );
  }

  private refresh(): void {
    const v = this.validation;
    const same = this.source === this.deployed;
    if (this.deployError) setText(this.status, this.deployError);
    else if (!v) setText(this.status, "CHECKING");
    else if (v.errors.length > 0) setText(this.status, v.errors.length === 1 ? "1 ERROR" : `${v.errors.length} ERRORS`);
    else setText(this.status, "READY");
    toggleClass(this.status, "bad", this.deployError !== "" || (v?.errors.length ?? 0) > 0);
    setText(this.costText, v ? `${v.lines} LINES · COST ${v.cost} WATER` : "— LINES · COST — WATER");
    if (!v && this.errors.childElementCount > 0 && !this.deployError) this.errors.replaceChildren();
    setText(this.deployBtn, same ? (this.turret?.queued ? "QUEUED" : "DEPLOYED") : this.waveRunning ? "QUEUE DEPLOY" : "DEPLOY");
    setDisabled(this.revertBtn, same);
    const blocked = !v || v.errors.length > 0 || same || (!this.waveRunning && v.cost > this.water);
    setDisabled(this.deployBtn, blocked);
  }

  private async deploy(): Promise<void> {
    if (!this.turret || this.deployBtn.disabled) return;
    const source = this.source;
    const cost = this.validation?.cost ?? 0;
    const queued = this.waveRunning;
    const res = await this.client.deploy(this.turret.id, source);
    if (!this.open_) return;
    if (res.ok) {
      this.deployed = source;
      this.deployError = "";
      this.hooks.toast(queued ? "QUEUED · DEPLOYS WHEN THE WAVE ENDS" : `DEPLOYED · -${cost} WATER`);
    } else {
      this.deployError = res.error ?? "DEPLOY FAILED";
    }
    this.refresh();
  }

  private toggleSave(): void {
    this.saveRow.classList.toggle("hidden");
    if (this.saveRow.classList.contains("hidden")) return;
    this.saveNames.replaceChildren(...this.library.list().map((s) => el("option", undefined, s.name)));
    this.saveName.value = this.archiveName;
    this.refreshSaveOk();
    this.saveName.focus();
    this.saveName.select();
  }

  private nameTaken(name: string): boolean {
    return this.library.list().some((s) => s.name === name);
  }

  private refreshSaveOk(): void {
    setText(this.saveOk, this.nameTaken(this.saveName.value.trim()) ? "OVERWRITE" : "SAVE");
  }

  private renderArchivePick(): void {
    const items = this.library.list();
    const placeholder = el("option", undefined, items.length ? "LOAD FROM ARCHIVE…" : "ARCHIVE EMPTY");
    placeholder.value = "";
    this.archivePick.replaceChildren(placeholder, ...items.map((s) => el("option", undefined, s.name)));
    this.archivePick.value = "";
  }

  private loadFromArchive(): void {
    const name = this.archivePick.value;
    this.archivePick.value = "";
    const item = this.library.list().find((s) => s.name === name);
    if (item) this.load(item.source, item.name);
  }

  private saveToArchive(): void {
    const name = this.saveName.value.trim();
    if (!name) return;
    const overwrite = this.nameTaken(name);
    this.library.save(name, this.source);
    this.archiveName = name;
    this.renderArchivePick();
    this.saveName.value = "";
    this.saveRow.classList.add("hidden");
    this.hooks.toast(overwrite ? `OVERWROTE "${name}"` : "SAVED TO ARCHIVE");
  }

  private renderReference(turret: TurretView): void {
    const def = TURRETS[turret.type];
    const owned = new Set(this.unlocks);
    const list = el("div", "ref-scroll");
    const groups = Object.keys(API_GROUP_TITLES) as ApiGroup[];
    for (const group of groups) {
      const entries = API_ENTRIES.filter((e) => e.group === group && (!e.unlock || owned.has(e.unlock)));
      if (entries.length === 0) continue;
      list.append(el("div", "ref-title", API_GROUP_TITLES[group].toUpperCase()));
      for (const e of entries) {
        const item = button("", `ref-${e.id}`, () => this.hooks.openManual(e.id), "ref-item");
        item.append(el("span", "ref-label", e.label), el("span", "ref-sum", e.summary));
        list.append(item);
      }
    }
    const ammo = el("div", "ref-section");
    ammo.append(el("div", "ref-title", `AMMO · ${def.name.toUpperCase()}`), ...def.ammo.map((a) => el("code", "ref-line", `${a} · ${AMMO[a].cost === 0 ? "free" : `${AMMO[a].cost} water`}`)));
    list.append(ammo);

    const locked = UNLOCKS.filter((u) => !owned.has(u.key)).length;
    const foot = el("div", "ref-foot");
    if (locked > 0) foot.append(el("div", "ref-note", `+${locked} locked in API Black Market`));
    foot.append(button("MORE INFO", "btn-more-info", () => this.hooks.openManual(), "term-btn"));
    this.reference.replaceChildren(el("div", "ref-head", "API"), list, foot);
  }
}
