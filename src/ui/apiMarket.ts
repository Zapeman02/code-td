import { UNLOCKS } from "../data/unlocks";
import type { UnlockKey } from "../shared/codes";
import type { Snapshot } from "../worker/protocol";
import { button, el, setDisabled, setText } from "./dom";

export class ApiMarket {
  readonly backdrop = el("div", "backdrop hidden");
  private readonly buttons = new Map<UnlockKey, HTMLButtonElement>();

  constructor(parent: HTMLElement, private readonly actions: { buy(key: UnlockKey): void; close(): void }) {
    const plate = el("div", "modal plate market");
    plate.dataset.testid = "market";
    const head = el("div", "modal-head");
    head.append(el("div", "modal-title", "API BLACK MARKET"), button("CLOSE", "market-close", () => this.actions.close(), "btn small"));
    const list = el("div", "market-list");
    for (const u of UNLOCKS) {
      const row = el("div", "market-row");
      const info = el("div", "market-info");
      info.append(el("div", "market-name", u.name.toUpperCase()), el("div", "market-desc", u.description), el("code", "market-example", u.example));
      const buy = button(`BUY · ${u.cost}`, `buy-${u.key}`, () => this.actions.buy(u.key));
      this.buttons.set(u.key, buy);
      row.append(info, buy);
      list.append(row);
    }
    plate.append(head, list);
    this.backdrop.append(plate);
    parent.append(this.backdrop);
  }

  isOpen(): boolean {
    return !this.backdrop.classList.contains("hidden");
  }

  open(): void {
    this.backdrop.classList.remove("hidden");
  }

  close(): void {
    this.backdrop.classList.add("hidden");
  }

  update(snap: Snapshot): void {
    for (const u of UNLOCKS) {
      const b = this.buttons.get(u.key);
      if (!b) continue;
      const owned = snap.unlocks.includes(u.key);
      setText(b, owned ? "OWNED" : `BUY · ${u.cost}`);
      setDisabled(b, owned || snap.water < u.cost);
    }
  }
}
