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
  /** Missiles only. */
  missile?: MissileState;
  /** Barricades only. */
  barricade?: BarricadeState;
}

export interface BarricadeState {
  hp: number;
  maxHp: number;
  /** Position along the road; enemies behind it stop here. */
  dist: number;
  spikeDps: number;
  /** Seconds until blocked enemies take their next spike damage. */
  spikeLeft: number;
  killZone: boolean;
  mineDamage: number;
  mineRadius: number;
}

export interface MissileState {
  id: number;
  /** Degrees. */
  heading: number;
  /** Degrees per second. */
  turnRate: number;
  fuel: number;
  /** Seconds until guide() is asked again. */
  guideLeft: number;
  /** Steering toward a point instead of an enemy. */
  point: boolean;
}
