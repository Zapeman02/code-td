import { inPool, type MapDef } from "../data/maps";
import { TURRET_RADIUS } from "../data/towers";
import { distSq } from "../sim/geometry";
import type { Path } from "../sim/path";

export function canPlaceClient(
  map: MapDef,
  path: Path,
  turrets: readonly { x: number; y: number }[],
  x: number,
  y: number,
): boolean {
  const r = TURRET_RADIUS;
  if (x < r || x > map.width - r || y < r || y > map.height - r) return false;
  if (path.distanceTo(x, y) < map.pathWidth / 2 + r) return false;
  if (inPool(map, x, y, r)) return false;
  return turrets.every((t) => distSq(t.x, t.y, x, y) >= 4 * r * r);
}
