import {
  API_ENTRIES,
  API_GROUP_TITLES,
  LIMIT_DOCS,
  BLUEPRINTS,
  SCAN_MODE_DOCS,
  TRAIT_DOCS,
  type ApiEntry,
  type ApiGroup,
} from "../data/apiDocs";
import { AMMO } from "../data/ammo";
import { TURRETS } from "../data/towers";
import { levelIntroducing } from "../data/levels";
import { UNLOCKS } from "../data/unlocks";
import { AMMO_TYPES, TURRET_TYPES, type UnlockKey } from "../shared/codes";
import { ApiDiagram } from "./apiDiagram";
import { button, el } from "./dom";
import { scanModeArt } from "./scanModeArt";
import { padlockIcon } from "./svg";

export interface ManualHooks {
  close(): void;
  canInsert(): boolean;
  insert(code: string): void;
}

const NAV: readonly { key: string; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "scan-modes", label: "Scan modes" },
  { key: "actions", label: "Actions" },
  { key: "helpers", label: "Helpers" },
  { key: "turret", label: "Turret" },
  { key: "enemy", label: "Enemy" },
  { key: "builtins", label: "Built-ins" },
  { key: "ammo", label: "Ammo" },
  { key: "traits", label: "Traits" },
  { key: "blueprints", label: "Blueprints" },
  { key: "limits", label: "Limits" },
];

const SECTION_GROUPS: Record<string, readonly ApiGroup[]> = {
  actions: ["entry", "actions"],
  helpers: ["helpers"],
  turret: ["turret"],
  enemy: ["enemy"],
  builtins: ["builtins"],
};

const unlockDef = (key: UnlockKey) => UNLOCKS.find((u) => u.key === key);

export class ApiManual {
  readonly backdrop = el("div", "manual-backdrop hidden");
  private readonly content = el("div", "manual-content");
  private readonly sections = new Map<string, HTMLElement>();
  private readonly navButtons = new Map<string, HTMLButtonElement>();
  private readonly cards = new Map<string, HTMLElement>();
  private readonly entryLocks = new Map<string, { entry: ApiEntry; slot: HTMLElement }>();
  private readonly chips: { node: HTMLElement; key: UnlockKey; label: string }[] = [];
  private readonly insertButtons: HTMLButtonElement[] = [];
  private readonly diagram: ApiDiagram;
  private unlocks: ReadonlySet<UnlockKey> = new Set();
  private unlockKey = "";

  constructor(parent: HTMLElement, private readonly hooks: ManualHooks) {
    this.diagram = new ApiDiagram((id) => this.scrollToEntry(id));
    const modal = el("div", "manual");
    modal.dataset.testid = "manual";
    const head = el("div", "manual-head");
    head.append(el("div", "modal-title", "API MANUAL"), button("CLOSE", "manual-close", () => this.hooks.close(), "btn small"));

    const nav = el("nav", "manual-nav");
    for (const n of NAV) {
      const b = button(n.label, `manual-nav-${n.key}`, () => this.scrollToSection(n.key), "manual-nav-btn");
      this.navButtons.set(n.key, b);
      nav.append(b);
    }
    this.content.addEventListener("scroll", () => this.markSection());

    this.buildSections();
    const body = el("div", "manual-body");
    body.append(nav, this.content);
    modal.append(head, body);
    this.backdrop.append(modal);
    parent.append(this.backdrop);
    this.refreshLocks();
  }

  isOpen(): boolean {
    return !this.backdrop.classList.contains("hidden");
  }

  open(entryId?: string): void {
    this.backdrop.classList.remove("hidden");
    const canInsert = this.hooks.canInsert();
    for (const b of this.insertButtons) b.classList.toggle("hidden", !canInsert);
    if (entryId && this.cards.has(entryId)) this.scrollToEntry(entryId);
    else this.content.scrollTop = 0;
    this.markSection();
  }

  /** Highlights the chapter at the top of the view; at the very bottom, the last one. */
  private markSection(): void {
    const top = this.content.getBoundingClientRect().top + 40;
    const atEnd = this.content.scrollTop + this.content.clientHeight >= this.content.scrollHeight - 2;
    let current = NAV[0].key;
    for (const n of NAV) {
      const s = this.sections.get(n.key);
      if (s && (s.getBoundingClientRect().top <= top || atEnd)) current = n.key;
    }
    for (const [key, b] of this.navButtons) b.classList.toggle("active", key === current);
  }

  close(): void {
    this.backdrop.classList.add("hidden");
  }

  setUnlocks(unlocks: ReadonlySet<UnlockKey>): void {
    const key = [...unlocks].sort().join(",");
    if (key === this.unlockKey) return;
    this.unlockKey = key;
    this.unlocks = unlocks;
    this.refreshLocks();
  }

  private locked(entry: ApiEntry): boolean {
    return !!entry.unlock && !this.unlocks.has(entry.unlock);
  }

  private refreshLocks(): void {
    this.diagram.render(this.unlocks);
    for (const [id, { entry, slot }] of this.entryLocks) {
      const locked = this.locked(entry);
      this.cards.get(id)?.classList.toggle("locked", locked);
      slot.replaceChildren();
      const def = entry.unlock ? unlockDef(entry.unlock) : undefined;
      if (!locked || !def) continue;
      slot.append(
        padlockIcon(14),
        el("span", "lock-text", `LOCKED · ${def.name.toUpperCase()} · UNLOCKS IN ${(levelIntroducing(def.key)?.name ?? "A LATER LEVEL").toUpperCase()}`),
      );
    }
    for (const c of this.chips) {
      const owned = this.unlocks.has(c.key);
      c.node.classList.toggle("owned", owned);
      c.node.replaceChildren(...(owned ? [] : [padlockIcon(10)]), c.label);
    }
  }

  private scrollToSection(key: string): void {
    this.sections.get(key)?.scrollIntoView({ block: "start" });
  }

  private scrollToEntry(id: string): void {
    const card = this.cards.get(id);
    if (!card) return;
    card.scrollIntoView({ block: "start" });
    card.classList.remove("flash");
    void card.offsetWidth;
    card.classList.add("flash");
    window.setTimeout(() => card.classList.remove("flash"), 1000);
  }

  private buildSections(): void {
    const section = (key: string, title: string): HTMLElement => {
      const s = el("section", "man-section");
      s.id = `manual-sec-${key}`;
      s.append(el("h2", "man-title", title));
      this.sections.set(key, s);
      this.content.append(s);
      return s;
    };
    const label = (key: string): string => NAV.find((n) => n.key === key)?.label ?? key;

    const overview = section("overview", label("overview"));
    overview.append(this.diagram.root, el("p", "man-note", "Your function gets the turret and the visible enemies, and returns one action."));

    const scanModes = section("scan-modes", label("scan-modes"));
    const row = el("div", "scan-row");
    for (const doc of SCAN_MODE_DOCS) {
      const card = el("div", "scan-card");
      card.dataset.testid = `scan-mode-${doc.mode}`;
      card.append(el("div", "scan-name", doc.mode), scanModeArt(doc.mode), el("p", "man-desc", doc.summary), this.codeBlock(doc.example));
      row.append(card);
    }
    scanModes.append(row);

    for (const [key, groups] of Object.entries(SECTION_GROUPS)) {
      const s = section(key, label(key));
      for (const group of groups) {
        if (groups.length > 1) s.append(el("h3", "man-sub", API_GROUP_TITLES[group]));
        for (const entry of API_ENTRIES.filter((e) => e.group === group)) s.append(this.entryCard(entry));
      }
    }

    section("ammo", label("ammo")).append(this.ammoTable());
    section("traits", label("traits")).append(
      this.table(["TRAIT", "EFFECT", "COUNTER"], TRAIT_DOCS.map((t) => [el("code", "man-code-inline", t.trait), t.effect, t.counter])),
    );

    const blueprints = section("blueprints", label("blueprints"));
    for (const r of BLUEPRINTS) {
      const card = el("div", "entry-card");
      const needs = el("div", "needs");
      needs.append(el("span", "needs-label", "NEEDS:"));
      const keys = r.needs.length > 0 ? r.needs : null;
      if (keys) {
        for (const key of keys) {
          const node = el("span", "chip");
          this.chips.push({ node, key, label: unlockDef(key)?.name ?? key });
          needs.append(node);
        }
      } else needs.append(el("span", "chip owned", "nothing"));
      card.append(el("div", "blueprint-name", r.name), needs, this.codeBlock(r.code));
      blueprints.append(card);
    }

    const limits = section("limits", label("limits"));
    const list = el("ul", "man-list");
    for (const l of LIMIT_DOCS) list.append(el("li", undefined, l));
    limits.append(list);
  }

  private entryCard(entry: ApiEntry): HTMLElement {
    const card = el("div", "entry-card");
    card.dataset.testid = `card-${entry.id}`;
    card.id = `manual-${entry.id}`;
    const slot = el("div", "lock-slot");
    card.append(el("code", "entry-sig", entry.signature), slot, el("p", "man-sum", entry.summary), el("p", "man-desc", entry.description));

    if (entry.params) {
      card.append(
        this.table(
          ["NAME", "TYPE", "DEFAULT", "DESCRIPTION"],
          entry.params.map((p) => [el("code", "man-code-inline", p.name), el("code", "man-type", p.type), p.default ? el("code", "man-code-inline", p.default) : "", p.description]),
        ),
      );
    }
    if (entry.returns) {
      const ret = el("div", "entry-returns");
      ret.append(el("span", "needs-label", "RETURNS"), el("code", "man-code-inline", entry.returns));
      card.append(ret);
    }
    for (const example of entry.examples) card.append(this.codeBlock(example));
    if (entry.notes) {
      const list = el("ul", "man-list");
      for (const n of entry.notes) list.append(el("li", undefined, n));
      card.append(list);
    }
    this.cards.set(entry.id, card);
    this.entryLocks.set(entry.id, { entry, slot });
    return card;
  }

  private ammoTable(): HTMLElement {
    return this.table(
      ["AMMO", "COST", "EFFECT", "TURRETS"],
      AMMO_TYPES.map((a) => [
        el("code", "man-code-inline", a),
        AMMO[a].cost === 0 ? "free" : `${AMMO[a].cost} water`,
        AMMO[a].description,
        TURRET_TYPES.filter((t) => TURRETS[t].ammo.includes(a)).map((t) => TURRETS[t].name).join(", "),
      ]),
    );
  }

  private table(headers: readonly string[], rows: readonly (readonly (string | HTMLElement)[])[]): HTMLElement {
    const table = el("table", "man-table");
    const head = el("tr");
    for (const h of headers) head.append(el("th", undefined, h));
    table.append(head);
    for (const r of rows) {
      const tr = el("tr");
      for (const cell of r) {
        const td = el("td");
        td.append(cell);
        tr.append(td);
      }
      table.append(tr);
    }
    return table;
  }

  private codeBlock(code: string): HTMLElement {
    const box = el("div", "code-block");
    const actions = el("div", "code-actions");
    const flash = (b: HTMLButtonElement, text: string): void => {
      const old = b.textContent;
      b.textContent = text;
      window.setTimeout(() => {
        b.textContent = old;
      }, 1000);
    };
    const copy = button("COPY", "manual-copy", () => {
      navigator.clipboard.writeText(code).then(
        () => flash(copy, "COPIED"),
        () => flash(copy, "FAILED"),
      );
    }, "term-btn");
    const insert = button("INSERT", "manual-insert", () => {
      this.hooks.insert(code);
      flash(insert, "INSERTED");
    }, "term-btn hidden");
    this.insertButtons.push(insert);
    actions.append(copy, insert);
    box.append(el("pre", "code-pre", code), actions);
    return box;
  }
}
