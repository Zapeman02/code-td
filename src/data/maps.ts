export interface MapDef {
  name: string;
  /** Seed for background decoration. */
  seed: number;
  width: number;
  height: number;
  pathWidth: number;
  path: readonly { x: number; y: number }[];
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
];
