import { ENEMIES } from "../data/enemies";
import { CROSSPATH_CAP, MAX_TIER, TURRETS } from "../data/towers";
import { ENEMY_TYPES, type EnemyType, type TurretType } from "../shared/codes";
import { RELEASED_TURRETS } from "../data/levels";
import type { PracticeConfig } from "../worker/protocol";
import { button, el, setDisabled, setText, toggleClass } from "./dom";

const MAX_COUNT = 50;

export interface PracticeSetupActions {
  start(config: PracticeConfig): void;
  back(): void;
}

/** Pick a turret, its tiers and the enemies to test code against. */
export class PracticeSetup {
  private readonly root = el("div", "screen workshop practice-setup hidden");
  private readonly turretRow = el("div", "ps-row");
  private readonly paths = el("div", "ps-paths");
  private readonly enemyGrid = el("div", "ps-enemies");
  private readonly startBtn: HTMLButtonElement;
  private type: TurretType = "gunner";
  private tiers: [number, number] = [0, 0];
  private readonly counts = new Map<EnemyType, number>(ENEMY_TYPES.map((t) => [t, t === "basic" ? 5 : 0]));
  private camo = false;
  private readonly camoBtn = button("CAMO: OFF", "practice-camo", () => {
    this.camo = !this.camo;
    this.render();
  }, "btn small");

  constructor(stage: HTMLElement, private readonly actions: PracticeSetupActions) {
    this.root.dataset.testid = "practice-setup";
    const head = el("div", "world-head");
    const title = el("div", "world-title");
    title.append(el("small", undefined, "FREE DEPLOYS · NOTHING AT STAKE"), el("div", undefined, "PRACTICE"));
    const right = el("div", "world-head-right");
    right.append(button("WORLD MAP", "btn-practice-back", () => this.actions.back()));
    head.append(title, right);

    this.startBtn = button("START PRACTICE", "btn-practice-start", () => this.actions.start(this.config()), "go");
    const body = el("div", "plate ps-body");
    body.append(
      el("div", "card-label", "TURRET"),
      this.turretRow,
      el("div", "card-label", "UPGRADES"),
      this.paths,
      el("div", "card-label", "ENEMIES"),
      this.enemyGrid,
      this.camoBtn,
      this.startBtn,
    );
    this.root.append(head, body);
    stage.append(this.root);
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  open(): void {
    this.render();
    this.root.classList.remove("hidden");
  }

  close(): void {
    this.root.classList.add("hidden");
  }

  private config(): PracticeConfig {
    return {
      turretType: this.type,
      tiers: [this.tiers[0], this.tiers[1]],
      enemies: ENEMY_TYPES.map((type) => ({ type, count: this.counts.get(type) ?? 0, camo: this.camo })).filter((e) => e.count > 0),
    };
  }

  private setTier(path: 0 | 1, tier: number): void {
    this.tiers[path] = tier;
    const other = path === 0 ? 1 : 0;
    if (tier > CROSSPATH_CAP) this.tiers[other] = Math.min(this.tiers[other], CROSSPATH_CAP);
    this.render();
  }

  private render(): void {
    this.turretRow.replaceChildren(
      ...RELEASED_TURRETS.map((type) => {
        const b = button(TURRETS[type].name.toUpperCase(), `practice-turret-${type}`, () => {
          this.type = type;
          this.render();
        }, "btn ps-pick");
        toggleClass(b, "on", type === this.type);
        return b;
      }),
    );

    const def = TURRETS[this.type];
    this.paths.replaceChildren(
      ...([0, 1] as const).map((path) => {
        const col = el("div", "ps-path");
        col.append(el("div", "path-name", def.paths[path].name.toUpperCase()));
        for (let tier = 0; tier <= MAX_TIER; tier++) {
          const label = tier === 0 ? "NONE" : `${tier} · ${def.paths[path].tiers[tier - 1].name.toUpperCase()}`;
          const b = button(label, `practice-tier-${path}-${tier}`, () => this.setTier(path, tier), "btn ps-pick");
          toggleClass(b, "on", this.tiers[path] === tier);
          col.append(b);
        }
        return col;
      }),
    );

    this.enemyGrid.replaceChildren(
      ...ENEMY_TYPES.map((type) => {
        const count = this.counts.get(type) ?? 0;
        const row = el("div", "ps-enemy");
        const value = el("span", "ps-count", String(count));
        value.dataset.testid = `practice-count-${type}`;
        const change = (d: number): void => {
          this.counts.set(type, Math.max(0, Math.min(MAX_COUNT, (this.counts.get(type) ?? 0) + d)));
          this.render();
        };
        row.append(
          el("span", "ps-enemy-name", ENEMIES[type].name.toUpperCase()),
          button("−", `practice-less-${type}`, () => change(-1), "btn small"),
          value,
          button("+", `practice-more-${type}`, () => change(1), "btn small"),
        );
        return row;
      }),
    );

    setText(this.camoBtn, this.camo ? "CAMO: ON · EVERY ENEMY" : "CAMO: OFF");
    this.camoBtn.classList.toggle("on", this.camo);
    const total = [...this.counts.values()].reduce((a, b) => a + b, 0);
    setDisabled(this.startBtn, total === 0);
    setText(this.startBtn, total === 0 ? "ADD SOME ENEMIES" : "START PRACTICE");
  }
}
