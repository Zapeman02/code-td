import type { EnemyDef } from "../data/enemies";
import { REGEN_DELAY, REGEN_RATE } from "../data/enemies";
import { TRAITS, TRAIT_BIT, type Trait } from "../shared/codes";
import { normAngle } from "./geometry";
import type { Path } from "./path";

export class Enemy {
  alive = true;
  x = 0;
  y = 0;
  heading = 0;
  dist: number;
  hp: number;
  maxHp: number;
  shield: boolean;
  speedNow: number;
  slowFactor = 1;
  slowLeft = 0;
  frozenLeft = 0;
  lastDamageTime = -Infinity;
  /** Times anything hit it, shield hits included. */
  hits = 0;
  hpMul: number;

  constructor(readonly id: number, readonly def: EnemyDef, dist: number, hpMul: number) {
    this.dist = dist;
    this.hpMul = hpMul;
    this.hp = this.maxHp = def.hp * hpMul;
    this.shield = def.traits.includes("shielded");
    this.speedNow = def.speed;
  }

  has(trait: Trait): boolean {
    if (trait === "shielded") return this.shield;
    return this.def.traits.includes(trait);
  }

  traitMask(): number {
    let mask = 0;
    for (const t of TRAITS) if (this.has(t)) mask |= TRAIT_BIT[t];
    return mask;
  }
}

export function updateEnemy(e: Enemy, path: Path, time: number, dt: number): "moving" | "leaked" {
  if (e.frozenLeft > 0) {
    e.frozenLeft -= dt;
    e.speedNow = 0;
  } else if (e.slowLeft > 0) {
    e.slowLeft -= dt;
    e.speedNow = e.def.speed * e.slowFactor;
  } else {
    e.speedNow = e.def.speed;
    e.slowFactor = 1;
  }
  e.dist += e.speedNow * dt;
  const p = path.pointAt(e.dist);
  e.x = p.x;
  e.y = p.y;
  e.heading = normAngle(p.angle);
  if (e.has("regen") && time - e.lastDamageTime >= REGEN_DELAY) {
    e.hp = Math.min(e.maxHp, e.hp + REGEN_RATE * dt);
  }
  return e.dist >= path.length ? "leaked" : "moving";
}
