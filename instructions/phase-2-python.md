# Phase 2 — Python runtime, sandbox and PyBrain

Project: `/Users/kasperback/Desktop/Projects/code-td`. Read `PLAN.md` section 4 for context, but THIS file is the spec. Where they differ, this file wins.

## Rules
- Do NOT touch: `src/data/*`, `src/shared/*`, `src/brain/brain.ts`, configs, `package.json`. Do not install anything.
- Another agent works in `src/sim/`, `src/brain/fakeBrain.ts` and `tests/unit/sim*.test.ts` at the same time. Do not touch those.
- TypeScript strict, no `any` (use `unknown` + narrowing or the Pyodide types). Python: clean, typed where cheap, no comments unless they explain *why*.
- When done: `npx tsc --noEmit` and `npx vitest run tests/unit/brain.test.ts tests/unit/sandbox.test.ts` must pass. Do not run Playwright.
- Pyodide version is 314.x (CPython 3.14). Only use the stdlib modules `ast`, `tokenize`, `io`, `math`, `sys`.

## Files to create
- `src/brain/python/runtime.py` — all Python.
- `src/brain/pyBrain.ts` — TS wrapper implementing `Brain` from `src/brain/brain.ts`.
- `tests/unit/pyodide.ts` — shared test helper: `export async function loadTestBrain(): Promise<PyBrain>` (caches one Pyodide instance per test file; create a fresh `PyBrain` on it each call is fine if `PyBrain` resets runtime state in its constructor by calling `reset()`).
- `tests/unit/brain.test.ts`, `tests/unit/sandbox.test.ts`.

Loading in tests (Node): `import { loadPyodide } from "pyodide"; const py = await loadPyodide();`.
Runtime source: `import runtimeSource from "../brain/python/runtime.py?raw";` (works in Vite and Vitest; `vite/client` types declare `*?raw`).

## Shared constants (Python mirrors of TS data — keep in sync)
```python
TRAIT_BITS = [(1, "armored"), (2, "shielded"), (4, "fast"), (8, "splitter"), (16, "camo"), (32, "regen"), (64, "boss")]
AMMO_CODES = {"normal": 0, "pierce": 1, "explosive": 2, "cryo": 3}
SCAN_CODES = {"spin": 0, "sweep": 1, "hold": 2}
TURRET_TYPES = ["gunner", "cannon", "sniper", "cryo"]          # index = type code
ATTR_UNLOCK = {"hp": "health", "max_hp": "health", "traits": "traits", "progress": "tracking",
               "speed": "tracking", "distance": "tracking", "heat": "thermal", "memory": "memory"}
FUNC_UNLOCK = {"predict": "predictor"}
FIRE_KW_UNLOCK = {"rate": "thermal"}
UNLOCK_NAMES = {"health": "Health Sensor", "traits": "Trait Scanner", "tracking": "Tracking",
                "thermal": "Thermal Sensor", "memory": "Memory Module", "radar": "Radar", "predictor": "Predictor"}
BASE_ATTRS = {"id", "x", "y", "angle", "type", "level"}
SAFE_METHODS = {"append", "pop", "insert", "remove", "index", "count", "sort", "reverse", "copy", "clear",
                "get", "keys", "values", "items", "setdefault", "update", "add", "discard",
                "lower", "upper", "startswith", "endswith", "strip", "split"}
ALLOWED_ATTRS = BASE_ATTRS | set(ATTR_UNLOCK) | SAFE_METHODS
BANNED_NAMES = {"eval", "exec", "open", "compile", "getattr", "setattr", "delattr", "globals", "locals",
                "vars", "dir", "type", "object", "input", "help", "breakpoint", "memoryview", "bytearray",
                "bytes", "super", "classmethod", "staticmethod", "property", "id", "hash", "iter", "next",
                "format", "exit", "quit", "__import__"}
MAX_SOURCE_CHARS = 5000
MAX_SEQ = 10_000
MAX_ADD_SEQ = 100_000
MAX_INT_BITS = 4096
MAX_PRINT_LINES = 20
MAX_PRINT_CHARS = 200
MAX_MEMORY_KEYS = 100
CPU_STALL = 0.5
ERROR_STALL = 1.0
RECURSION_LIMIT = 150
```

## runtime.py

### Exceptions
```python
class CpuLimit(BaseException): ...      # BaseException so nothing in player code can swallow it
class LockedError(Exception): ...
class SizeLimit(Exception): ...
```

### Global state
`UNLOCKS: set[str]`, `PATH: list[tuple[float, float, float]]` (x, y, cumulative distance), `SLOTS: dict[int, Slot]`, `_ops = [0, 0]` (used, budget), `_prints: list[str]`, `_print_overflow = [False]`.
`reset()` clears all of it.

### Guards (injected into player code)
```python
def _tick():
    _ops[0] += 1
    if _ops[0] > _ops[1]:
        raise CpuLimit()

def _guard_iter(it):           # wraps comprehension iterables
    for x in it:
        _tick()
        yield x

def _seq_len(v): return len(v) if isinstance(v, (str, list, tuple)) else -1

def _guard_mul(a, b):
    la, lb = _seq_len(a), _seq_len(b)
    if la >= 0 and isinstance(b, int) and la * b > MAX_SEQ: raise SizeLimit("result too large")
    if lb >= 0 and isinstance(a, int) and lb * a > MAX_SEQ: raise SizeLimit("result too large")
    if isinstance(a, int) and isinstance(b, int) and a.bit_length() + b.bit_length() > MAX_INT_BITS: raise SizeLimit("number too large")
    return a * b

def _guard_pow(a, b):
    if isinstance(a, int) and isinstance(b, int) and b > 0 and a.bit_length() * b > MAX_INT_BITS: raise SizeLimit("number too large")
    return a ** b

def _guard_lshift(a, b):
    if isinstance(b, int) and b > MAX_INT_BITS: raise SizeLimit("number too large")
    return a << b

def _guard_add(a, b):
    la, lb = _seq_len(a), _seq_len(b)
    if la >= 0 and lb >= 0 and la + lb > MAX_ADD_SEQ: raise SizeLimit("result too large")
    return a + b

def _guard_mod(a, b):
    if isinstance(a, str): raise SizeLimit("% string formatting is not allowed, use f-strings")
    return a % b

def _guard_range(*args):
    r = range(*args)
    if len(r) > MAX_SEQ: raise SizeLimit(f"range too large (max {MAX_SEQ})")
    return r
```
Injected names (players can never write names starting with `_`, so they can't touch these): `_tick`, `_guard_iter`, `_guard_mul`, `_guard_pow`, `_guard_lshift`, `_guard_add`, `_guard_mod`.

### Safe builtins (the ONLY builtins player code gets)
```python
SAFE_BUILTINS = {
  "len": len, "range": _guard_range, "min": min, "max": max, "abs": abs, "sum": sum, "sorted": sorted,
  "reversed": reversed, "enumerate": enumerate, "zip": zip, "any": any, "all": all, "round": round,
  "int": int, "float": float, "str": str, "bool": bool, "list": list, "dict": dict, "set": set,
  "tuple": tuple, "isinstance": isinstance, "map": map, "filter": filter,
  "sqrt": math.sqrt, "atan2": math.atan2, "hypot": math.hypot, "sin": math.sin, "cos": math.cos,
  "degrees": math.degrees, "radians": math.radians, "floor": math.floor, "ceil": math.ceil, "pi": math.pi,
}
```
Plus per-player globals: `print`, `fire`, `wait`, `scan`, `predict` (see below).

### Game objects
```python
class Enemy:
    __slots__ = ("id", "x", "y", "_hp", "_max_hp", "_traits", "_progress", "_speed", "_distance", "_dist")
    # properties hp, max_hp, traits, progress, speed, distance → call _require(attr) then return the private value
    # traits returns frozenset of names from the bitmask
    # __repr__ → "Enemy#12"
class Turret:
    __slots__ = ("id", "x", "y", "angle", "type", "level", "_heat", "_memory")
    # properties heat, memory → _require(attr)
def _require(attr):
    key = ATTR_UNLOCK[attr]
    if key not in UNLOCKS:
        raise LockedError(f'.{attr} is locked, buy "{UNLOCK_NAMES[key]}" in the API Black Market')
```

### Actions
```python
class Action:
    __slots__ = ("kind", "a", "b", "c", "d", "e")   # kind: 1 fire enemy, 2 fire point, 3 wait, 4 scan

def fire(target, ammo="normal", rate=1.0):
    # target: Enemy → kind 1 (a=id); tuple/list of 2 numbers → kind 2 (a=x, b=y); else TypeError("fire() target must be an enemy or (x, y)")
    # ammo: str in AMMO_CODES else ValueError(f'unknown ammo "{ammo}" (normal, pierce, explosive, cryo)')
    # rate: must be int/float; if rate != 1.0 and "thermal" not in UNLOCKS → LockedError for rate
    # store ammo code and float(rate)
def wait(seconds): number else TypeError → kind 3
def scan(mode, width=120, angle=0, left=0, right=90): mode in SCAN_CODES else ValueError(f'unknown scan mode "{mode}" (spin, sweep, hold)'); numbers → kind 4
def predict(e, seconds):
    # requires "predictor" unlock (LockedError otherwise). e must be Enemy.
    # d = e._dist + e._speed * seconds → (x, y) by walking PATH (clamp to ends). Returns a tuple of 2 floats.
```

### Validation — `validate(source) -> (list[(line, col, msg)], tokens)`
1. If `len(source) > MAX_SOURCE_CHARS` → `[(1, 0, f"Code too long (max {MAX_SOURCE_CHARS} characters)")]`, tokens 0.
2. Token count: `tokenize.generate_tokens(io.StringIO(source).readline)`, count tokens whose type is NOT in `{COMMENT, NL, NEWLINE, INDENT, DEDENT, ENDMARKER, ENCODING}`. On any tokenize error, tokens = 0 (parse will report).
3. `ast.parse(source)`; `SyntaxError` → `[(e.lineno or 1, e.offset or 0, f"SyntaxError: {e.msg}")]`.
4. Walk with `ast.walk` and collect errors (line = `node.lineno` if present else 1, col = `col_offset`):
   - **Node whitelist**: the node's class must be in this set, else `"{ClassName} is not allowed"`:
     `Module FunctionDef arguments arg Return Assign AugAssign For While If Break Continue Pass Expr BoolOp BinOp UnaryOp Lambda IfExp Dict Set List Tuple ListComp SetComp DictComp GeneratorExp comprehension Compare Call keyword JoinedStr FormattedValue Constant Attribute Subscript Slice Starred Name NamedExpr Load Store And Or Add Sub Mult Div FloorDiv Mod Pow LShift RShift BitOr BitXor BitAnd Not Invert UAdd USub Eq NotEq Lt LtE Gt GtE Is IsNot In NotIn`
   - `FunctionDef` with `decorator_list` → `"Decorators are not allowed"`; with `returns` annotation or arg annotations → `"Type annotations are not allowed"`.
   - `FormattedValue` with `format_spec` → `"Format specs in f-strings are not allowed"`.
   - `Name` whose id starts with `_` → `"Names starting with _ are not allowed"`; id in `BANNED_NAMES` → `"'{id}' is not allowed"`; id in `FUNC_UNLOCK` and unlock missing → `"predict() is locked, buy \"Predictor\" in the API Black Market"`.
   - `Attribute`: attr starts with `_` → `"Names starting with _ are not allowed"`; attr not in `ALLOWED_ATTRS` → `"Unknown attribute '.{attr}'"`; attr in `ATTR_UNLOCK` and unlock missing → `".{attr} is locked, buy \"{name}\" in the API Black Market"`.
   - `arg` whose name starts with `_` → same underscore error.
   - `Constant` str containing `"__"` → `"Strings containing __ are not allowed"`.
   - `Call` to Name `fire` with keyword in `FIRE_KW_UNLOCK` whose unlock is missing → `"rate= is locked, buy \"Thermal Sensor\" in the API Black Market"`.
5. Top level (`tree.body`): each statement must be `FunctionDef`, `Assign`, or `Expr` whose value is a str `Constant` → else `"Only functions and constants are allowed at the top level"`.
6. Must contain a top-level `FunctionDef` named `action` with exactly 2 positional args, no defaults, no `*args`/`**kwargs`/kw-only → else `(1, 0, "Define the function: def action(turret, enemies):")`.
7. Deduplicate, sort by (line, col). Return `(errors, tokens)`.

### Instrumentation — `class _Instrument(ast.NodeTransformer)`
Applied after validation passed:
- `FunctionDef`: `generic_visit`, then insert `Expr(Call(Name("_tick")))` at body index 0.
- `For` / `While`: `generic_visit`, then insert the tick at index 0 of `body`.
- `Lambda`: `generic_visit`, then `body = Subscript(Tuple([Call(_tick), body]), Constant(1))`.
- `comprehension`: `generic_visit`, then `iter = Call(Name("_guard_iter"), [iter])`.
- `BinOp` with op `Mult`/`Pow`/`LShift`/`Add`/`Mod`: `generic_visit`, then return `Call(Name("_guard_mul"|"_guard_pow"|"_guard_lshift"|"_guard_add"|"_guard_mod"), [left, right])`.
- `AugAssign` with those ops: return `Assign(targets=[target], value=Call(guard, [load_copy_of_target, value]))`, where `load_copy_of_target` is a deep copy of the target with `ctx=Load()` on the outer node (for Name/Attribute/Subscript).
- Finish with `ast.copy_location` on replacements and `ast.fix_missing_locations(tree)`.

### Slots and install — `install(turret_id, source, budget) -> list[(line, col, msg)]`
1. `errors, _ = validate(source)`; if errors → return them (nothing installed).
2. Instrument, `compile(tree, "<turret>", "exec")`.
3. Globals `g = {"__builtins__": SAFE_BUILTINS, "_tick": _tick, "_guard_iter": ..., all guards, "fire": fire, "wait": wait, "scan": scan, "predict": predict, "print": _print}`.
4. Execute top level with the CPU budget active (`_ops = [0, budget]`) and the recursion guard (below). Any exception → return `[(line, 0, f"{type(e).__name__}: {e}")]` (line from traceback, see "Error lines"); `CpuLimit` → `(1, 0, "CPU limit exceeded at top level")`.
5. `SLOTS[turret_id] = Slot(action=g["action"], budget=budget, memory={})` (replaces any old slot, memory reset). Return `[]`.

`set_budget(turret_id, budget)`, `remove(turret_id)`, `set_unlocks(list_of_keys)`, `set_path(flat_xy_list)` (builds PATH with cumulative distances).

`_print(*args)`: joins `str(a)` with spaces, truncates to `MAX_PRINT_CHARS`, appends to `_prints` while `len(_prints) < MAX_PRINT_LINES`, else sets `_print_overflow[0] = True`.

### Recursion guard
Around every player call (top-level exec and `action` calls): `old = sys.getrecursionlimit(); sys.setrecursionlimit(len(_stack_depth()) + RECURSION_LIMIT)` and restore in `finally`. `_stack_depth()` = count frames via `sys._getframe()` walking `f_back`. (This keeps runtime frames working while capping player recursion.)

### Error lines
From the exception traceback, walk `tb.tb_next` and keep the last frame whose `tb_frame.f_code.co_filename == "<turret>"`; line = `tb_lineno`. Default 1.

### Batch decide — `decide(buf, n_turrets) -> [results, logs]`
`buf` is a JS `Float64Array` (arrives as a JsProxy): `data = buf.to_py().tolist()`.
Layout per turret: header 8 numbers `[turretId, x, y, angle, heat, level, typeCode, nEnemies]`, then `nEnemies` × 10 numbers `[id, hp, maxHp, traitsMask, progress, speed, distance, pathDist, x, y]`.
For each turret:
1. `slot = SLOTS.get(id)`; missing → result error (stall ERROR_STALL) + log error `"No code installed"`.
2. Build `Turret` and a fresh Python list of `Enemy` (ids as int).
3. `_ops[:] = [0, slot.budget]`, clear prints/overflow. Call `slot.action(turret, enemies)` with the recursion guard.
4. Outcomes:
   - `CpuLimit` → error stall `CPU_STALL`, log warn `f"CPU limit exceeded ({_ops[0]}/{slot.budget} ops)"`.
   - `KeyboardInterrupt` → error stall `ERROR_STALL`, log error `"Execution timeout"`.
   - any other `BaseException` (incl. RecursionError, MemoryError, LockedError, SizeLimit) → error stall `ERROR_STALL`, log error `f"line {line}: {type(e).__name__}: {e}"`.
   - return value not an `Action` → error stall, log error `"action() must return fire(...), wait(...) or scan(...)"`.
5. Memory check (only if `"memory" in UNLOCKS`): `len(slot.memory) <= MAX_MEMORY_KEYS` and every key is `str`/`int` and every value is `int/float/str/bool/None` → else error stall, log error `"turret.memory may hold max 100 simple values (int, float, str, bool, None)"`, and `slot.memory.clear()`.
6. Prints → logs level info (one log per line); overflow → one warn `"Print limit reached (20 lines per call)"`.
7. Result record (8 numbers): `[turretId, kind, p1, p2, p3, p4, p5, ops]`
   - error: kind 0, p1 = stall
   - fire enemy: kind 1, p1 = enemy id, p2 = ammo code, p3 = rate
   - fire point: kind 2, p1 = x, p2 = y, p3 = ammo code, p4 = rate
   - wait: kind 3, p1 = seconds
   - scan: kind 4, p1 = mode code, p2 = width, p3 = angle, p4 = left, p5 = right
   unused params = 0.
Return `[results_flat_list, logs]` where logs = list of `[turretId, levelCode, text]` (0 info, 1 warn, 2 error).

## pyBrain.ts
```ts
import type { PyodideAPI } from "pyodide";   // check the actual exported type name in node_modules/pyodide/pyodide.d.ts and use it
export class PyBrain implements Brain {
  constructor(private readonly py: PyodideAPI)   // runs runtimeSource once (guard with a flag on the instance so re-creating on the same Pyodide is OK), calls reset(), caches PyProxy functions
  setInterruptBuffer(buffer: Int32Array): void   // py.setInterruptBuffer(buffer)
  // Brain methods:
  setPath(points)          // flat [x0, y0, x1, y1, ...]
  setUnlocks(unlocks)      // [...unlocks]
  install(id, source, budget): ValidationError[]
  setCpuBudget(id, budget); remove(id)
  validate(source): ValidationResult
  decide(requests): { decisions; logs }
}
```
- Encode requests into ONE `Float64Array` (compute total length first, then fill). typeCode = index in `TURRET_TYPES` from `src/shared/codes.ts`.
- Call the cached `decide` PyProxy; convert result with `.toJs()`; always `.destroy()` returned PyProxies (use try/finally).
- Decode results into `Decision[]` (`Action` objects as in `brain.ts`; ammo/mode codes back to strings using `AMMO_TYPES`/`SCAN_MODES` index).
- If the Python call itself throws (e.g. an interrupt landed outside player code), return an error decision (stall 1) for every request plus one error log per turret `"Execution timeout"`. Never throw from `decide`.
- Convert all Python returns to plain JS values; no PyProxy may leak out of PyBrain.

## Tests
### `tests/unit/brain.test.ts`
1. `DEFAULT_CODE` validates with no errors; tokens > 0; comments don't add tokens (`DEFAULT_CODE + "# hello world\n"` has the same token count).
2. Syntax error reports the right line.
3. Missing `action` → "Define the function" error.
4. Locked: `e.hp` without health → error mentioning "Health Sensor"; after `setUnlocks(new Set(["health"]))` it validates. Same for `rate=` (Thermal Sensor) and `predict` (Predictor).
5. decide with DEFAULT_CODE: with enemies → fire at first enemy id, ammo normal, rate 1; without enemies → scan spin width 120.
6. Code returning `fire(e, ammo="pierce")` → ammo "pierce".
7. `wait(0.5)` → wait action.
8. Batch of 3 turrets returns 3 decisions in order.
9. Runtime error (`return enemies[5]` with 1 enemy) → error action + error log containing `line 2` (whatever line it is in your source) and `IndexError`.
10. CPU: `while True: pass` inside action → error action, warn log containing "CPU limit exceeded"; with budget 150.
11. `print("hi")` → info log "hi"; 25 prints → 20 logs + one warn.
12. Memory: with memory unlocked, a counter stored in `turret.memory` increases across two decide calls.
13. `predict` returns a point further along the path for a moving enemy.

### `tests/unit/sandbox.test.ts` — every one must be rejected by validation OR fail safely at runtime (error action, no exception thrown in JS, other turrets still work afterwards):
- `import os`, `from js import document`, `__import__("js")`
- `().__class__.__bases__[0].__subclasses__()`
- `getattr(turret, "x")`, `eval("1")`, `exec("x=1")`, `open("f")`, `globals()`, `type(1)`
- `s = "__cla" + "ss__"` then anything (string literal containing `__` rejected → test `"__"` literal is rejected)
- `turret.__dict__`, `e._hp`, `enemies.__len__()`
- `class A: pass`, `try: pass\nexcept: pass`, `with x: pass`, `global x`, `def f(): yield 1`, `async def f(): pass`
- `"x".format(1)`, `"%s" % 1` (runtime SizeLimit), `f"{1:>99999999}"`
- `[0] * 10**9` (runtime SizeLimit), `2 ** 10**9`, `1 << 10**9`, `range(10**9)`, `s = "a"` then `for i in range(40): s = s + s` (CPU or SizeLimit)
- deep recursion `def f(n): return f(n+1)` called in action → error, no crash
- `[x for x in range(10000) for y in range(10000)]` → CPU limit
- mutating `enemies.clear()` or `turret.x = 5` → must not throw into JS (Turret has `__slots__` but setting `x` is allowed on a fresh copy — just assert JS sees a normal decision/error and the next decide call works)
- After all of the above, a normal turret in the same batch still returns a correct fire decision.

## Done when
`npx tsc --noEmit` passes and both test files pass. Report: files created, test counts, deviations (with why), and the measured time of one `decide` call for 40 turrets × 20 enemies each with DEFAULT_CODE (warm, average of 20 runs).
