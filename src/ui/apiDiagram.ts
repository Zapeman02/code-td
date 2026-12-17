import { API_ENTRIES, type ApiEntry, type ApiGroup } from "../data/apiDocs";
import { SCAN_MODES, type UnlockKey } from "../shared/codes";
import { UNLOCKS } from "../data/unlocks";
import { padlockAt, svg } from "./svg";

const W = 900;
const H = 336;
const ROW = 15;
const HEAD = 22;
const BONE = "#e8dcc0";
const DIM = "#8a7a66";
const AMBER = "#ffb547";
const LINE = "#c9a46a";

interface Field {
  name: string;
  entry: ApiEntry;
}

function fieldsOf(group: ApiGroup): Field[] {
  return API_ENTRIES.filter((e) => e.group === group).flatMap((entry) =>
    entry.signature.split(",").map((s) => ({ name: s.trim().replace(/^\w+\./, ""), entry })),
  );
}

function entryOf(id: string): ApiEntry {
  const entry = API_ENTRIES.find((e) => e.id === id);
  if (!entry) throw new Error(`Missing API entry ${id}`);
  return entry;
}

export class ApiDiagram {
  readonly root = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "diagram", role: "img" });
  private unlocks: ReadonlySet<UnlockKey> = new Set();

  constructor(private readonly select: (entryId: string) => void) {
    this.root.dataset.testid = "manual-diagram";
    this.render(this.unlocks);
  }

  render(unlocks: ReadonlySet<UnlockKey>): void {
    this.unlocks = unlocks;
    this.root.replaceChildren(this.defs());
    const turret = fieldsOf("turret");
    const enemy = fieldsOf("enemy");
    const action = entryOf("action");
    const fire = entryOf("fire");
    const wait = entryOf("wait");
    const scan = entryOf("scan");

    const turretH = HEAD + turret.length * ROW + 6;
    const enemyH = HEAD + enemy.length * ROW + 6;
    const enemyY = 6 + turretH + 12;
    // Grow with the field lists so the Enemy box is never cut off.
    this.root.setAttribute("viewBox", `0 0 ${W} ${Math.max(H, enemyY + enemyH + 6)}`);
    const act = { x: 360, y: 138, w: 200, h: 60 };
    const right = { x: 690, w: 200, h: 44 };
    const ys = [30, 100, 170];

    this.root.append(
      this.arrow(210, 6 + turretH / 2, act.x, act.y + 20, ["turret"], 0.5, -6),
      this.arrow(210, enemyY + enemyH / 2, act.x, act.y + act.h - 20, ["enemies: list[Enemy]", "[0] = closest to exit"], 0.5, 22),
      ...[fire, wait, scan].map((_e, i) => this.arrow(act.x + act.w, act.y + act.h / 2, right.x, ys[i] + right.h / 2, ["return one"], 0.55, -8)),
      this.classBox(6, 6, 204, "Turret", turret),
      this.classBox(6, enemyY, 204, "Enemy", enemy),
      this.funcBox(act.x, act.y, act.w, act.h, action),
      this.funcBox(right.x, ys[0], right.w, right.h, fire),
      this.funcBox(right.x, ys[1], right.w, right.h, wait),
      this.funcBox(right.x, ys[2], right.w, right.h, scan),
      ...this.chips(right.x, ys[2] + right.h + 10, right.w, scan),
    );
  }

  private defs(): SVGDefsElement {
    const defs = svg("defs");
    const marker = svg("marker", { id: "dg-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: "auto-start-reverse" });
    marker.append(svg("path", { d: "M0 0L10 5L0 10z", fill: LINE }));
    defs.append(marker);
    return defs;
  }

  private lockedBy(entry: ApiEntry): string | null {
    if (!entry.unlock || this.unlocks.has(entry.unlock)) return null;
    return UNLOCKS.find((u) => u.key === entry.unlock)?.name ?? entry.unlock;
  }

  private clickable(g: SVGGElement, entry: ApiEntry): SVGGElement {
    g.classList.add("dg-click");
    g.dataset.entry = entry.id;
    g.addEventListener("click", () => this.select(entry.id));
    return g;
  }

  private plate(x: number, y: number, w: number, h: number): SVGGElement {
    const g = svg("g");
    g.append(svg("rect", { x, y, width: w, height: h, fill: "#2b241f", stroke: "#0a0807", "stroke-width": 1 }));
    return g;
  }

  private rivets(g: SVGGElement, x: number, y: number, w: number): void {
    for (const cx of [x + 6, x + w - 6]) g.append(svg("circle", { cx, cy: y + HEAD / 2, r: 2.2, fill: "#2a221c", stroke: "#8a7a68", "stroke-width": 0.8 }));
  }

  private classBox(x: number, y: number, w: number, name: string, fields: readonly Field[]): SVGGElement {
    const h = HEAD + fields.length * ROW + 6;
    const g = this.plate(x, y, w, h);
    g.append(svg("rect", { x, y, width: w, height: HEAD, fill: "#a4441c", stroke: "#0a0807", "stroke-width": 1 }));
    this.rivets(g, x, y, w);
    g.append(svg("text", { x: x + w / 2, y: y + 15, "text-anchor": "middle", class: "dg-head" }, name));
    fields.forEach((f, i) => {
      const ry = y + HEAD + i * ROW;
      const lock = this.lockedBy(f.entry);
      const row = svg("g", { class: lock ? "dg-field locked" : "dg-field" });
      row.append(
        svg("rect", { x: x + 2, y: ry + 1, width: w - 4, height: ROW - 1, fill: "transparent" }),
        svg("text", { x: x + 12, y: ry + 12, fill: lock ? DIM : BONE, opacity: lock ? 0.55 : 1 }, f.name),
      );
      if (lock) {
        row.append(padlockAt(x + w - 20, ry + 2, 11, DIM), svg("title", {}, `${lock} (unlocks in a later level)`));
      }
      g.append(this.clickable(row, f.entry));
    });
    return g;
  }

  private funcBox(x: number, y: number, w: number, h: number, entry: ApiEntry): SVGGElement {
    const g = this.plate(x, y, w, h);
    const lock = this.lockedBy(entry);
    g.append(svg("text", { x: x + w / 2, y: y + h / 2 + 5, "text-anchor": "middle", class: "dg-func", fill: lock ? DIM : AMBER }, entry.label));
    return this.clickable(g, entry);
  }

  private chips(x: number, y: number, w: number, scan: ApiEntry): SVGGElement[] {
    const gap = 8;
    const cw = (w - gap * 2) / 3;
    return SCAN_MODES.map((mode, i) => {
      const cx = x + i * (cw + gap);
      const g = svg("g");
      g.append(
        svg("rect", { x: cx, y, width: cw, height: 20, rx: 10, fill: "#1c1814", stroke: "#0a0807" }),
        svg("text", { x: cx + cw / 2, y: y + 14, "text-anchor": "middle", class: "dg-chip" }, mode),
      );
      return this.clickable(g, scan);
    });
  }

  private arrow(x1: number, y1: number, x2: number, y2: number, label: string[], t: number, dy: number): SVGGElement {
    const g = svg("g", { "pointer-events": "none" });
    g.append(svg("line", { x1, y1, x2: x2 - 2, y2, stroke: LINE, "stroke-width": 1.5, "marker-end": "url(#dg-arrow)" }));
    const mx = x1 + (x2 - x1) * t;
    const my = y1 + (y2 - y1) * t + dy;
    label.forEach((line, i) => g.append(svg("text", { x: mx, y: my + i * 12, "text-anchor": "middle", class: "dg-label" }, line)));
    return g;
  }
}
