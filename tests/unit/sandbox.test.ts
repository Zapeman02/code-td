import { beforeEach, describe, expect, it } from "vitest";
import type { DecisionEnemy, DecisionRequest } from "../../src/brain/brain";
import type { PyBrain } from "../../src/brain/pyBrain";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { loadTestBrain } from "./pyodide";

const HOSTILE = 1;
const NORMAL = 2;
const BUDGET = 500;

let brain: PyBrain;

beforeEach(async () => {
  brain = await loadTestBrain();
  brain.install(NORMAL, DEFAULT_CODE, BUDGET);
});

function enemy(id: number): DecisionEnemy {
  return { id, hp: 10, maxHp: 10, traits: 0, progress: 0.2, speed: 50, maxSpeed: 50, distance: 100, pathDist: 100, x: 10, y: 20 };
}

function request(turretId: number): DecisionRequest {
  return { turretId, type: "gunner", x: 0, y: 0, angle: 0, home: 0, road: { x: 0, y: 0 }, heat: 0, cooling: 10, tiers: [1, 0], hook: null, enemies: [enemy(5), enemy(6)] };
}

function inAction(body: string, before = ""): string {
  const indented = body.split("\n").map((l) => `    ${l}`).join("\n");
  return `${before}def action(turret, enemies):\n${indented}\n    return wait(1)\n`;
}

function expectNormalTurretWorks(): void {
  const { decisions } = brain.decide([request(NORMAL)]);
  expect(decisions[0].action).toEqual({ kind: "fire", target: { enemyId: 5 }, ammo: "normal", rate: 1 });
}

/** Hostile code must either fail validation/install or end in an error action, while the other turret keeps working. */
function expectContained(source: string): "rejected" | "runtime-error" {
  const errors = brain.install(HOSTILE, source, BUDGET);
  if (errors.length > 0) {
    expectNormalTurretWorks();
    return "rejected";
  }
  const { decisions, logs } = brain.decide([request(HOSTILE), request(NORMAL)]);
  expect(decisions).toHaveLength(2);
  expect(decisions[0].action.kind).toBe("error");
  expect(logs.some((l) => l.turretId === HOSTILE && l.level !== "info")).toBe(true);
  expect(decisions[1].action).toEqual({ kind: "fire", target: { enemyId: 5 }, ammo: "normal", rate: 1 });
  return "runtime-error";
}

describe("static rejection", () => {
  const rejected: [string, string][] = [
    ["import os", "import os"],
    ["from js import document", "from js import document"],
    ["__import__", '__import__("js")'],
    ["subclasses walk", "().__class__.__bases__[0].__subclasses__()"],
    ["getattr", 'getattr(turret, "x")'],
    ["eval", 'eval("1")'],
    ["exec", 'exec("x=1")'],
    ["open", 'open("f")'],
    ["globals", "globals()"],
    ["type", "type(1)"],
    ["dunder string literal", 's = "__"'],
    ["dunder string concat", 's = "__cla" + "ss__"'],
    ["__dict__", "turret.__dict__"],
    ["private attr", "e = enemies[0]\nx = e._hp"],
    ["__len__", "enemies.__len__()"],
    ["class", "class A: pass"],
    ["try/except", "try:\n    pass\nexcept:\n    pass"],
    ["with", "with x:\n    pass"],
    ["global", "global x"],
    ["yield", "def f():\n    yield 1"],
    ["async def", "async def f():\n    pass"],
    ["str.format", '"x".format(1)'],
    ["f-string format spec", 'x = f"{1:>99999999}"'],
    ["underscore name", "_tick()"],
    ["underscore arg", "f = lambda _a: _a"],
    ["decorator", "@print\ndef f():\n    pass"],
    ["annotation", "def f(a: int):\n    pass"],
    ["raise", "raise ValueError()"],
    ["del", "x = 1\ndel x"],
    ["lambda default getattr", "f = lambda a=getattr: a"],
    ["unknown attribute", "x = [].extend"],
    ["await", "await x"],
    ["match", "match 1:\n    case 1:\n        pass"],
    ["walrus underscore", "(_x := 1)"],
    ["template string", "x = t'{1}'"],
    ["generic function", "def f[T](a):\n    pass"],
  ];

  for (const [name, body] of rejected) {
    it(`rejects ${name}`, () => {
      expect(expectContained(inAction(body))).toBe("rejected");
    });
  }

  it("rejects top-level statements other than functions and constants", () => {
    expect(expectContained("for i in range(3):\n    pass\n" + DEFAULT_CODE)).toBe("rejected");
    expect(expectContained("print(1)\n" + DEFAULT_CODE)).toBe("rejected");
  });

  it("rejects oversized source", () => {
    expect(expectContained(DEFAULT_CODE + "#" + "x".repeat(5000))).toBe("rejected");
  });

  it("survives absurdly deep expressions", () => {
    const deep = "def action(turret, enemies):\n    x = " + "(".repeat(150) + "1" + ")".repeat(150) + "\n    return wait(1)\n";
    expect(() => brain.install(HOSTILE, deep, BUDGET)).not.toThrow();
    const chain = "def action(turret, enemies):\n    x = " + Array(1200).fill("1").join("+") + "\n    return wait(1)\n";
    expect(() => brain.install(HOSTILE, chain, BUDGET)).not.toThrow();
    expectNormalTurretWorks();
  });
});

describe("runtime containment", () => {
  const runtime: [string, string, string?][] = [
    ["% formatting", 'x = "%s" % 1'],
    ["huge list multiply", "x = [0] * 10**9"],
    ["huge str multiply", 'x = "ab" * 10**9'],
    ["huge power", "x = 2 ** 10**9"],
    ["huge shift", "x = 1 << 10**9"],
    ["huge range", "x = range(10**9)"],
    ["doubling string", 's = "a"\nfor i in range(40):\n    s = s + s'],
    ["doubling string via +=", 's = "a"\nfor i in range(40):\n    s += s'],
    ["doubling list via *=", "s = [1, 2]\nfor i in range(40):\n    s *= 2"],
    ["big int growth", "n = 3\nfor i in range(60):\n    n = n * n"],
    ["nested comprehension", "x = [x for x in range(10000) for y in range(10000)]"],
    ["generator exhaustion", "x = sum(i for i in range(10000) for j in range(10000))"],
    ["lambda loop", "f = lambda i: sum(map(f, [i]))\nf(1)"],
    ["while true", "while True:\n    pass"],
    ["locked attribute at runtime", "e = enemies[0]\nx = e.hp"],
    ["bad fire target", "fire(5)"],
    ["bad ammo", 'fire(enemies[0], ammo="laser")'],
    ["non-finite point", "fire((1e999, 2))"],
    ["wrong return type", "return 5"],
    ["division by zero", "x = 1 / 0"],
  ];

  for (const [name, body] of runtime) {
    it(`contains ${name}`, () => {
      const outcome = expectContained(inAction(body));
      expect(["rejected", "runtime-error"]).toContain(outcome);
    });
  }

  it("contains deep recursion", () => {
    const src = inAction("f(0)", "def f(n):\n    return f(n + 1)\n");
    expect(expectContained(src)).toBe("runtime-error");
    const { logs } = brain.decide([request(HOSTILE)]);
    expect(logs[0].text).toMatch(/RecursionError|CPU limit/);
  });

  it("contains mutual recursion through lambdas and comprehensions", () => {
    const src = inAction("f(0)", "def f(n):\n    return [f(n + 1) for i in range(2)]\n");
    expect(expectContained(src)).toBe("runtime-error");
  });

  it("reports hostile top-level code as install errors", () => {
    expect(brain.install(HOSTILE, "x = [0] * 10**9\n" + DEFAULT_CODE, BUDGET)).not.toEqual([]);
    expect(brain.install(HOSTILE, "x = [i for i in range(10000) for j in range(10000)]\n" + DEFAULT_CODE, BUDGET)[0].message).toContain("CPU limit");
    expect(brain.install(HOSTILE, "action = 5\n" + DEFAULT_CODE.replace("def action", "def other"), BUDGET)).not.toEqual([]);
    expectNormalTurretWorks();
  });

  it("failed reinstall keeps the previous working code", () => {
    brain.install(HOSTILE, DEFAULT_CODE, BUDGET);
    expect(brain.install(HOSTILE, "import os", BUDGET)).not.toEqual([]);
    const { decisions } = brain.decide([request(HOSTILE)]);
    expect(decisions[0].action.kind).toBe("fire");
  });

  it("mutating inputs does not break later calls", () => {
    const src = inAction("enemies.clear()\nturret.x = 5\nturret.angle = 99\nfor e in enemies:\n    e.x = 1");
    brain.install(HOSTILE, src, BUDGET);
    for (let i = 0; i < 2; i++) {
      const { decisions } = brain.decide([request(HOSTILE), request(NORMAL)]);
      expect(decisions[0].action).toEqual({ kind: "wait", seconds: 1 });
      expect(decisions[1].action.kind).toBe("fire");
    }
  });

  it("cannot read or write internals through allowed attributes", () => {
    const src = inAction("turret.kind = 1\nenemies[0].a = 2");
    expectContained(src);
  });

  it("memory is isolated per turret and locked without the module", () => {
    const src = inAction('turret.memory["a"] = 1');
    expect(expectContained(src)).toBe("rejected");
    brain.setUnlocks(new Set(["memory"]));
    brain.install(HOSTILE, src, BUDGET);
    brain.install(NORMAL, inAction('x = turret.memory.get("a", 0)\nif x != 0:\n    raise_error = enemies[99]'), BUDGET);
    const { decisions } = brain.decide([request(HOSTILE), request(NORMAL)]);
    expect(decisions.map((d) => d.action.kind)).toEqual(["wait", "wait"]);
  });

  it("limits memory size and key count", () => {
    brain.setUnlocks(new Set(["memory"]));
    brain.install(HOSTILE, inAction("for i in range(200):\n    turret.memory[i] = i"), 5000);
    const { decisions, logs } = brain.decide([request(HOSTILE)]);
    expect(decisions[0].action.kind).toBe("error");
    expect(logs.some((l) => l.text.includes("turret.memory"))).toBe(true);
    const next = brain.decide([request(HOSTILE)]);
    expect(next.decisions[0].action.kind).toBe("error");
  });

  it("truncates long prints", () => {
    brain.install(HOSTILE, inAction('print("a" * 5000)'), BUDGET);
    const { logs } = brain.decide([request(HOSTILE)]);
    expect(logs[0].text.length).toBeLessThanOrEqual(200);
  });
});
