import { describe, expect, it } from "vitest";
import { BackupStore, exportSave, importSave, saveFileName, storageAtRisk } from "../../src/save/saveFile";

function memory(init: Record<string, string> = {}, failOn?: string): Storage {
  const data = new Map(Object.entries(init));
  return {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (k === failOn) throw new Error("quota");
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
}
const dump = (s: Storage): Record<string, string> => Object.fromEntries(Array.from({ length: s.length }, (_, i) => [s.key(i)!, s.getItem(s.key(i)!)!]));

describe("save file", () => {
  it("round-trips every game key and nothing else", () => {
    const from = memory({ "codetd.progress": '{"a":1}', "codetd.history": "{}", other: "keep out" });
    const file = exportSave(from, new Date("2026-12-18T10:00:00Z"));
    const to = memory({ "codetd.stats": "old", other: "mine" });
    expect(importSave(to, file)).toBeNull();
    expect(dump(to)).toEqual({ "codetd.progress": '{"a":1}', "codetd.history": "{}", other: "mine" });
    expect(saveFileName(new Date("2026-12-18T10:00:00Z"))).toBe("turret-py-save-2026-12-18.json");
  });

  it("rejects files that are not a save and leaves storage alone", () => {
    const to = memory({ "codetd.progress": "mine" });
    expect(importSave(to, "{oops")).toBe("Not a save file");
    expect(importSave(to, JSON.stringify({ game: "other", version: 1, data: {} }))).toBe("Not a Turret.py save file");
    expect(importSave(to, JSON.stringify({ game: "turret-py", version: 1, data: { evil: "x" } }))).toBe("Save file is damaged");
    expect(importSave(to, JSON.stringify({ game: "turret-py", version: 1, data: { "codetd.progress": 5 } }))).toBe("Save file is damaged");
    expect(dump(to)).toEqual({ "codetd.progress": "mine" });
  });

  it("puts the old save back when writing fails", () => {
    const to = memory({ "codetd.progress": "mine", "codetd.history": "old" }, "codetd.big");
    const file = JSON.stringify({ game: "turret-py", version: 1, exported: "", data: { "codetd.progress": "new", "codetd.big": "x".repeat(10) } });
    expect(importSave(to, file)).toBe("Could not write the save");
    expect(dump(to)).toEqual({ "codetd.progress": "mine", "codetd.history": "old" });
  });
});

describe("backup reminders", () => {
  const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const EDGE = `${CHROME} Edg/131.0.0.0`;
  const IOS_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";

  it("warns only Safari inside an embed", () => {
    expect(storageAtRisk(SAFARI, true)).toBe(true);
    expect(storageAtRisk(SAFARI, false)).toBe(false);
    expect(storageAtRisk(CHROME, true)).toBe(false);
    expect(storageAtRisk(EDGE, true)).toBe(false);
    expect(storageAtRisk(IOS_CHROME, true)).toBe(false);
  });

  it("remembers clears and the warning, and shrugs off junk", () => {
    const storage = memory();
    const store = new BackupStore(storage);
    expect(store.load()).toEqual({ clears: 0, safariWarned: false });
    store.write({ clears: 2, safariWarned: true });
    expect(store.load()).toEqual({ clears: 2, safariWarned: true });
    storage.setItem("codetd.backup", '{"clears":-3,"safariWarned":"yes"}');
    expect(store.load()).toEqual({ clears: 0, safariWarned: false });
  });
});
