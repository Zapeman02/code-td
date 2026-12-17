import type { ProjectileKind } from "../data/towers";
import type { Ammo } from "../shared/codes";
import type { Turret } from "./turret";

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
  /** Shells only: bomblets dropped on impact. */
  cluster: number;
  owner: Turret | null;
}
