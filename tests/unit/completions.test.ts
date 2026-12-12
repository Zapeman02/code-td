import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { createCompletions } from "../../src/ui/completions";

function labels(doc: string, unlocks: string[] = []): string[] {
  const source = createCompletions({ turretType: () => "gunner", unlocks: () => unlocks });
  const state = EditorState.create({ doc });
  const result = source(new CompletionContext(state, doc.length, false));
  return result ? result.options.map((o) => o.label) : [];
}

describe("completions", () => {
  it("suggests only the turret's ammo after ammo=", () => {
    expect(labels("    return fire(e, ammo=")).toEqual(["Ammo.normal", "Ammo.pierce"]);
    expect(labels("x = Ammo.")).toEqual(["normal", "pierce"]);
  });

  it("suggests scan modes as the first scan argument", () => {
    expect(labels("return scan(")).toEqual(["Scan.spin", "Scan.sweep", "Scan.hold"]);
  });

  it("hides locked attributes, keywords and functions", () => {
    expect(labels("e.")).toEqual(["id", "x", "y"]);
    expect(labels("e.", ["health", "traits"])).toEqual(["id", "x", "y", "hp", "max_hp", "traits"]);
    expect(labels("fire(e, r")).not.toContain("rate=");
    expect(labels("fire(e, r", ["thermal"])).toContain("rate=");
    expect(labels("pre")).not.toContain("predict");
    expect(labels("Trait.")).toEqual([]);
  });
});
