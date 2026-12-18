import { describe, expect, it } from "vitest";
import { History, hashCode } from "../../src/save/history";
import { lineDiff } from "../../src/shared/lineDiff";

function storage(init: Record<string, string> = {}): Pick<Storage, "getItem" | "setItem"> {
  const data = new Map(Object.entries(init));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe("History", () => {
  it("dedupes repeated deploys and links parents per turret type", () => {
    const h = new History(storage());
    const a = h.commit("A", { kind: "deploy", type: "gunner" }, 1)!;
    expect(h.commit("A", { kind: "deploy", type: "gunner" }, 2)).toBeNull();
    const c = h.commit("A", { kind: "deploy", type: "cannon" }, 3)!;
    const b = h.commit("B", { kind: "deploy", type: "gunner" }, 4)!;
    expect(a.parent).toBeNull();
    expect(c.parent).toBeNull();
    expect(b.parent).toBe(hashCode("A"));
    expect(h.list().map((x) => x.id)).toEqual([3, 2, 1]);
    expect(h.source(b.hash)).toBe("B");
  });

  it("always records level clears and keeps the latest save per name", () => {
    const h = new History(storage());
    h.commit("A", { kind: "deploy", type: "gunner" });
    expect(h.commit("A", { kind: "clear", type: "gunner", levelId: "l1", stars: [true, true, false] })).not.toBeNull();
    h.commit("X", { kind: "save", name: "mine" });
    h.commit("Y", { kind: "save", name: "mine" });
    h.commit("Z", { kind: "save", name: "other" });
    expect(h.named().map((c) => [c.name, h.source(c.hash)])).toEqual([["other", "Z"], ["mine", "Y"]]);
  });

  it("deletes a name from the archive but keeps its versions", () => {
    const h = new History(storage());
    h.commit("X", { kind: "save", name: "mine" });
    h.commit("Z", { kind: "save", name: "other" });
    h.deleteName("mine");
    expect(h.named().map((c) => c.name)).toEqual(["other"]);
    expect(h.list().map((c) => h.source(c.hash))).toEqual(["Z", "X"]);
    expect(h.commit("X", { kind: "save", name: "mine" })).not.toBeNull();
    expect(h.named().map((c) => c.name)).toEqual(["mine", "other"]);
  });

  it("survives a reload and migrates the old library", () => {
    const store = storage({ "codetd.library": JSON.stringify([{ name: "old", source: "def action(turret, enemies):\n    return wait(1)\n", savedAt: 5 }]) });
    expect(new History(store).named().map((c) => c.name)).toEqual(["old"]);
    new History(store).commit("N", { kind: "deploy", type: "sniper" });
    expect(new History(store).list()).toHaveLength(2);
  });

  it("ignores broken storage", () => {
    expect(new History(storage({ "codetd.history": "{nope" })).list()).toEqual([]);
    expect(new History(storage({ "codetd.history": '{"version":1,"blobs":{},"commits":[{"id":1}]}' })).list()).toEqual([]);
  });
});

describe("lineDiff", () => {
  it("marks added and removed lines", () => {
    expect(lineDiff("a\nb\nc", "a\nx\nc")).toEqual([
      { kind: "same", text: "a" },
      { kind: "del", text: "b" },
      { kind: "add", text: "x" },
      { kind: "same", text: "c" },
    ]);
  });
});
