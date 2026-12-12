export interface MapDef {
  name: string;
  width: number;
  height: number;
  pathWidth: number;
  path: readonly { x: number; y: number }[];
}

export const MAPS: readonly MapDef[] = [
  {
    name: "Dust Road",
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
];
