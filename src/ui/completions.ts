import type { Completion, CompletionContext, CompletionResult } from "@codemirror/autocomplete";
import { API_ENTRIES, type ApiEntry } from "../data/apiDocs";
import { TURRETS } from "../data/towers";
import { SCAN_MODES, TIER_NAMES, TRAITS, type TurretType, type UnlockKey } from "../shared/codes";

export interface CompletionScope {
  turretType(): TurretType | null;
  unlocks(): readonly string[];
}

const WORD = /^\w*$/;
const DOTTED = /^[\w.]*$/;
const ENEMY_BASE = /^(e|enemy|target|best|first|weakest|closest)$|\]$/;

interface Option {
  label: string;
  info?: string;
  unlock?: UnlockKey;
  type: string;
}

function attrOptions(group: ApiEntry["group"]): Option[] {
  return API_ENTRIES.filter((e) => e.group === group).flatMap((e) =>
    e.label.split(" ").map((l) => ({ label: l.replace(/^\./, ""), info: e.summary, unlock: e.unlock, type: "property" })),
  );
}

const TURRET_ATTRS = attrOptions("turret");
const ENEMY_ATTRS = attrOptions("enemy");
const GLOBALS: Option[] = [
  ...API_ENTRIES.filter((e) => e.group === "actions" || e.id === "print" || e.id === "predict").map((e) => ({
    label: e.id,
    info: e.summary,
    unlock: e.unlock,
    type: "function",
  })),
  { label: "Ammo", info: "Ammo types: Ammo.normal …", type: "class" },
  { label: "Scan", info: "Scan modes: Scan.spin …", type: "class" },
  { label: "Trait", info: "Enemy traits: Trait.armored …", unlock: "traits", type: "class" },
  { label: "Tier", info: "Upgrade tiers for turret.has(): Tier.a1 … Tier.b3", type: "class" },
];
const KWARGS: Record<string, Option[]> = {
  fire: [
    { label: "ammo=", type: "keyword" },
    { label: "rate=", unlock: "thermal", type: "keyword" },
  ],
  scan: ["width=", "angle=", "arc=", "clockwise="].map((label) => ({ label, type: "keyword" })),
};

/** Name of the call the cursor is inside, looking back on this line only. */
function enclosingCall(text: string): string | null {
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    const c = text[i];
    if (c === ")" || c === "]") depth++;
    else if (c === "[") depth--;
    else if (c === "(") {
      if (depth === 0) {
        return /(\w+)\s*$/.exec(text.slice(0, i))?.[1] ?? null;
      }
      depth--;
    }
  }
  return null;
}

export function createCompletions(scope: CompletionScope): (ctx: CompletionContext) => CompletionResult | null {
  const visible = (opts: readonly Option[]): Completion[] => {
    const owned = scope.unlocks();
    return opts.filter((o) => !o.unlock || owned.includes(o.unlock)).map(({ label, info, type }) => ({ label, info, type }));
  };
  const ammo = (): string[] => {
    const type = scope.turretType();
    return type ? [...TURRETS[type].ammo] : [];
  };
  const members = (name: string): string[] => {
    if (name === "Ammo") return ammo();
    if (name === "Scan") return [...SCAN_MODES];
    if (name === "Tier") return [...TIER_NAMES];
    return scope.unlocks().includes("traits") ? [...TRAITS] : [];
  };
  const full = (name: string, values: readonly string[]): Completion[] =>
    values.map((v) => ({ label: `${name}.${v}`, type: "enum" }));

  return (ctx) => {
    const enumMember = ctx.matchBefore(/\b(Ammo|Scan|Trait|Tier)\.\w*$/);
    if (enumMember) {
      const dot = enumMember.text.indexOf(".");
      const options = members(enumMember.text.slice(0, dot)).map((label) => ({ label, type: "enum" }));
      return options.length ? { from: enumMember.from + dot + 1, options, validFor: WORD } : null;
    }

    const attr = ctx.matchBefore(/[\w\]]+\.\w*$/);
    if (attr) {
      const dot = attr.text.lastIndexOf(".");
      const base = attr.text.slice(0, dot);
      const opts = base === "turret" ? TURRET_ATTRS : ENEMY_BASE.test(base) ? ENEMY_ATTRS : null;
      return opts ? { from: attr.from + dot + 1, options: visible(opts), validFor: WORD } : null;
    }

    const typed = (/[\w.]*$/.exec(ctx.state.sliceDoc(ctx.state.doc.lineAt(ctx.pos).from, ctx.pos))?.[0] ?? "").length;
    if (ctx.matchBefore(/\bammo\s*=\s*[\w.]*$/)) return { from: ctx.pos - typed, options: full("Ammo", ammo()), validFor: DOTTED };
    if (ctx.matchBefore(/\bscan\(\s*[\w.]*$/)) return { from: ctx.pos - typed, options: full("Scan", SCAN_MODES), validFor: DOTTED };

    const word = ctx.matchBefore(/\w+$/);
    if (!word && !ctx.explicit) return null;
    const from = word?.from ?? ctx.pos;
    const line = ctx.state.doc.lineAt(ctx.pos);
    const call = enclosingCall(line.text.slice(0, from - line.from));
    const options = visible(GLOBALS);
    if (call && KWARGS[call]) options.unshift(...visible(KWARGS[call]));
    return { from, options, validFor: WORD };
  };
}
