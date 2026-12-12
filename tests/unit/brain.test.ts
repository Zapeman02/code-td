import { beforeEach, describe, expect, it } from "vitest";
import type { Decision, DecisionEnemy, DecisionRequest } from "../../src/brain/brain";
import type { PyBrain } from "../../src/brain/pyBrain";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { loadTestBrain } from "./pyodide";

let brain: PyBrain;

function enemy(id: number, over: Partial<DecisionEnemy> = {}): DecisionEnemy {
  return { id, hp: 10, maxHp: 10, traits: 0, progress: 0.2, speed: 50, distance: 100, pathDist: 100, x: 10, y: 20, ...over };
}

function request(turretId: number, enemies: DecisionEnemy[] = []): DecisionRequest {
  return { turretId, type: "gunner", x: 0, y: 0, angle: 0, heat: 0, level: 1, enemies };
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

  it("validates DEFAULT_CODE and ignores comments in the token count", () => {
    const base = brain.validate(DEFAULT_CODE);
    expect(base.errors).toEqual([]);
    expect(base.tokens).toBeGreaterThan(0);
    expect(brain.validate(DEFAULT_CODE + "# hello world\n").tokens).toBe(base.tokens);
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
    const { decision } = run('def action(turret, enemies):\n    return fire(enemies[0], ammo="pierce")\n');
    expect(decision.action).toMatchObject({ kind: "fire", ammo: "pierce" });
  });

  it("returns wait actions", () => {
    const { decision } = run("def action(turret, enemies):\n    return wait(0.5)\n");
    expect(decision.action).toEqual({ kind: "wait", seconds: 0.5 });
  });

  it("fires at points", () => {
    const { decision } = run("def action(turret, enemies):\n    return fire((3, 4), ammo=\"cryo\")\n");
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
});
