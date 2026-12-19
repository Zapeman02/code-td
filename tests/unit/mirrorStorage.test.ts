import { describe, expect, it } from "vitest";
import { History } from "../../src/save/history";
import { MirrorStorage } from "../../src/save/mirrorStorage";
import { exportSave } from "../../src/save/saveFile";

function memory(init: Record<string, string> = {}): Storage & { failWrites: boolean } {
  const data = new Map(Object.entries(init));
  return {
    failWrites: false,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      if (this.failWrites) throw new Error("quota");
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
}

describe("mirror storage", () => {
  it("starts with what the browser holds", () => {
    const mirror = new MirrorStorage(memory({ "codetd.history": "h", "codetd.stats": "s" }));
    expect(mirror.getItem("codetd.history")).toBe("h");
    expect(mirror.length).toBe(2);
    expect([mirror.key(0), mirror.key(1)]).toEqual(["codetd.history", "codetd.stats"]);
    expect(mirror.key(2)).toBeNull();
  });

  it("keeps everything when the browser wipes storage mid-session, and the next write puts it back", () => {
    const browser = memory({ "codetd.history": "code", "codetd.stats": "stats", "codetd.settings": "settings" });
    const mirror = new MirrorStorage(browser);
    browser.clear();
    const file = JSON.parse(exportSave(mirror)) as { data: Record<string, string> };
    expect(file.data).toEqual({ "codetd.history": "code", "codetd.stats": "stats", "codetd.settings": "settings" });
    mirror.setItem("codetd.progress", "new");
    expect(browser.getItem("codetd.history")).toBe("code");
    expect(browser.getItem("codetd.stats")).toBe("stats");
    expect(browser.getItem("codetd.progress")).toBe("new");
  });

  it("keeps code history readable after a wipe", () => {
    const browser = memory();
    const history = new History(new MirrorStorage(browser));
    history.commit("x = 1", { kind: "deploy", type: "gunner", levelId: "l1" });
    browser.clear();
    expect(history.list()).toHaveLength(1);
  });

  it("leaves values another tab wrote", () => {
    const browser = memory({ "codetd.stats": "mine" });
    const mirror = new MirrorStorage(browser);
    browser.setItem("codetd.stats", "other tab");
    mirror.setItem("codetd.progress", "p");
    expect(browser.getItem("codetd.stats")).toBe("other tab");
    mirror.setItem("codetd.stats", "updated");
    expect(browser.getItem("codetd.stats")).toBe("updated");
  });

  it("removes keys from both, and survives a browser that refuses writes", () => {
    const browser = memory({ "codetd.save": "s" });
    const mirror = new MirrorStorage(browser);
    mirror.removeItem("codetd.save");
    expect(mirror.getItem("codetd.save")).toBeNull();
    expect(browser.getItem("codetd.save")).toBeNull();
    browser.failWrites = true;
    expect(() => mirror.setItem("codetd.stats", "s")).not.toThrow();
    expect(mirror.getItem("codetd.stats")).toBe("s");
  });
});
