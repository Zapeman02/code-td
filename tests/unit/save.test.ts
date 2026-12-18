import { migrateCode } from "../../src/shared/migrateCode";
import { describe, expect, it } from "vitest";
import { FakeBrain } from "../../src/brain/fakeBrain";
import type { ValidationError } from "../../src/brain/brain";
import { CPU_LEVELS } from "../../src/data/towers";
import { SaveStore, SettingsStore } from "../../src/save/save";
import { LEVELS } from "../../src/data/levels";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { SAVE_VERSION, isSaveState, restoreWorld, serializeWorld, type SaveState } from "../../src/sim/save";
import { World } from "../../src/sim/world";

class PickyBrain extends FakeBrain {
  install(id: number, source: string, budget: number): ValidationError[] {
    if (source.includes("BAD")) return [{ line: 1, col: 0, message: "bad" }];
    super.install(id, source, budget);
    return [];
  }
}

function memoryStorage(initial?: string): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  let value: string | null = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_k, v) => {
      value = v;
    },
    removeItem: () => {
      value = null;
    },
  };
}

function build(): World {
  const w = new World(new FakeBrain(), LEVELS[0]);
  w.water = 5000;
  const a = w.placeTurret("gunner", 250, 230).turretId as number;
  w.placeTurret("cannon", 380, 400);
  w.upgradeTurret(a, 0);
  w.upgradeTurret(a, 1);
  w.upgradeCpu(a);
  w.aimTurret(a, 123);
  w.deploy(a, "def action(turret, enemies):\n    return wait(1)\n");
  w.wave = 4;
  w.hull = 17;
  w.setAutoStart(true);
  return w;
}

describe("world save", () => {
  it("roundtrips through JSON", () => {
    const w = build();
    const state = JSON.parse(JSON.stringify(serializeWorld(w))) as unknown;
    expect(isSaveState(state)).toBe(true);
    const brain = new FakeBrain();
    const r = restoreWorld(brain, state as SaveState, ["thermal"]);
    expect(r.water).toBe(w.water);
    expect(r.hull).toBe(17);
    expect(r.level.id).toBe("l1");
    expect(r.wave).toBe(4);
    expect(r.autoStart).toBe(true);
    expect([...r.unlocks]).toEqual(["thermal"]);
    expect(brain.unlocks.has("thermal")).toBe(true);
    expect(r.turrets).toHaveLength(2);
    for (const t of w.turrets) {
      const q = r.getTurret(t.id);
      expect(q).toBeDefined();
      expect(q?.def.type).toBe(t.def.type);
      expect(q?.tiers).toEqual(t.tiers);
      expect(q?.cpuLevel).toBe(t.cpuLevel);
      expect(q?.code).toBe(t.code);
      expect(q?.home).toBe(t.home);
      expect(q?.totalSpent).toBe(t.totalSpent);
      expect(q?.stats).toEqual(t.stats);
      expect(brain.installed.get(t.id)).toBe(t.code);
      expect(brain.budgets.get(t.id)).toBe(CPU_LEVELS[t.cpuLevel].budget);
    }
  });

  it("continues turret ids", () => {
    const r = restoreWorld(new FakeBrain(), serializeWorld(build()), []);
    r.water = 1000;
    const res = r.placeTurret("gunner", 600, 100);
    expect(res.ok).toBe(true);
    expect(res.turretId).toBeGreaterThan(Math.max(...serializeWorld(build()).turrets.map((t) => t.id)));
  });

  it("falls back to default code when install fails", () => {
    const state = serializeWorld(build());
    state.turrets[0].code = "BAD code";
    const brain = new PickyBrain();
    const r = restoreWorld(brain, state, []);
    expect(r.turrets[0].code).toBe(DEFAULT_CODE);
    expect(brain.installed.get(r.turrets[0].id)).toBe(DEFAULT_CODE);
  });

  it("rejects garbage", () => {
    const good = serializeWorld(build());
    expect(isSaveState(null)).toBe(false);
    expect(isSaveState("x")).toBe(false);
    expect(isSaveState({})).toBe(false);
    expect(isSaveState({ ...good, version: SAVE_VERSION + 1 })).toBe(false);
    expect(isSaveState({ ...good, water: Infinity })).toBe(false);
    expect(isSaveState({ ...good, levelId: "nope" })).toBe(false);
    expect(isSaveState({ ...good, turrets: [{ ...good.turrets[0], type: "laser" }] })).toBe(false);
    expect(isSaveState({ ...good, turrets: [{ ...good.turrets[0], x: NaN }] })).toBe(false);
  });
});

describe("SaveStore", () => {
  it("writes, loads and clears", () => {
    const store = new SaveStore(memoryStorage());
    expect(store.load()).toBeNull();
    const state = serializeWorld(build());
    store.write(state);
    expect(store.load()).toEqual(state);
    store.write(null);
    expect(store.load()).toBeNull();
  });

  it("ignores corrupt data", () => {
    expect(new SaveStore(memoryStorage("{not json")).load()).toBeNull();
    expect(new SaveStore(memoryStorage('{"version":1}')).load()).toBeNull();
  });
});

describe("SettingsStore", () => {
  it("defaults and roundtrips", () => {
    const store = new SettingsStore(memoryStorage());
    expect(store.load()).toEqual({ speed: 1, showAllCones: false, sound: { master: 0.8, music: 0.5, sfx: 0.7, muted: false } });
    store.write({ speed: 3, showAllCones: true, sound: { master: 0.5, music: 0.1, sfx: 0.25, muted: true } });
    expect(store.load()).toEqual({ speed: 3, showAllCones: true, sound: { master: 0.5, music: 0.1, sfx: 0.25, muted: true } });
  });
});

describe("migrateCode", () => {
  it("rewrites string ammo, scan modes and traits to Ammo/Scan/Trait", () => {
    const old = `def action(turret, enemies):
    e = enemies[0]
    if "armored" in e.traits and 'camo' not in e.traits:
        return fire(e, ammo="pierce")
    if turret.type == "cryo":
        return fire(e, ammo = 'cryo')
    return scan("hold", angle=90)
`;
    expect(migrateCode(old)).toBe(`def action(turret, enemies):
    e = enemies[0]
    if Trait.armored in e.traits and Trait.camo not in e.traits:
        return fire(e, ammo=Ammo.pierce)
    if turret.type == "cryo":
        return fire(e, ammo = Ammo.cryo)
    return scan(Scan.hold, angle=90)
`);
  });

  it("rewrites has() upgrade names to Tier, following moved tiers", () => {
    const old = `if turret.has("shotgun") and not turret.has('long_barrels'):
    pass
if turret.has("pressure_pump") or turret.has("steam_vent") or turret.has("unknown_thing"):
    pass
x = "shotgun"
`;
    expect(migrateCode(old)).toBe(`if turret.has(Tier.a2) and not turret.has(Tier.b2):
    pass
if turret.has(Tier.b3) or turret.has(Tier.b3) or turret.has("unknown_thing"):
    pass
x = "shotgun"
`);
  });
});
