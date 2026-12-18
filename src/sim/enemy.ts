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
  /** Purifier wet-ground slow, set by the world every step; the strongest of it and slowFactor counts. */
  auraSlow = 1;
  /** Seconds left of a purifier's mark (bigger kill bonus). */
  markLeft = 0;
  /** Extra share of reward while marked. */
  markBonus = 0;
  /** Camo shown to every turret by a radar this step. */
  revealed = false;
  /** Radar ping: every turret in range sees it, cone and camo aside. */
  pingLeft = 0;
  pingSlow = 1;
  /** Purifier scalding mist this step: extra share of damage taken. */
  mistAmp = 0;
  /** Held by a kill-zone barricade this step: takes extra damage. */
  trapped = false;
  /** Spotter designation: linked turrets hit it harder. */
  designateLeft = 0;
  lastDamageTime = -Infinity;
  /** Times anything hit it, shield hits included. */
  hits = 0;
  hpMul: number;
  /** Camo is not part of any type: a spawn group adds it. */
  constructor(readonly id: number, readonly def: EnemyDef, dist: number, hpMul: number, readonly camo = false) {
    this.dist = dist;
    this.hpMul = hpMul;
    this.hp = this.maxHp = def.hp * hpMul;
    this.shield = def.traits.includes("shielded");
    this.speedNow = def.speed;
  }

  has(trait: Trait): boolean {
    if (trait === "shielded") return this.shield;
    if (trait === "camo") return this.camo;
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
    e.speedNow = e.def.speed * Math.min(e.slowFactor, e.auraSlow);
  } else {
    e.speedNow = e.def.speed * e.auraSlow;
    e.slowFactor = 1;
  }
  e.markLeft = Math.max(0, e.markLeft - dt);
  e.pingLeft = Math.max(0, e.pingLeft - dt);
  e.designateLeft = Math.max(0, e.designateLeft - dt);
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
