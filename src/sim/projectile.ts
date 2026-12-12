import type { ProjectileKind } from "../data/towers";
import type { Ammo } from "../shared/codes";

export interface Projectile {
  kind: ProjectileKind;
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: number;
  speed: number;
  damage: number;
  ammo: Ammo;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  alive: boolean;
}
