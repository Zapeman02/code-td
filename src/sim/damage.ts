import { ARMOR_MUL } from "../data/enemies";
import { AMMO } from "../data/ammo";
import type { Ammo } from "../shared/codes";
import type { Enemy } from "./enemy";

export function damageMultiplier(e: Enemy, ammo: Ammo): number {
  let m = 1;
  if (e.has("armored") && !AMMO[ammo].armorPiercing) m *= ARMOR_MUL;
  if (e.has("splitter")) m *= AMMO[ammo].splitterMul;
  return m;
}
