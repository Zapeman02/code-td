import type { MapDef } from "../data/maps";
import { angleDiff, angleTo, distSq, distToSegment } from "./geometry";

type Pt = { x: number; y: number };

const CORNER_RADIUS = 34;
const CORNER_STEPS = 10;
/** Road sample spacing and angle step for aimFrom(). */
const AIM_SAMPLE = 8;
const AIM_STEP = 5;

/** Path with each corner replaced by a sampled quadratic curve, so the road bends and enemies drive the same curve. */
export function roundedPath(pts: readonly Pt[]): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const la = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const lc = Math.hypot(c.x - b.x, c.y - b.y) || 1;
    const r = Math.min(CORNER_RADIUS, la / 2, lc / 2);
    const p0 = { x: b.x + ((a.x - b.x) / la) * r, y: b.y + ((a.y - b.y) / la) * r };
    const p2 = { x: b.x + ((c.x - b.x) / lc) * r, y: b.y + ((c.y - b.y) / lc) * r };
    for (let k = 0; k <= CORNER_STEPS; k++) {
      const t = k / CORNER_STEPS;
      const u = 1 - t;
      out.push({ x: u * u * p0.x + 2 * u * t * b.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * b.y + t * t * p2.y });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export class Path {
  readonly points: MapDef["path"];
  readonly length: number;
  private readonly cumulative: number[] = [0];

  constructor(points: MapDef["path"]) {
    this.points = roundedPath(points);
    const pts = this.points;
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      this.cumulative.push(total);
    }
    this.length = total;
  }

  pointAt(d: number): { x: number; y: number; angle: number } {
    const dist = Math.min(this.length, Math.max(0, d));
    let lo = 0;
    let hi = this.points.length - 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cumulative[mid + 1] < dist) lo = mid + 1;
      else hi = mid;
    }
    const a = this.points[lo];
    const b = this.points[lo + 1];
    const segLen = this.cumulative[lo + 1] - this.cumulative[lo];
    const t = segLen === 0 ? 0 : (dist - this.cumulative[lo]) / segLen;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
    };
  }

  /** Distance along the road of the road point closest to (x, y). */
  project(x: number, y: number): number {
    let best = Infinity;
    let along = 0;
    for (let i = 0; i < this.points.length - 1; i++) {
      const a = this.points[i];
      const b = this.points[i + 1];
      const len = this.cumulative[i + 1] - this.cumulative[i];
      const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (len * len)));
      const d = (a.x + (b.x - a.x) * t - x) ** 2 + (a.y + (b.y - a.y) * t - y) ** 2;
      if (d < best) {
        best = d;
        along = this.cumulative[i] + len * t;
      }
    }
    return along;
  }

  /** The direction from (x, y) whose cone (width degrees, out to range) covers the most road, favouring road near the cone's centre. */
  aimFrom(x: number, y: number, range: number, width: number): number {
    const bearings: number[] = [];
    for (let d = 0; d <= this.length; d += AIM_SAMPLE) {
      const p = this.pointAt(d);
      if (distSq(x, y, p.x, p.y) <= range * range) bearings.push(angleTo(x, y, p.x, p.y));
    }
    if (bearings.length === 0) {
      const p = this.pointAt(this.project(x, y));
      return Math.round(angleTo(x, y, p.x, p.y) / AIM_STEP) * AIM_STEP % 360;
    }
    let best = 0;
    let bestScore = -1;
    for (let a = 0; a < 360; a += AIM_STEP) {
      let score = 0;
      for (const b of bearings) score += Math.max(0, width / 2 - Math.abs(angleDiff(a, b)));
      if (score > bestScore) {
        best = a;
        bestScore = score;
      }
    }
    return best;
  }

  distanceTo(x: number, y: number): number {
    let best = Infinity;
    for (let i = 0; i < this.points.length - 1; i++) {
      const a = this.points[i];
      const b = this.points[i + 1];
      best = Math.min(best, distToSegment(x, y, a.x, a.y, b.x, b.y));
    }
    return best;
  }
}
