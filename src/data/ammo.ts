import type { Ammo } from "../shared/codes";

export interface AmmoDef {
  name: string;
  /** Water per shot. */
  cost: number;
  description: string;
  /** Ignores ARMOR_MUL. */
  armorPiercing: boolean;
  /** Overrides the turret's splash radius when > 0. */
  splashRadius: number;
  /** Damage multiplier against enemies with the "splitter" trait. */
  splitterMul: number;
  /** Freeze (speed 0) seconds instead of the turret's slow, 0 = none. */
  freezeDuration: number;
}

export const AMMO: Record<Ammo, AmmoDef> = {
  normal: { name: "Normal", cost: 0, description: "Free. Weak against armor.", armorPiercing: false, splashRadius: 0, splitterMul: 1, freezeDuration: 0 },
  pierce: { name: "Pierce", cost: 1, description: "Full damage against armored.", armorPiercing: true, splashRadius: 0, splitterMul: 1, freezeDuration: 0 },
  explosive: { name: "Explosive", cost: 2, description: "Bigger blast, x1.5 against splitters.", armorPiercing: false, splashRadius: 70, splitterMul: 1.5, freezeDuration: 0 },
  cryo: { name: "Cryo", cost: 1, description: "Freezes the target for 1 s.", armorPiercing: false, splashRadius: 0, splitterMul: 1, freezeDuration: 1 },
};
