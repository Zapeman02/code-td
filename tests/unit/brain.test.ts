import { beforeEach, describe, expect, it } from "vitest";
import type { Decision, DecisionEnemy, DecisionRequest } from "../../src/brain/brain";
import type { PyBrain } from "../../src/brain/pyBrain";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { loadTestBrain } from "./pyodide";

let brain: PyBrain;

function enemy(id: number, over: Partial<DecisionEnemy> = {}): DecisionEnemy {
  return { id, hp: 10, maxHp: 10, traits: 0, progress: 0.2, speed: 50, maxSpeed: 50, distance: 100, pathDist: 100, x: 10, y: 20, ...over };
}

function request(turretId: number, enemies: DecisionEnemy[] = []): DecisionRequest {
  return { turretId, type: "gunner", x: 0, y: 0, angle: 0, home: 0, road: { x: 0, y: 0 }, heat: 0, cooling: 10, tiers: [1, 0], hook: null, enemies };
}

function run(source: string, enemies: DecisionEnemy[] = [enemy(7)], budget = 1000) {
  expect(brain.install(1, source, budget)).toEqual([]);
  const { decisions, logs } = brain.decide([request(1, enemies)]);
  return { decision: decisions[0] as Decision, logs };
}

describe("PyBrain", () => {
  beforeEach(async () => {
    brain = await loadTestBrain();
  });

  it("validates DEFAULT_CODE and ignores comments in the line count", () => {
    const base = brain.validate(DEFAULT_CODE);
    expect(base.errors).toEqual([]);
    expect(base.lines).toBe(4);
    expect(brain.validate(DEFAULT_CODE + "# hello world\n").lines).toBe(base.lines);
  });

  it("reports syntax errors on the right line", () => {
    const { errors } = brain.validate("def action(turret, enemies):\n    return fire(\n");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].message).toContain("SyntaxError");
    const bad = brain.validate("def action(turret, enemies):\n    x = = 1\n    return wait(1)\n");
    expect(bad.errors[0].line).toBe(2);
  });

  it("requires an action function", () => {
    const { errors } = brain.validate("x = 1\n");
    expect(errors[0].message).toContain("Define the function");
  });

  it("rejects locked features until unlocked", () => {
    const cases: [string, string, "health" | "thermal" | "predictor", string][] = [
      ["e.hp", "def action(turret, enemies):\n    return wait(enemies[0].hp)\n", "health", "Health Sensor"],
      ["rate", "def action(turret, enemies):\n    return fire(enemies[0], rate=2)\n", "thermal", "Thermal Sensor"],
      ["predict", "def action(turret, enemies):\n    return fire(predict(enemies[0], 1))\n", "predictor", "Predictor"],
    ];
    for (const [, src, key, name] of cases) {
      brain.setUnlocks(new Set());
      const errors = brain.validate(src).errors;
      expect(errors.some((e) => e.message.includes(name))).toBe(true);
      brain.setUnlocks(new Set([key]));
      expect(brain.validate(src).errors).toEqual([]);
    }
  });

  it("decides with DEFAULT_CODE", () => {
    brain.install(1, DEFAULT_CODE, 1000);
    const withEnemies = brain.decide([request(1, [enemy(42), enemy(43)])]);
    expect(withEnemies.decisions[0].action).toEqual({ kind: "fire", target: { enemyId: 42 }, ammo: "normal", rate: 1 });
    const without = brain.decide([request(1)]);
    expect(without.decisions[0].action).toMatchObject({ kind: "scan", mode: "spin", width: 120 });
  });

  it("maps ammo", () => {
    const { decision } = run('def action(turret, enemies):\n    return fire(enemies[0], ammo=Ammo.pierce)\n');
    expect(decision.action).toMatchObject({ kind: "fire", ammo: "pierce" });
  });

  it("returns wait actions", () => {
    const { decision } = run("def action(turret, enemies):\n    return wait(0.5)\n");
    expect(decision.action).toEqual({ kind: "wait", seconds: 0.5 });
  });

  it("fires at points", () => {
    const { decision } = run("def action(turret, enemies):\n    return fire((3, 4), ammo=Ammo.cryo)\n");
    expect(decision.action).toEqual({ kind: "fire", target: { x: 3, y: 4 }, ammo: "cryo", rate: 1 });
  });

  it("returns decisions for a batch in order", () => {
    for (const id of [10, 11, 12]) brain.install(id, DEFAULT_CODE, 1000);
    const { decisions } = brain.decide([request(12, [enemy(1)]), request(10), request(11, [enemy(2)])]);
    expect(decisions.map((d) => d.turretId)).toEqual([12, 10, 11]);
    expect(decisions.map((d) => d.action.kind)).toEqual(["fire", "scan", "fire"]);
  });

  it("turns runtime errors into error actions with line and type", () => {
    const { decision, logs } = run("def action(turret, enemies):\n    return enemies[5]\n");
    expect(decision.action.kind).toBe("error");
    expect(logs[0].level).toBe("error");
    expect(logs[0].text).toContain("line 2");
    expect(logs[0].text).toContain("IndexError");
  });

  it("supports Ammo/Scan/Trait and rejects unknown or reassigned members", () => {
    const ok = run("def action(turret, enemies):\n    if enemies:\n        return fire(enemies[0], ammo=Ammo.normal)\n    return scan(Scan.hold, angle=90)\n");
    expect(ok.logs).toEqual([]);
    expect(ok.decision.action.kind).toBe("fire");
    expect(brain.validate("def action(turret, enemies):\n    return scan(Scan.spinn)\n").errors[0].message).toContain("Unknown Scan.spinn");
    expect(brain.validate("Ammo = 1\ndef action(turret, enemies):\n    return wait(1)\n").errors[0].message).toContain("can't be reassigned");
    expect(brain.validate("def action(turret, enemies):\n    Ammo.normal = 1\n    return wait(1)\n").errors[0].message).toContain("read-only");
  });

  it("rejects string ammo, scan modes and traits", () => {
    const msg = (body: string) => brain.validate(`def action(turret, enemies):\n${body}\n`).errors[0]?.message;
    expect(msg('    return fire(enemies[0], ammo="pierce")')).toBe('Use Ammo.pierce instead of "pierce"');
    expect(msg('    return scan("spin")')).toBe('Use Scan.spin instead of "spin"');
    expect(msg('    if "camo" in enemies[0].traits:\n        return wait(1)\n    return wait(1)')).toBe('Use Trait.camo instead of "camo"');
    const { logs } = run('def action(turret, enemies):\n    m = "spin"\n    return scan(m)\n');
    expect(logs[0].text).toContain("scan mode must be one of Scan.spin");
  });

  it("stops infinite loops with the CPU budget", () => {
    const { decision, logs } = run("def action(turret, enemies):\n    while True:\n        pass\n", [], 150);
    expect(decision.action).toEqual({ kind: "error", stall: 0.5 });
    expect(logs[0].level).toBe("warn");
    expect(logs[0].text).toContain("CPU limit exceeded");
  });

  it("collects prints and caps them", () => {
    const one = run('def action(turret, enemies):\n    print("hi")\n    return wait(1)\n');
    expect(one.logs).toEqual([{ turretId: 1, level: "info", text: "hi" }]);
    const many = run("def action(turret, enemies):\n    for i in range(25):\n        print(i)\n    return wait(1)\n");
    expect(many.logs.filter((l) => l.level === "info")).toHaveLength(20);
    expect(many.logs.filter((l) => l.level === "warn")).toHaveLength(1);
  });

  it("keeps turret.memory between calls when unlocked", () => {
    brain.setUnlocks(new Set(["memory"]));
    const src =
      'def action(turret, enemies):\n    turret.memory["n"] = turret.memory.get("n", 0) + 1\n    return wait(turret.memory["n"])\n';
    brain.install(1, src, 1000);
    const a = brain.decide([request(1)]).decisions[0].action;
    const b = brain.decide([request(1)]).decisions[0].action;
    expect(a).toEqual({ kind: "wait", seconds: 1 });
    expect(b).toEqual({ kind: "wait", seconds: 2 });
  });

  it("rejects invalid memory contents", () => {
    brain.setUnlocks(new Set(["memory"]));
    brain.install(1, "def action(turret, enemies):\n    turret.memory['a'] = [1]\n    return wait(1)\n", 1000);
    const { decisions, logs } = brain.decide([request(1)]);
    expect(decisions[0].action.kind).toBe("error");
    expect(logs[0].text).toContain("turret.memory");
  });

  it("predict walks further along the path", () => {
    brain.setUnlocks(new Set(["predictor"]));
    brain.setPath([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
    const src = "def action(turret, enemies):\n    return fire(predict(enemies[0], 2))\n";
    const e = enemy(1, { pathDist: 50, speed: 40, x: 50, y: 0 });
    const { decision } = run(src, [e]);
    expect(decision.action).toMatchObject({ kind: "fire", target: { x: 100, y: 30 } });
    const clamped = run(src, [enemy(1, { pathDist: 150, speed: 100 })]);
    expect(clamped.decision.action).toMatchObject({ target: { x: 100, y: 100 } });
  });

  it("scan sweeps around angle by arc and passes the direction", () => {
    const sweep = run("def action(turret, enemies):\n    return scan(Scan.sweep, angle=90, arc=60, clockwise=False)\n", []);
    expect(sweep.decision.action).toMatchObject({ kind: "scan", mode: "sweep", left: 60, right: 120, clockwise: false });
    const spin = run("def action(turret, enemies):\n    return scan(Scan.spin)\n", []);
    expect(spin.decision.action).toMatchObject({ kind: "scan", mode: "spin", clockwise: true });
  });

  it("exposes max_speed next to the current speed", () => {
    brain.setUnlocks(new Set(["tracking"]));
    const src = "def action(turret, enemies):\n    e = enemies[0]\n    return fire(e) if e.speed < e.max_speed else wait(1)\n";
    expect(run(src, [enemy(1, { speed: 20, maxSpeed: 60 })]).decision.action).toMatchObject({ kind: "fire" });
    expect(run(src, [enemy(2, { speed: 60, maxSpeed: 60 })]).decision.action).toMatchObject({ kind: "wait" });
  });

  it("reports an error for turrets without code", () => {
    const { decisions, logs } = brain.decide([request(999)]);
    expect(decisions[0].action).toEqual({ kind: "error", stall: 1 });
    expect(logs[0].text).toBe("No code installed");
  });

  it("works with a watchdog buffer and leaves busy at 0", () => {
    const shared = new SharedArrayBuffer(8);
    brain.setWatchdog(shared);
    const { decision } = run(DEFAULT_CODE, [enemy(7)]);
    expect(decision.action.kind).toBe("fire");
    expect(Atomics.load(new Int32Array(shared, 4, 1), 0)).toBe(0);
    expect(Atomics.load(new Int32Array(shared, 0, 1), 0)).toBe(0);
  });

  describe("hooks", () => {
    const hookReq = (tiers: [number, number]): DecisionRequest => ({ ...request(1, [enemy(7), enemy(8)]), tiers, hook: "shotgun" });
    const decideHook = (source: string, tiers: [number, number] = [2, 0]) => {
      expect(brain.install(1, source, 1000)).toEqual([]);
      const { decisions, logs } = brain.decide([hookReq(tiers)]);
      return { decision: decisions[0], logs };
    };
    const stub = "def on_shotgun(turret, enemies):\n    # loaded\n    pass\n";

    it("uses the default when the hook is missing or empty", () => {
      expect(decideHook(DEFAULT_CODE).decision.action).toEqual({ kind: "default" });
      expect(decideHook(`${DEFAULT_CODE}\n${stub}`).decision.action).toEqual({ kind: "default" });
      expect(decideHook(DEFAULT_CODE).decision.hook).toBe("shotgun");
    });

    it("calls the hook and accepts fire, fire_at and None", () => {
      const fire = decideHook(`${DEFAULT_CODE}\ndef on_shotgun(turret, enemies):\n    return fire(enemies[1])\n`);
      expect(fire.decision.action).toEqual({ kind: "fire", target: { enemyId: 8 }, ammo: "normal", rate: 1 });
      const at = decideHook(`${DEFAULT_CODE}\ndef on_shotgun(turret, enemies):\n    return fire_at(1, 2)\n`);
      expect(at.decision.action).toEqual({ kind: "fire", target: { x: 1, y: 2 }, ammo: "normal", rate: 1 });
      const hold = decideHook(`${DEFAULT_CODE}\ndef on_shotgun(turret, enemies):\n    return None\n`);
      expect(hold.decision.action.kind).toBe("wait");
      const bad = decideHook(`${DEFAULT_CODE}\ndef on_shotgun(turret, enemies):\n    return scan(Scan.spin)\n`);
      expect(bad.decision.action.kind).toBe("error");
      expect(bad.logs[0].text).toContain("on_shotgun() must return");
    });

    it("steers missiles with guide(missile, enemies)", () => {
      const src = `${DEFAULT_CODE}\ndef guide(missile, enemies):\n    print(missile.id, round(missile.fuel, 1), missile.x)\n    return fire(enemies[-1])\n`;
      expect(brain.install(1, src, 1000)).toEqual([]);
      const req = { ...request(1, [enemy(7), enemy(8)]), type: "missile" as const, x: 42, hook: "guide" as const, missile: { id: 5, fuel: 2.25 } };
      const { decisions, logs } = brain.decide([req]);
      expect(decisions[0].hook).toBe("guide");
      expect(decisions[0].action).toMatchObject({ kind: "fire", target: { enemyId: 8 } });
      expect(logs[0].text).toBe("5 2.2 42.0");
      expect(brain.validate(`${DEFAULT_CODE}\ndef guide(m):\n    pass\n`).errors[0].message).toContain("def guide(missile, enemies):");
      expect(brain.validate(`${DEFAULT_CODE}\ndef guide(missile, enemies):\n    return None\n`).lines).toBeGreaterThan(brain.validate(DEFAULT_CODE).lines);
    });

    it("scan() without angle= faces turret.home", () => {
      const src = "def action(turret, enemies):\n    print(turret.home)\n    return scan(Scan.hold, width=60)\n";
      expect(brain.install(1, src, 1000)).toEqual([]);
      const { decisions, logs } = brain.decide([{ ...request(1), home: 135 }]);
      expect(logs[0].text).toBe("135.0");
      expect(decisions[0].action).toMatchObject({ kind: "scan", angle: 135, width: 60 });
    });

    it("turret.nearest_road is the road point it gets, and fire() takes it", () => {
      const src = "def action(turret, enemies):\n    print(turret.nearest_road)\n    return fire(turret.nearest_road)\n";
      expect(brain.install(1, src, 1000)).toEqual([]);
      const { decisions, logs } = brain.decide([{ ...request(1), road: { x: 120, y: 340.5 } }]);
      expect(logs[0].text).toBe("(120.0, 340.5)");
      expect(decisions[0].action).toMatchObject({ kind: "fire", target: { x: 120, y: 340.5 } });
    });

    it("turret.has() reflects bought tiers", () => {
      const src = "def action(turret, enemies):\n    print(turret.has(Tier.a1), turret.has(Tier.a2), turret.has(Tier.b1), turret.has(Tier.b2), turret.level)\n    return wait(1)\n";
      expect(brain.install(1, src, 1000)).toEqual([]);
      const { logs } = brain.decide([{ ...request(1), tiers: [1, 1] }]);
      expect(logs[0].text).toBe("True False True False 2");
    });

    it("turret.has() takes a Tier, not an upgrade name", () => {
      const msg = brain.validate('def action(turret, enemies):\n    if turret.has("shotgun"):\n        return wait(1)\n    return wait(1)\n').errors[0]?.message;
      expect(msg).toContain("Tier.a1");
    });

    it("validates hook signatures and doesn't count hooks as code", () => {
      expect(brain.validate(`${DEFAULT_CODE}\ndef on_mortar(turret):\n    pass\n`).errors[0].message).toContain("def on_mortar(turret, enemies):");
      expect(brain.validate(`${DEFAULT_CODE}\n${stub}`).lines).toBe(brain.validate(DEFAULT_CODE).lines);
      expect(brain.validate(`${DEFAULT_CODE}\ndef on_shotgun(turret, enemies):\n    e = enemies[0]\n    return fire(e)\n`).lines).toBe(brain.validate(DEFAULT_CODE).lines);
    });
  });

  it("prices deploys by changed tokens", () => {
    expect(brain.diffTokens(DEFAULT_CODE, DEFAULT_CODE)).toBe(0);
    expect(brain.diffTokens(DEFAULT_CODE, DEFAULT_CODE + "# just a comment\n\n")).toBe(0);
    expect(brain.diffTokens(DEFAULT_CODE, DEFAULT_CODE.replace("width=120", "width=90"))).toBe(1);
    expect(brain.diffTokens(DEFAULT_CODE, "def action(turret, enemies):\n    return wait(1)\n")).toBeLessThan(5);
    expect(brain.diffTokens("", DEFAULT_CODE)).toBeGreaterThan(15);
  });
});
