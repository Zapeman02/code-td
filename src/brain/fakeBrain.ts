import type { Action, Brain, Decision, DecisionRequest, LogLine, Point, ValidationError, ValidationResult } from "./brain";
import type { UnlockKey } from "../shared/codes";

export class FakeBrain implements Brain {
  decideFn: (req: DecisionRequest) => Action = (req) =>
    req.enemies.length
      ? { kind: "fire", target: { enemyId: req.enemies[0].id }, ammo: "normal", rate: 1 }
      : { kind: "scan", mode: "spin", width: 120, angle: 0, left: 0, right: 0 };
  /** Hook requests; default: the hook is missing, run the ability's default. */
  hookFn: (req: DecisionRequest) => Action = () => ({ kind: "default" });
  installed = new Map<number, string>();
  budgets = new Map<number, number>();
  unlocks: ReadonlySet<UnlockKey> = new Set();
  calls = 0;

  setPath(_points: readonly Point[]): void {}

  setUnlocks(u: ReadonlySet<UnlockKey>): void {
    this.unlocks = u;
  }

  install(id: number, source: string, budget: number): ValidationError[] {
    this.installed.set(id, source);
    this.budgets.set(id, budget);
    return [];
  }

  setCpuBudget(id: number, budget: number): void {
    this.budgets.set(id, budget);
  }

  remove(id: number): void {
    this.installed.delete(id);
    this.budgets.delete(id);
  }

  validate(source: string): ValidationResult {
    return {
      errors: source.includes("def action") ? [] : [{ line: 1, col: 0, message: "Define action" }],
      lines: source.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#")).length,
    };
  }

  /** Rough stand-in: tokens of newSource not found in oldSource (as a multiset). */
  diffTokens(oldSource: string, newSource: string): number {
    const tokens = (s: string): string[] => s.split("\n").filter((l) => !l.trim().startsWith("#")).join(" ").match(/\w+|[^\s\w]/g) ?? [];
    const pool = new Map<string, number>();
    for (const t of tokens(oldSource)) pool.set(t, (pool.get(t) ?? 0) + 1);
    let changed = 0;
    for (const t of tokens(newSource)) {
      const n = pool.get(t) ?? 0;
      if (n > 0) pool.set(t, n - 1);
      else changed++;
    }
    return changed;
  }

  decide(reqs: readonly DecisionRequest[]): { decisions: Decision[]; logs: LogLine[] } {
    this.calls++;
    return { decisions: reqs.map((r) => ({ turretId: r.turretId, action: r.hook ? this.hookFn(r) : this.decideFn(r), hook: r.hook, ops: 1 })), logs: [] };
  }
}
