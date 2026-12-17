import { levelById } from "../data/levels";
import type { Commit, History } from "../save/history";
import { lineDiff } from "../shared/lineDiff";
import { button, el, setDisabled } from "./dom";

export interface ArchiveTerminalLink {
  canLoad(): boolean;
  load(source: string, archiveName?: string): void;
}

const KIND_LABEL: Record<Commit["kind"], string> = { deploy: "DEPLOY", clear: "CLEARED", save: "SAVED" };

function title(c: Commit): string {
  if (c.kind === "save") return `"${c.name ?? ""}"`;
  return (c.type ?? "script").toUpperCase();
}

function meta(c: Commit): string {
  const level = c.levelId ? levelById(c.levelId)?.name.toUpperCase() : undefined;
  const time = new Date(c.time).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  return [level, time].filter(Boolean).join(" · ");
}

/** Script history: a timeline of every deployed, saved and level-clearing version, a diff view and checkout. */
export class Archive {
  readonly backdrop = el("div", "backdrop archive-backdrop hidden");
  private readonly list = el("div", "archive-list");
  private readonly head = el("div", "archive-head");
  private readonly compare = el("select", "term-archive");
  private readonly diff = el("pre", "archive-diff");
  private readonly checkoutBtn: HTMLButtonElement;
  private readonly hint = el("span", "archive-hint");
  private commits: Commit[] = [];
  private selected: Commit | null = null;

  constructor(
    parent: HTMLElement,
    private readonly history: History,
    private readonly terminal: ArchiveTerminalLink,
    private readonly actions: { close(): void; loaded(): void },
  ) {
    const plate = el("div", "modal plate archive");
    plate.dataset.testid = "archive";
    const top = el("div", "modal-head");
    top.append(el("div", "modal-title", "SCRIPT HISTORY"), button("CLOSE", "archive-close", () => this.actions.close(), "btn small"));
    this.compare.dataset.testid = "archive-compare";
    this.compare.addEventListener("change", () => this.renderDiff());
    this.diff.dataset.testid = "archive-diff";
    this.checkoutBtn = button("CHECKOUT", "archive-checkout", () => this.checkout(), "btn small");
    const compareRow = el("div", "archive-compare");
    compareRow.append(el("small", undefined, "COMPARE WITH"), this.compare);
    const foot = el("div", "archive-foot");
    foot.append(this.hint, this.checkoutBtn);
    const detail = el("div", "archive-detail");
    detail.append(this.head, compareRow, this.diff, foot);
    const body = el("div", "archive-body");
    body.append(this.list, detail);
    plate.append(top, body);
    this.backdrop.append(plate);
    parent.append(this.backdrop);
  }

  isOpen(): boolean {
    return !this.backdrop.classList.contains("hidden");
  }

  open(): void {
    this.commits = this.history.list();
    this.selected = this.commits[0] ?? null;
    this.render();
    this.backdrop.classList.remove("hidden");
  }

  close(): void {
    this.backdrop.classList.add("hidden");
  }

  refreshButtons(): void {
    const can = this.terminal.canLoad() && this.selected !== null;
    setDisabled(this.checkoutBtn, !can);
    this.hint.textContent = this.terminal.canLoad() ? "" : "OPEN A TURRET'S CODE TO CHECK OUT A VERSION";
  }

  private render(): void {
    if (this.commits.length === 0) {
      this.list.replaceChildren(el("div", "placeholder", "NOTHING YET · DEPLOY CODE TO START YOUR HISTORY"));
      this.head.replaceChildren();
      this.compare.replaceChildren();
      this.diff.replaceChildren();
      this.refreshButtons();
      return;
    }
    this.list.replaceChildren(
      ...this.commits.map((c, i) => {
        const row = button("", `archive-row-${i}`, () => {
          this.selected = c;
          this.render();
        }, `archive-row ${c === this.selected ? "sel" : ""}`);
        const stars = c.stars ? ` ${c.stars.map((s) => (s ? "★" : "☆")).join("")}` : "";
        row.append(el("span", `archive-kind ${c.kind}`, KIND_LABEL[c.kind] + stars), el("span", "archive-name", title(c)), el("span", "archive-meta", meta(c)));
        return row;
      }),
    );
    this.renderDetail();
  }

  private renderDetail(): void {
    const c = this.selected;
    if (!c) return;
    this.head.replaceChildren(el("span", `archive-kind ${c.kind}`, KIND_LABEL[c.kind]), el("span", "archive-name", `#${c.id} ${title(c)}`), el("span", "archive-meta", meta(c)));
    const parent = c.parent ? this.commits.find((x) => x.hash === c.parent && x.id < c.id) : undefined;
    const options = [el("option", undefined, parent ? `PREVIOUS VERSION (#${parent.id})` : "NOTHING (FIRST VERSION)")];
    options[0].value = parent ? parent.hash : "";
    for (const other of this.commits) {
      if (other === c) continue;
      const o = el("option", undefined, `#${other.id} ${KIND_LABEL[other.kind]} ${title(other)}`);
      o.value = other.hash;
      options.push(o);
    }
    this.compare.replaceChildren(...options);
    this.compare.value = options[0].value;
    this.renderDiff();
    this.refreshButtons();
  }

  private renderDiff(): void {
    const c = this.selected;
    if (!c) return;
    const base = this.compare.value ? this.history.source(this.compare.value) : "";
    const lines = lineDiff(base, this.history.source(c.hash));
    this.diff.replaceChildren(...lines.map((l) => el("div", `diff-${l.kind}`, `${l.kind === "add" ? "+" : l.kind === "del" ? "-" : " "} ${l.text}`)));
  }

  private checkout(): void {
    const c = this.selected;
    if (!c || !this.terminal.canLoad()) return;
    this.terminal.load(this.history.source(c.hash), c.kind === "save" ? c.name : "");
    this.actions.loaded();
  }
}
