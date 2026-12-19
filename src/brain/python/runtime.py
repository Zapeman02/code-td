import ast
import difflib
import io
import math
import sys
import tokenize

TRAIT_BITS = [(1, "armored"), (2, "shielded"), (4, "fast"), (8, "splitter"), (16, "camo"), (32, "regen"), (64, "boss")]
AMMO_CODES = {"normal": 0, "pierce": 1, "explosive": 2, "cryo": 3}
SCAN_CODES = {"spin": 0, "sweep": 1, "hold": 2}
TURRET_TYPES = ["gunner", "cannon", "sniper", "cryo", "missile", "purifier", "barricade", "radar", "spotter"]
HOOKS = ["shotgun", "mortar", "guide"]
HOOK_NAMES = {h: "guide" if h == "guide" else f"on_{h}" for h in HOOKS}
HOOK_FUNCS = set(HOOK_NAMES.values())
# Upgrade-ability hooks: they come with bought tiers, so they don't count toward the line star.
ABILITY_FUNCS = HOOK_FUNCS - {"guide"}
ENUMS = {"Ammo": tuple(AMMO_CODES), "Scan": tuple(SCAN_CODES), "Trait": tuple(n for _, n in TRAIT_BITS),
         "Tier": ("a1", "a2", "a3", "b1", "b2", "b3")}
ATTR_UNLOCK = {"hp": "health", "max_hp": "health", "traits": "traits", "progress": "tracking",
               "speed": "tracking", "max_speed": "tracking", "distance": "tracking", "heat": "thermal", "cooling": "thermal", "memory": "memory"}
FUNC_UNLOCK = {"predict": "predictor"}
FIRE_KW_UNLOCK = {"rate": "thermal"}
UNLOCK_NAMES = {"health": "Health Sensor", "traits": "Trait Scanner", "tracking": "Tracking",
                "thermal": "Thermal Sensor", "memory": "Memory Module", "predictor": "Predictor"}
BASE_ATTRS = {"id", "x", "y", "angle", "home", "nearest_road", "type", "level", "has", "fuel"}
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

ALLOWED_NODES = frozenset(getattr(ast, n) for n in (
    "Module FunctionDef arguments arg Return Assign AugAssign For While If Break Continue Pass Expr BoolOp BinOp "
    "UnaryOp Lambda IfExp Dict Set List Tuple ListComp SetComp DictComp GeneratorExp comprehension Compare Call "
    "keyword JoinedStr FormattedValue Constant Attribute Subscript Slice Starred Name NamedExpr Load Store And Or "
    "Add Sub Mult Div FloorDiv Mod Pow LShift RShift BitOr BitXor BitAnd Not Invert UAdd USub Eq NotEq Lt LtE Gt "
    "GtE Is IsNot In NotIn").split())

IGNORED_TOKENS = {tokenize.COMMENT, tokenize.NL, tokenize.NEWLINE, tokenize.INDENT, tokenize.DEDENT,
                  tokenize.ENDMARKER}
_encoding_token = getattr(tokenize, "ENCODING", None)
if _encoding_token is not None:
    IGNORED_TOKENS.add(_encoding_token)

UNDERSCORE_MSG = "Names starting with _ are not allowed"
LOCKED_HINT = "unlocks in a later level"


class _Choice:
    __slots__ = ("group", "name")

    def __init__(self, group, name):
        self.group = group
        self.name = name

    def __repr__(self):
        return f"{self.group}.{self.name}"


def _make_enum(name, members):
    return type(name, (), {"__slots__": (), "__repr__": lambda self: name,
                           **{m: _Choice(name, m) for m in members}})()


ENUM_OBJECTS = {name: _make_enum(name, members) for name, members in ENUMS.items()}
TRAIT_CHOICES = [(bit, getattr(ENUM_OBJECTS["Trait"], name)) for bit, name in TRAIT_BITS]
DEFAULT_AMMO = ENUM_OBJECTS["Ammo"].normal


def _choice(value, group, what):
    if not isinstance(value, _Choice) or value.group != group:
        raise TypeError(f"{what} must be one of {_enum_choices(group)}")
    return value.name


def _string_choice_error(node, group):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        if node.value in ENUMS[group]:
            return f'Use {group}.{node.value} instead of "{node.value}"'
        return f'Unknown {group.lower()} "{node.value}" (use {_enum_choices(group)})'
    return None


def _enum_choices(name):
    return ", ".join(f"{name}.{m}" for m in ENUMS[name])


class CpuLimit(BaseException):
    pass


class LockedError(Exception):
    pass


class SizeLimit(Exception):
    pass


UNLOCKS: set[str] = set()
PATH: list[tuple[float, float, float]] = []
SLOTS: dict[int, "Slot"] = {}
_ops = [0, 0]
_home = [0.0]
_prints: list[str] = []
_print_overflow = [False]


def reset():
    UNLOCKS.clear()
    PATH.clear()
    SLOTS.clear()
    _ops[:] = [0, 0]
    _prints.clear()
    _print_overflow[0] = False


def _tick():
    _ops[0] += 1
    if _ops[0] > _ops[1]:
        raise CpuLimit()


def _guard_iter(it):
    for x in it:
        _tick()
        yield x


def _seq_len(v):
    return len(v) if isinstance(v, (str, list, tuple)) else -1


def _guard_mul(a, b):
    la, lb = _seq_len(a), _seq_len(b)
    if la >= 0 and isinstance(b, int) and la * b > MAX_SEQ:
        raise SizeLimit("result too large")
    if lb >= 0 and isinstance(a, int) and lb * a > MAX_SEQ:
        raise SizeLimit("result too large")
    if isinstance(a, int) and isinstance(b, int) and a.bit_length() + b.bit_length() > MAX_INT_BITS:
        raise SizeLimit("number too large")
    return a * b


def _guard_pow(a, b):
    if isinstance(a, int) and isinstance(b, int) and b > 0 and a.bit_length() * b > MAX_INT_BITS:
        raise SizeLimit("number too large")
    return a ** b


def _guard_lshift(a, b):
    if isinstance(b, int) and b > MAX_INT_BITS:
        raise SizeLimit("number too large")
    return a << b


def _guard_add(a, b):
    la, lb = _seq_len(a), _seq_len(b)
    if la >= 0 and lb >= 0 and la + lb > MAX_ADD_SEQ:
        raise SizeLimit("result too large")
    return a + b


def _guard_mod(a, b):
    if isinstance(a, str):
        raise SizeLimit("% string formatting is not allowed, use f-strings")
    return a % b


def _guard_range(*args):
    r = range(*args)
    if len(r) > MAX_SEQ:
        raise SizeLimit(f"range too large (max {MAX_SEQ})")
    return r


def _print(*args):
    if len(_prints) < MAX_PRINT_LINES:
        _prints.append(" ".join(str(a) for a in args)[:MAX_PRINT_CHARS])
    else:
        _print_overflow[0] = True


def _require(attr):
    key = ATTR_UNLOCK[attr]
    if key not in UNLOCKS:
        raise LockedError(f'.{attr} is locked, "{UNLOCK_NAMES[key]}" {LOCKED_HINT}')


class Enemy:
    __slots__ = ("id", "x", "y", "_hp", "_max_hp", "_traits", "_progress", "_speed", "_distance", "_dist", "_max_speed")

    def __init__(self, id, x, y, hp, max_hp, traits, progress, speed, distance, dist, max_speed):
        self.id = id
        self.x = x
        self.y = y
        self._hp = hp
        self._max_hp = max_hp
        self._traits = traits
        self._progress = progress
        self._speed = speed
        self._distance = distance
        self._dist = dist
        self._max_speed = max_speed

    @property
    def hp(self):
        _require("hp")
        return self._hp

    @property
    def max_hp(self):
        _require("max_hp")
        return self._max_hp

    @property
    def traits(self):
        _require("traits")
        return frozenset(choice for bit, choice in TRAIT_CHOICES if self._traits & bit)

    @property
    def progress(self):
        _require("progress")
        return self._progress

    @property
    def speed(self):
        _require("speed")
        return self._speed

    @property
    def max_speed(self):
        _require("max_speed")
        return self._max_speed

    @property
    def distance(self):
        _require("distance")
        return self._distance

    def __repr__(self):
        return f"Enemy#{self.id}"


class Turret:
    __slots__ = ("id", "x", "y", "angle", "home", "nearest_road", "type", "level", "_heat", "_cooling", "_memory", "_owned")

    def __init__(self, id, x, y, angle, home, nearest_road, type, tiers, heat, cooling, memory):
        self.id = id
        self.x = x
        self.y = y
        self.angle = angle
        self.home = home
        self.nearest_road = nearest_road
        self.type = type
        self.level = tiers[0] + tiers[1]
        self._heat = heat
        self._cooling = cooling
        self._memory = memory
        self._owned = frozenset([f"a{i}" for i in range(1, tiers[0] + 1)] + [f"b{i}" for i in range(1, tiers[1] + 1)])

    def has(self, tier):
        return _choice(tier, "Tier", "has()") in self._owned

    @property
    def heat(self):
        _require("heat")
        return self._heat

    @property
    def cooling(self):
        _require("cooling")
        return self._cooling

    @property
    def memory(self):
        _require("memory")
        return self._memory


class Missile:
    __slots__ = ("id", "x", "y", "angle", "fuel")

    def __init__(self, id, x, y, angle, fuel):
        self.id = id
        self.x = x
        self.y = y
        self.angle = angle
        self.fuel = fuel


class Action:
    __slots__ = ("kind", "a", "b", "c", "d", "e")

    def __init__(self, kind, a=0.0, b=0.0, c=0.0, d=0.0, e=0.0):
        self.kind = kind
        self.a = a
        self.b = b
        self.c = c
        self.d = d
        self.e = e


def _num(v, what):
    if not isinstance(v, (int, float)):
        raise TypeError(f"{what} must be a number")
    f = float(v)
    if not math.isfinite(f):
        raise ValueError(f"{what} must be a finite number")
    return f


def fire(target, ammo=DEFAULT_AMMO, rate=1.0):
    code = AMMO_CODES[_choice(ammo, "Ammo", "ammo")]
    rate = _num(rate, "rate")
    if rate != 1.0 and "thermal" not in UNLOCKS:
        raise LockedError(f'rate= is locked, "{UNLOCK_NAMES["thermal"]}" {LOCKED_HINT}')
    if isinstance(target, Enemy):
        return Action(1, target.id, code, rate)
    if isinstance(target, (tuple, list)) and len(target) == 2:
        return Action(2, _num(target[0], "x"), _num(target[1], "y"), code, rate)
    raise TypeError("fire() target must be an enemy or (x, y)")


def fire_at(x, y, ammo=DEFAULT_AMMO, rate=1.0):
    return fire((x, y), ammo, rate)


def wait(seconds):
    return Action(3, _num(seconds, "seconds"))


SCAN_CCW = 10
MAX_ARC = 350


def scan(mode, width=120, angle=None, arc=90, clockwise=True, left=None, right=None):
    code = SCAN_CODES[_choice(mode, "Scan", "scan mode")]
    if not isinstance(clockwise, bool):
        raise TypeError("clockwise must be True or False")
    angle = _home[0] if angle is None else _num(angle, "angle")
    if left is None and right is None:
        # Sweep centred on angle; left/right remain for older scripts.
        half = min(max(_num(arc, "arc"), 0), MAX_ARC) / 2
        left, right = angle - half, angle + half
    else:
        left = 0 if left is None else _num(left, "left")
        right = 90 if right is None else _num(right, "right")
    return Action(4, code + (0 if clockwise else SCAN_CCW), _num(width, "width"), angle, left, right)


def predict(e, seconds):
    if "predictor" not in UNLOCKS:
        raise LockedError(f'predict() is locked, "{UNLOCK_NAMES["predictor"]}" {LOCKED_HINT}')
    if not isinstance(e, Enemy):
        raise TypeError("predict() needs an enemy")
    seconds = _num(seconds, "seconds")
    if not PATH:
        return (float(e.x), float(e.y))
    total = PATH[-1][2]
    d = min(max(e._dist + e._speed * seconds, 0.0), total)
    for i in range(1, len(PATH)):
        x0, y0, d0 = PATH[i - 1]
        x1, y1, d1 = PATH[i]
        if d <= d1:
            t = (d - d0) / (d1 - d0) if d1 > d0 else 0.0
            return (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
    return (PATH[-1][0], PATH[-1][1])


SAFE_BUILTINS = {
    "len": len, "range": _guard_range, "min": min, "max": max, "abs": abs, "sum": sum, "sorted": sorted,
    "reversed": reversed, "enumerate": enumerate, "zip": zip, "any": any, "all": all, "round": round,
    "int": int, "float": float, "str": str, "bool": bool, "list": list, "dict": dict, "set": set,
    "tuple": tuple, "isinstance": isinstance, "map": map, "filter": filter,
    "sqrt": math.sqrt, "atan2": math.atan2, "hypot": math.hypot, "sin": math.sin, "cos": math.cos,
    "degrees": math.degrees, "radians": math.radians, "floor": math.floor, "ceil": math.ceil, "pi": math.pi,
}


def _locked_msg(attr):
    key = ATTR_UNLOCK[attr]
    return f'.{attr} is locked, "{UNLOCK_NAMES[key]}" {LOCKED_HINT}'


def validate(source):
    if len(source) > MAX_SOURCE_CHARS:
        return [(1, 0, f"Code too long (max {MAX_SOURCE_CHARS} characters)")], 0

    try:
        code_lines = {t.start[0] for t in tokenize.generate_tokens(io.StringIO(source).readline)
                      if t.type not in IGNORED_TOKENS}
    except Exception:
        code_lines = set()

    try:
        tree = ast.parse(source)
    except SyntaxError as e:
        return [(e.lineno or 1, e.offset or 0, f"SyntaxError: {e.msg}")], len(code_lines)
    except (ValueError, RecursionError, MemoryError) as e:
        return [(1, 0, f"SyntaxError: {type(e).__name__}")], len(code_lines)

    # Hooks come with bought upgrades, so they don't count toward the line star.
    for stmt in tree.body:
        if isinstance(stmt, ast.FunctionDef) and stmt.name in ABILITY_FUNCS:
            code_lines -= set(range(stmt.lineno, (stmt.end_lineno or stmt.lineno) + 1))
    lines = len(code_lines)

    errors: set[tuple[int, int, str]] = set()

    def err(node, msg):
        errors.add((getattr(node, "lineno", 1), getattr(node, "col_offset", 0), msg))

    for node in ast.walk(tree):
        if type(node) not in ALLOWED_NODES:
            err(node, f"{type(node).__name__} is not allowed")
            continue
        if isinstance(node, ast.FunctionDef):
            if node.decorator_list:
                err(node, "Decorators are not allowed")
            a = node.args
            every_arg = a.posonlyargs + a.args + a.kwonlyargs + [x for x in (a.vararg, a.kwarg) if x]
            if node.returns is not None or any(x.annotation is not None for x in every_arg):
                err(node, "Type annotations are not allowed")
            if node.name in HOOK_FUNCS and not _two_args(a):
                first = "missile" if node.name == "guide" else "turret"
                err(node, f"Define the hook as: def {node.name}({first}, enemies):")
        elif isinstance(node, ast.FormattedValue):
            if node.format_spec is not None:
                err(node, "Format specs in f-strings are not allowed")
        elif isinstance(node, ast.Name):
            if node.id.startswith("_"):
                err(node, UNDERSCORE_MSG)
            elif node.id in ENUMS and not isinstance(node.ctx, ast.Load):
                err(node, f"{node.id} is built in and can't be reassigned")
            elif node.id in BANNED_NAMES:
                err(node, f"'{node.id}' is not allowed")
            elif node.id in FUNC_UNLOCK and FUNC_UNLOCK[node.id] not in UNLOCKS:
                err(node, f'{node.id}() is locked, "{UNLOCK_NAMES[FUNC_UNLOCK[node.id]]}" {LOCKED_HINT}')
        elif isinstance(node, ast.Attribute):
            if isinstance(node.value, ast.Name) and node.value.id in ENUMS:
                name = node.value.id
                if not isinstance(node.ctx, ast.Load):
                    err(node, f"{name} is read-only")
                elif node.attr not in ENUMS[name]:
                    err(node, f"Unknown {name}.{node.attr} (use {_enum_choices(name)})")
            elif node.attr.startswith("_"):
                err(node, UNDERSCORE_MSG)
            elif node.attr not in ALLOWED_ATTRS:
                err(node, f"Unknown attribute '.{node.attr}'")
            elif node.attr in ATTR_UNLOCK and ATTR_UNLOCK[node.attr] not in UNLOCKS:
                err(node, _locked_msg(node.attr))
        elif isinstance(node, ast.arg):
            if node.arg.startswith("_"):
                err(node, UNDERSCORE_MSG)
        elif isinstance(node, ast.Constant):
            if isinstance(node.value, str) and "__" in node.value:
                err(node, "Strings containing __ are not allowed")
        elif isinstance(node, ast.Compare):
            for op, right in zip(node.ops, node.comparators):
                if (isinstance(op, (ast.In, ast.NotIn)) and isinstance(right, ast.Attribute)
                        and right.attr == "traits"):
                    msg = _string_choice_error(node.left, "Trait")
                    if msg:
                        err(node.left, msg)
        elif isinstance(node, ast.Call):
            fn = node.func.id if isinstance(node.func, ast.Name) else None
            if fn in ("fire", "fire_at"):
                for kw in node.keywords:
                    unlock = FIRE_KW_UNLOCK.get(kw.arg) if kw.arg else None
                    if unlock and unlock not in UNLOCKS:
                        err(kw, f'{kw.arg}= is locked, "{UNLOCK_NAMES[unlock]}" {LOCKED_HINT}')
                ammo_pos = 1 if fn == "fire" else 2
                choice_args = [kw.value for kw in node.keywords if kw.arg == "ammo"] + node.args[ammo_pos:ammo_pos + 1]
                group = "Ammo"
            elif fn == "scan":
                choice_args = [kw.value for kw in node.keywords if kw.arg == "mode"] + node.args[:1]
                group = "Scan"
            elif isinstance(node.func, ast.Attribute) and node.func.attr == "has":
                choice_args = node.args[:1]
                group = "Tier"
            else:
                choice_args = []
            for arg in choice_args:
                msg = _string_choice_error(arg, group)
                if msg:
                    err(arg, msg)

    for stmt in tree.body:
        top_ok = isinstance(stmt, (ast.FunctionDef, ast.Assign)) or (
            isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant) and isinstance(stmt.value.value, str))
        if not top_ok:
            err(stmt, "Only functions and constants are allowed at the top level")

    if not errors:
        defs = [s for s in tree.body if isinstance(s, ast.FunctionDef) and s.name == "action"]
        if not defs or not _two_args(defs[-1].args):
            errors.add((1, 0, "Define the function: def action(turret, enemies):"))

    return sorted(errors, key=lambda e: (e[0], e[1])), lines


def _code_tokens(source):
    return [t.string for t in tokenize.generate_tokens(io.StringIO(source).readline) if t.type not in IGNORED_TOKENS]


def diff_tokens(old, new):
    """Tokens inserted or replaced going from old to new; comments, blank lines and deletions are free."""
    try:
        b = _code_tokens(new)
    except Exception:
        return 0
    try:
        a = _code_tokens(old)
    except Exception:
        a = []
    matcher = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return sum(j2 - j1 for tag, _, _, j1, j2 in matcher.get_opcodes() if tag in ("replace", "insert"))


def _two_args(a):
    return (len(a.posonlyargs) + len(a.args) == 2 and not a.defaults and not a.kw_defaults
            and a.vararg is None and a.kwarg is None and not a.kwonlyargs)


def _is_empty_hook(stmt):
    """A hook stub whose body is only pass, ... or a docstring: the ability runs its default."""
    return (isinstance(stmt, ast.FunctionDef) and stmt.name in HOOK_FUNCS
            and all(isinstance(b, ast.Pass) or (isinstance(b, ast.Expr) and isinstance(b.value, ast.Constant))
                    for b in stmt.body))


def _clone(node):
    if isinstance(node, ast.AST):
        new = type(node)(**{f: _clone(v) for f, v in ast.iter_fields(node)})
        return ast.copy_location(new, node)
    if isinstance(node, list):
        return [_clone(x) for x in node]
    return node


def _call_node(name, args):
    return ast.Call(func=ast.Name(id=name, ctx=ast.Load()), args=args, keywords=[])


def _tick_stmt():
    return ast.Expr(value=_call_node("_tick", []))


BINOP_GUARDS = {ast.Mult: "_guard_mul", ast.Pow: "_guard_pow", ast.LShift: "_guard_lshift",
                ast.Add: "_guard_add", ast.Mod: "_guard_mod"}


class _Instrument(ast.NodeTransformer):
    def visit_FunctionDef(self, node):
        self.generic_visit(node)
        node.body.insert(0, ast.copy_location(_tick_stmt(), node))
        return node

    def _loop(self, node):
        self.generic_visit(node)
        node.body.insert(0, ast.copy_location(_tick_stmt(), node))
        return node

    visit_For = _loop
    visit_While = _loop

    def visit_Lambda(self, node):
        self.generic_visit(node)
        pair = ast.Tuple(elts=[_call_node("_tick", []), node.body], ctx=ast.Load())
        node.body = ast.copy_location(
            ast.Subscript(value=pair, slice=ast.Constant(value=1), ctx=ast.Load()), node.body)
        return node

    def visit_comprehension(self, node):
        self.generic_visit(node)
        node.iter = ast.copy_location(_call_node("_guard_iter", [node.iter]), node.iter)
        return node

    def visit_BinOp(self, node):
        self.generic_visit(node)
        guard = BINOP_GUARDS.get(type(node.op))
        if guard is None:
            return node
        return ast.copy_location(_call_node(guard, [node.left, node.right]), node)

    def visit_AugAssign(self, node):
        guard = BINOP_GUARDS.get(type(node.op))
        if guard is None:
            self.generic_visit(node)
            return node
        current = _clone(node.target)
        current.ctx = ast.Load()
        new = ast.Assign(targets=[node.target], value=_call_node(guard, [current, node.value]))
        ast.copy_location(new, node)
        self.generic_visit(new)
        return new


def _stack_depth():
    n = 0
    f = sys._getframe()
    while f is not None:
        n += 1
        f = f.f_back
    return n


def _call(fn, *args):
    old = sys.getrecursionlimit()
    sys.setrecursionlimit(_stack_depth() + RECURSION_LIMIT)
    try:
        return fn(*args)
    finally:
        sys.setrecursionlimit(old)


def _error_line(e):
    line = 1
    tb = e.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == "<turret>":
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


class Slot:
    __slots__ = ("action", "hooks", "budget", "memory")

    def __init__(self, action, hooks, budget, memory):
        self.action = action
        self.hooks = hooks
        self.budget = budget
        self.memory = memory


def install(turret_id, source, budget):
    errors, _ = validate(source)
    if errors:
        return errors
    try:
        tree = ast.parse(source)
        empty = {stmt.name for stmt in tree.body if _is_empty_hook(stmt)}
        tree = _Instrument().visit(tree)
        ast.fix_missing_locations(tree)
        code = compile(tree, "<turret>", "exec")
    except Exception as e:
        return [(1, 0, f"{type(e).__name__}: {e}")]

    g = {
        "__builtins__": SAFE_BUILTINS,
        "_tick": _tick, "_guard_iter": _guard_iter, "_guard_mul": _guard_mul, "_guard_pow": _guard_pow,
        "_guard_lshift": _guard_lshift, "_guard_add": _guard_add, "_guard_mod": _guard_mod,
        "fire": fire, "fire_at": fire_at, "wait": wait, "scan": scan, "predict": predict, "print": _print, **ENUM_OBJECTS,
    }
    _ops[:] = [0, budget]
    _prints.clear()
    _print_overflow[0] = False
    try:
        _call(exec, code, g)
    except CpuLimit:
        return [(1, 0, "CPU limit exceeded at top level")]
    except BaseException as e:
        return [(_error_line(e), 0, f"{type(e).__name__}: {e}")]
    action = g.get("action")
    if not callable(action):
        return [(1, 0, "Define the function: def action(turret, enemies):")]
    hooks = {}
    for h, name in HOOK_NAMES.items():
        fn = g.get(name)
        hooks[h] = fn if callable(fn) and name not in empty else None
    SLOTS[turret_id] = Slot(action, hooks, budget, {})
    return []


def set_budget(turret_id, budget):
    slot = SLOTS.get(turret_id)
    if slot is not None:
        slot.budget = budget


def remove(turret_id):
    SLOTS.pop(turret_id, None)


def set_unlocks(keys):
    UNLOCKS.clear()
    UNLOCKS.update(str(k) for k in keys)


def set_path(flat):
    vals = [float(v) for v in flat]
    PATH.clear()
    total = 0.0
    for i in range(0, len(vals) - 1, 2):
        x, y = vals[i], vals[i + 1]
        if PATH:
            total += math.hypot(x - PATH[-1][0], y - PATH[-1][1])
        PATH.append((x, y, total))


def _memory_ok(memory):
    if len(memory) > MAX_MEMORY_KEYS:
        return False
    return all(isinstance(k, (str, int)) and (v is None or isinstance(v, (int, float, str, bool)))
               for k, v in memory.items())


def _run(fn, hook, turret, enemies):
    try:
        out = _call(fn, turret, enemies)
    except CpuLimit:
        return None, CPU_STALL, 1, f"CPU limit exceeded ({_ops[0]}/{_ops[1]} ops)"
    except KeyboardInterrupt:
        return None, ERROR_STALL, 2, "Execution timeout"
    except BaseException as e:
        return None, ERROR_STALL, 2, f"line {_error_line(e)}: {type(e).__name__}: {e}"
    if hook:
        if out is None or (isinstance(out, Action) and out.kind == 3):
            return Action(3, 0.0), 0, 0, ""
        if not isinstance(out, Action) or out.kind not in (1, 2):
            return None, ERROR_STALL, 2, f"{HOOK_NAMES[hook]}() must return fire(...), fire_at(...) or None"
        return out, 0, 0, ""
    if not isinstance(out, Action):
        return None, ERROR_STALL, 2, "action() must return fire(...), wait(...) or scan(...)"
    return out, 0, 0, ""


def decide(buf, n_turrets):
    data = buf.to_py().tolist()
    results = []
    logs = []
    pos = 0
    for _ in range(int(n_turrets)):
        tid, x, y, angle, home, road_x, road_y, heat, cooling, tier_a, tier_b, type_code, hook_code, n = data[pos:pos + 14]
        tid, n, hook_code = int(tid), int(n), int(hook_code)
        hook = HOOKS[hook_code - 1] if hook_code > 0 else None
        pos += 14
        enemies = []
        for k in range(n):
            e = data[pos + k * 11:pos + k * 11 + 11]
            enemies.append(Enemy(int(e[0]), e[8], e[9], e[1], e[2], int(e[3]), e[4], e[5], e[6], e[7], e[10]))
        pos += n * 11

        slot = SLOTS.get(tid)
        if slot is None:
            results += [tid, 0, ERROR_STALL, 0, 0, 0, 0, 0, hook_code]
            logs.append([tid, 2, "No code installed"])
            continue
        fn = slot.hooks.get(hook) if hook else slot.action
        if fn is None:
            results += [tid, 5, 0, 0, 0, 0, 0, 0, hook_code]
            continue

        if hook == "guide":
            # For guide() heat carries the missile's fuel and cooling its id.
            turret = Missile(int(cooling), x, y, angle, heat)
        else:
            turret = Turret(tid, x, y, angle, home, (road_x, road_y), TURRET_TYPES[int(type_code)], (int(tier_a), int(tier_b)), heat, cooling,
                            slot.memory)
        _ops[:] = [0, slot.budget]
        _home[0] = home
        _prints.clear()
        _print_overflow[0] = False
        action, stall, level_code, text = _run(fn, hook, turret, enemies)
        ops = _ops[0]
        if action is None:
            logs.append([tid, level_code, text])

        if "memory" in UNLOCKS and not _memory_ok(slot.memory):
            slot.memory.clear()
            logs.append([tid, 2, "turret.memory may hold max 100 simple values (int, float, str, bool, None)"])
            action, stall = None, ERROR_STALL

        for line in _prints:
            logs.append([tid, 0, line])
        if _print_overflow[0]:
            logs.append([tid, 1, f"Print limit reached ({MAX_PRINT_LINES} lines per call)"])

        if action is None:
            results += [tid, 0, stall, 0, 0, 0, 0, ops, hook_code]
        else:
            results += [tid, action.kind, action.a, action.b, action.c, action.d, action.e, ops, hook_code]
    return [results, logs]


reset()
