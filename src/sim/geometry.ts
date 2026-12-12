import { DEFAULT_WIDTH, MAX_RANGE_MUL } from "../data/towers";

export function normAngle(a: number): number {
  const r = a % 360;
  return r < 0 ? r + 360 : r;
}

export function angleDiff(from: number, to: number): number {
  const d = (((to - from + 540) % 360) + 360) % 360 - 180;
  return d === -180 ? 180 : d;
}

export function angleTo(x1: number, y1: number, x2: number, y2: number): number {
  return normAngle((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI);
}

export function rotateToward(current: number, target: number, maxDelta: number): number {
  const d = angleDiff(current, target);
  if (Math.abs(d) <= maxDelta) return normAngle(target);
  return normAngle(current + Math.sign(d) * maxDelta);
}

export function distSq(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) return Math.sqrt(distSq(px, py, ax, ay));
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return Math.sqrt(distSq(px, py, ax + abx * t, ay + aby * t));
}

export function rangeForWidth(baseRange: number, rangeMul: number, width: number): number {
  return baseRange * rangeMul * Math.min(Math.sqrt(DEFAULT_WIDTH / width), MAX_RANGE_MUL);
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
