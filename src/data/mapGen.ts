import { mulberry32 } from "../sim/freeplay";
import { Path } from "../sim/path";
import type { MapDef, MapTheme, Pool } from "./maps";

const WIDTH = 1000;
const HEIGHT = 720;
const PATH_WIDTH = 40;
const MARGIN = 80;
/** Parallel road segments stay this far apart so turrets fit between them. */
const MIN_GAP = 130;
const MIN_STEP = 160;
const OFF = 30;
const FIRST = ["Rust", "Salt", "Glass", "Ash", "Bone", "Dust", "Brine", "Iron", "Copper", "Scrap"];
const SECOND = ["Run", "Flats", "Pass", "Basin", "Road", "Wash", "Gulch", "Track", "Reach", "Line"];

export const MAP_STYLES = ["snake", "serpent", "spiral", "vertical"] as const;
export type MapStyle = (typeof MAP_STYLES)[number];

type Pt = { x: number; y: number };
type Rnd = () => number;

export interface MapOptions {
  theme?: MapTheme;
  style?: MapStyle;
  /** Pools nobody can build on. */
  pools?: number;
}

const between = (rnd: Rnd, lo: number, hi: number): number => Math.round(lo + rnd() * (hi - lo));

function pickAway(rnd: Rnd, from: number, lo: number, hi: number): number {
  for (;;) {
    const v = between(rnd, lo, hi);
    if (Math.abs(v - from) >= MIN_STEP) return v;
  }
}

/** Left to right: horizontal runs joined by vertical turns. Moving one way means it never crosses itself. */
function snake(rnd: Rnd): Pt[] {
  const turns = 3 + Math.floor(rnd() * 3);
  const span = (WIDTH - 2 * MIN_GAP) / turns;
  let y = between(rnd, MARGIN, HEIGHT - MARGIN);
  const path: Pt[] = [{ x: -OFF, y }];
  for (let i = 0; i < turns; i++) {
    const x = Math.round(MIN_GAP + i * span + rnd() * (span - MIN_GAP) * 0.8);
    path.push({ x, y });
    y = pickAway(rnd, y, MARGIN, HEIGHT - MARGIN);
    path.push({ x, y });
  }
  path.push({ x: WIDTH + OFF, y });
  return path;
}

/** Top to bottom, the snake turned on its side. */
function vertical(rnd: Rnd): Pt[] {
  const turns = 2 + Math.floor(rnd() * 2);
  const span = (HEIGHT - 2 * MIN_GAP) / turns;
  let x = between(rnd, MARGIN, WIDTH - MARGIN);
  const path: Pt[] = [{ x, y: -OFF }];
  for (let i = 0; i < turns; i++) {
    const y = Math.round(MIN_GAP + i * span + rnd() * Math.max(0, span - MIN_GAP) * 0.8);
    path.push({ x, y });
    x = pickAway(rnd, x, MARGIN, WIDTH - MARGIN);
    path.push({ x, y });
  }
  path.push({ x, y: HEIGHT + OFF });
  return path;
}

/** Long rows back and forth across the whole map. */
function serpent(rnd: Rnd): Pt[] {
  const rows = 3 + Math.floor(rnd() * 2);
  const top = between(rnd, 60, 90);
  const gap = (HEIGHT - 2 * top) / (rows - 1);
  const side = between(rnd, 90, 170);
  const path: Pt[] = [];
  for (let i = 0; i < rows; i++) {
    const y = Math.round(top + i * gap);
    const right = i % 2 === 0;
    const startX = i === 0 ? -OFF : right ? side : WIDTH - side;
    const endX = i === rows - 1 ? (right ? WIDTH + OFF : -OFF) : right ? WIDTH - side : side;
    path.push({ x: startX, y }, { x: endX, y });
  }
  return path;
}

/** A square spiral that winds in and ends near the middle; every finished side pulls its edge in by one gap. */
function spiral(rnd: Rnd): Pt[] {
  const m = between(rnd, 60, 90);
  const g = between(rnd, 140, 165);
  const edge = { left: m, top: m, right: WIDTH - m, bottom: HEIGHT - m };
  const path: Pt[] = [{ x: -OFF, y: edge.top }, { x: edge.right, y: edge.top }];
  edge.top += g;
  for (let side = 0; ; side++) {
    const last = path[path.length - 1];
    const turn = side % 4;
    const next =
      turn === 0 ? { x: edge.right, y: edge.bottom } : turn === 1 ? { x: edge.left, y: edge.bottom } : turn === 2 ? { x: edge.left, y: edge.top } : { x: edge.right, y: edge.top };
    if (Math.abs(next.x - last.x) + Math.abs(next.y - last.y) < 120) break;
    path.push(next);
    if (turn === 0) edge.right -= g;
    else if (turn === 1) edge.bottom -= g;
    else if (turn === 2) edge.left += g;
    else edge.top += g;
  }
  return path;
}

const STYLE: Record<MapStyle, (rnd: Rnd) => Pt[]> = { snake, serpent, spiral, vertical };

/** Pools in open ground, clear of the road and of each other. */
function placePools(rnd: Rnd, path: Pt[], count: number): Pool[] {
  const road = new Path(path);
  const pools: Pool[] = [];
  for (let tries = 0; tries < 400 && pools.length < count; tries++) {
    const rx = between(rnd, 50, 120);
    const ry = between(rnd, 35, 80);
    const x = between(rnd, rx + 20, WIDTH - rx - 20);
    const y = between(rnd, ry + 20, HEIGHT - ry - 20);
    if (road.distanceTo(x, y) < Math.max(rx, ry) + PATH_WIDTH / 2 + 15) continue;
    if (pools.some((p) => Math.hypot(p.x - x, p.y - y) < Math.max(p.rx, p.ry) + Math.max(rx, ry) + 40)) continue;
    pools.push({ x, y, rx, ry });
  }
  return pools;
}

/** A seeded map: the same seed and options always give the same map. */
export function generateMap(seed: number, options: MapOptions = {}): MapDef {
  const rnd = mulberry32(seed);
  const style = options.style ?? MAP_STYLES[Math.floor(rnd() * MAP_STYLES.length)];
  let path = STYLE[style](rnd);
  // Mirror half the maps so roads come from either side.
  if (rnd() < 0.5) path = path.map((p) => ({ x: WIDTH - p.x, y: p.y }));
  const pools = placePools(rnd, path, options.pools ?? Math.floor(rnd() * 3));
  const name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${SECOND[Math.floor(rnd() * SECOND.length)]}`;
  const theme = options.theme ?? (rnd() < 0.5 ? "marsh" : undefined);
  return { name, seed, width: WIDTH, height: HEIGHT, pathWidth: PATH_WIDTH, path, theme, pools };
}
