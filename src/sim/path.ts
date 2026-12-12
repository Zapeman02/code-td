import type { MapDef } from "../data/maps";
import { distToSegment } from "./geometry";

export class Path {
  readonly points: MapDef["path"];
  readonly length: number;
  private readonly cumulative: number[] = [0];

  constructor(points: MapDef["path"]) {
    this.points = points;
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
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
