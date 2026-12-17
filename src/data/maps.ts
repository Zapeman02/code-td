export type MapTheme = "marsh" | "ash" | "rust" | "glass" | "toxic";

export interface MapDef {
  name: string;
  /** Seed for background decoration. */
  seed: number;
  width: number;
  height: number;
  pathWidth: number;
  path: readonly { x: number; y: number }[];
  /** Ground look: sand by default, one per later chapter. */
  theme?: MapTheme;
  /** Water (or lava, acid...) nobody can build on. */
  pools?: readonly Pool[];
}

/** An ellipse. */
export interface Pool {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/** True if a circle of radius `margin` at (x, y) touches a pool. */
export function inPool(map: MapDef, x: number, y: number, margin: number): boolean {
  return (map.pools ?? []).some((p) => ((x - p.x) / (p.rx + margin)) ** 2 + ((y - p.y) / (p.ry + margin)) ** 2 <= 1);
}

export const MAPS: readonly MapDef[] = [
  {
    name: "Dust Road",
    seed: 7,
    width: 1000,
    height: 720,
    pathWidth: 40,
    path: [
      { x: -30, y: 150 },
      { x: 300, y: 150 },
      { x: 300, y: 450 },
      { x: 600, y: 450 },
      { x: 600, y: 200 },
      { x: 850, y: 200 },
      { x: 850, y: 600 },
      { x: 1030, y: 600 },
    ],
  },
  {
    name: "Salt Flats",
    seed: 11,
    width: 1000,
    height: 720,
    pathWidth: 40,
    path: [
      { x: -30, y: 600 },
      { x: 200, y: 600 },
      { x: 200, y: 250 },
      { x: 480, y: 250 },
      { x: 480, y: 560 },
      { x: 760, y: 560 },
      { x: 760, y: 120 },
      { x: 1030, y: 120 },
    ],
  },
  {
    name: "Rust Canyon",
    seed: 23,
    width: 1000,
    height: 720,
    pathWidth: 40,
    pools: [{ x: 260, y: 330, rx: 70, ry: 100 }],
    path: [
      { x: 120, y: -30 },
      { x: 120, y: 520 },
      { x: 400, y: 520 },
      { x: 400, y: 180 },
      { x: 680, y: 180 },
      { x: 680, y: 620 },
      { x: 900, y: 620 },
      { x: 900, y: 300 },
      { x: 1030, y: 300 },
    ],
  },
  {
    name: "Glass Basin",
    seed: 31,
    width: 1000,
    height: 720,
    pathWidth: 40,
    path: [
      { x: -30, y: 360 },
      { x: 220, y: 360 },
      { x: 220, y: 120 },
      { x: 520, y: 120 },
      { x: 520, y: 600 },
      { x: 820, y: 600 },
      { x: 820, y: 360 },
      { x: 1030, y: 360 },
    ],
  },
  {
    name: "Brine Pans",
    seed: 41,
    width: 1000,
    height: 720,
    pathWidth: 40,
    theme: "marsh",
    pools: [{ x: 500, y: 200, rx: 150, ry: 40 }],
    path: [
      { x: -30, y: 100 },
      { x: 860, y: 100 },
      { x: 860, y: 300 },
      { x: 140, y: 300 },
      { x: 140, y: 500 },
      { x: 860, y: 500 },
      { x: 860, y: 660 },
      { x: 1030, y: 660 },
    ],
  },
  {
    name: "Crust Lake",
    seed: 53,
    width: 1000,
    height: 720,
    pathWidth: 40,
    theme: "marsh",
    path: [
      { x: 500, y: -30 },
      { x: 500, y: 180 },
      { x: 160, y: 180 },
      { x: 160, y: 560 },
      { x: 420, y: 560 },
      { x: 420, y: 380 },
      { x: 700, y: 380 },
      { x: 700, y: 600 },
      { x: 880, y: 600 },
      { x: 880, y: 140 },
      { x: 1030, y: 140 },
    ],
  },
  {
    name: "Reed Maze",
    seed: 67,
    width: 1000,
    height: 720,
    pathWidth: 40,
    theme: "marsh",
    pools: [{ x: 620, y: 360, rx: 45, ry: 150 }],
    path: [
      { x: -30, y: 620 },
      { x: 120, y: 620 },
      { x: 120, y: 100 },
      { x: 320, y: 100 },
      { x: 320, y: 620 },
      { x: 520, y: 620 },
      { x: 520, y: 100 },
      { x: 720, y: 100 },
      { x: 720, y: 620 },
      { x: 900, y: 620 },
      { x: 900, y: 300 },
      { x: 1030, y: 300 },
    ],
  },
];
