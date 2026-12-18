import { AMMO_TYPES, SCAN_MODES, TRAITS, type TierName } from "./codes";

const alt = (values: readonly string[]): string => values.join("|");

/** Upgrade names turret.has() took before tiers became Tier.a1 – Tier.b3, mapped to where that upgrade sits now. */
const OLD_TIER_NAMES: Record<string, TierName> = {
  twin_feed: "a1", shotgun: "a2", triple_barrel: "a3", heavy_rounds: "b1", long_barrels: "b2", ap_rounds: "b3", wide_charge: "a1", mortar: "a2",
  heavy_mortar: "a3", scrap_shrapnel: "b1", cluster_bombs: "b2", auto_loader: "b3", hollow_points: "a1", greased_mount: "a2", rail_rifle: "a3",
  thermal_scope: "b1", bolt_action: "b2", semi_auto: "b3", thick_coolant: "a1", flash_freeze: "a2", liquid_nitrogen: "a3", wide_nozzle: "b1",
  fast_pump: "b2", pressure_pump: "b3", big_warhead: "a1", twin_pods: "a2", swarm: "a3", long_burn: "b1", agile_fins: "b2", shaped_charge: "b3",
  fine_mesh: "a1", reverse_osmosis: "a2", distillery: "a3", wet_ground: "b1", coolant_line: "b2", steam_vent: "b3", scalding_mist: "b3",
  spike_mat: "a1", razor_wire: "a2", kill_zone: "a3", booby_trap: "b1", reinforced: "b2", extra_charge: "b2", claymore: "b3", big_dish: "a1",
  long_echo: "a2", sky_sweep: "a3", fast_cycle: "b1", wide_ping: "b2", jammer: "b3", rangefinder: "a1", relay: "a2", overwatch: "a3",
  laser_mark: "b1", steady_hands: "b2", fire_plan: "b3",
};
const RULES: readonly [RegExp, string][] = [
  [new RegExp(`\\bammo(\\s*=\\s*)(["'])(${alt(AMMO_TYPES)})\\2`, "g"), "ammo$1Ammo.$3"],
  [new RegExp(`\\bmode(\\s*=\\s*)(["'])(${alt(SCAN_MODES)})\\2`, "g"), "mode$1Scan.$3"],
  [new RegExp(`\\bscan\\((\\s*)(["'])(${alt(SCAN_MODES)})\\2`, "g"), "scan($1Scan.$3"],
  [new RegExp(`(["'])(${alt(TRAITS)})\\1(\\s+(?:not\\s+)?in\\b)`, "g"), "Trait.$2$3"],
];
const OLD_HAS = new RegExp(`\\.has\\((\\s*)(["'])(${alt(Object.keys(OLD_TIER_NAMES))})\\2`, "g");

/** Rewrites scripts from before Ammo/Scan/Trait/Tier existed ("pierce" → Ammo.pierce, has("shotgun") → has(Tier.a2)). */
export function migrateCode(source: string): string {
  return RULES.reduce((s, [re, to]) => s.replace(re, to), source).replace(OLD_HAS, (_, space: string, _quote: string, name: string) => `.has(${space}Tier.${OLD_TIER_NAMES[name]}`);
}
