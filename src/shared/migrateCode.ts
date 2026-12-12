import { AMMO_TYPES, SCAN_MODES, TRAITS } from "./codes";

const alt = (values: readonly string[]): string => values.join("|");
const RULES: readonly [RegExp, string][] = [
  [new RegExp(`\\bammo(\\s*=\\s*)(["'])(${alt(AMMO_TYPES)})\\2`, "g"), "ammo$1Ammo.$3"],
  [new RegExp(`\\bmode(\\s*=\\s*)(["'])(${alt(SCAN_MODES)})\\2`, "g"), "mode$1Scan.$3"],
  [new RegExp(`\\bscan\\((\\s*)(["'])(${alt(SCAN_MODES)})\\2`, "g"), "scan($1Scan.$3"],
  [new RegExp(`(["'])(${alt(TRAITS)})\\1(\\s+(?:not\\s+)?in\\b)`, "g"), "Trait.$2$3"],
];

/** Rewrites scripts from before Ammo/Scan/Trait existed ("pierce" → Ammo.pierce). */
export function migrateCode(source: string): string {
  return RULES.reduce((s, [re, to]) => s.replace(re, to), source);
}
