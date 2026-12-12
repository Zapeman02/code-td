import type { Library } from "../save/library";
import { button, el, setDisabled } from "./dom";

export interface ArchiveTerminalLink {
  canLoad(): boolean;
  load(source: string, archiveName?: string): void;
}

export class Archive {
  readonly backdrop = el("div", "backdrop hidden");
  private readonly list = el("div", "archive-list");
  private loadButtons: HTMLButtonElement[] = [];

  constructor(
    parent: HTMLElement,
    private readonly library: Library,
    private readonly terminal: ArchiveTerminalLink,
    private readonly actions: { close(): void; loaded(): void },
  ) {
    const plate = el("div", "modal plate archive");
    plate.dataset.testid = "archive";
    const head = el("div", "modal-head");
    head.append(el("div", "modal-title", "SCRIPT ARCHIVE"), button("CLOSE", "archive-close", () => this.actions.close(), "btn small"));
    plate.append(head, this.list);
    this.backdrop.append(plate);
    parent.append(this.backdrop);
  }

  isOpen(): boolean {
    return !this.backdrop.classList.contains("hidden");
  }

  open(): void {
    this.render();
    this.backdrop.classList.remove("hidden");
  }

  close(): void {
    this.backdrop.classList.add("hidden");
  }

  refreshButtons(): void {
    const can = this.terminal.canLoad();
    for (const b of this.loadButtons) setDisabled(b, !can);
  }

  private render(): void {
    const items = this.library.list();
    this.loadButtons = [];
    if (items.length === 0) {
      this.list.replaceChildren(el("div", "placeholder", "NO SCRIPTS SAVED"));
      return;
    }
    const rows = items.map((item, i) => {
      const row = el("div", "archive-row");
      const date = new Date(item.savedAt).toLocaleString();
      const load = button("LOAD", `archive-load-${i}`, () => {
        this.terminal.load(item.source, item.name);
        this.actions.loaded();
      });
      this.loadButtons.push(load);
      const del = button("DELETE", `archive-delete-${i}`, () => {
        this.library.remove(item.name);
        this.render();
      });
      row.append(el("div", "archive-name", `${item.name} · ${date}`), load, del);
      return row;
    });
    this.list.replaceChildren(...rows);
    this.refreshButtons();
  }
}
