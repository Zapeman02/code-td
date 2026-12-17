import { beforeAll, describe, expect, it } from "vitest";
import type { PyBrain } from "../../src/brain/pyBrain";
import { API_ENTRIES, BLUEPRINTS } from "../../src/data/apiDocs";
import { UNLOCKS } from "../../src/data/unlocks";
import { UNLOCK_KEYS } from "../../src/shared/codes";
import { loadTestBrain } from "./pyodide";

let brain: PyBrain;

function wrap(example: string): string {
  if (example.includes("def action")) return example;
  if (example.includes("def ")) return `${example}\n\ndef action(turret, enemies):\n    return wait(1)\n`;
  const body = example
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");
  return `def action(turret, enemies):\n    e = enemies[0]\n${body}\n`;
}

describe("apiDocs", () => {
  beforeAll(async () => {
    brain = await loadTestBrain();
    brain.setUnlocks(new Set(UNLOCKS.map((u) => u.key)));
  });

  it("has unique entry ids and valid unlock keys", () => {
    const ids = API_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of API_ENTRIES) if (e.unlock) expect(UNLOCK_KEYS).toContain(e.unlock);
    for (const r of BLUEPRINTS) for (const k of r.needs) expect(UNLOCK_KEYS).toContain(k);
  });

  it("validates every blueprint", () => {
    for (const r of BLUEPRINTS) expect(brain.validate(r.code).errors, r.name).toEqual([]);
  });

  it("validates every runnable example", () => {
    for (const entry of API_ENTRIES) {
      for (const example of entry.examples) {
        if (!example.includes("return") && !example.includes("def ")) continue;
        expect(brain.validate(wrap(example)).errors, `${entry.id}: ${example}`).toEqual([]);
      }
    }
  });
});
