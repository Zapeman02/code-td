const e=[{rate:10,cost:0},{rate:15,cost:120},{rate:22,cost:300},{rate:30,cost:600}],t=[{budget:150,cost:0},{budget:400,cost:120},{budget:1e3,cost:300},{budget:2500,cost:600}],n=(e,t,n,r,i,a,o)=>({id:e,name:t,cost:n,stars:r,description:i,mods:a,ability:o}),r={gunner:{type:`gunner`,name:`Gunner`,description:`Fast machine gun. Cheap, reliable, weak against armor.`,cost:200,damage:1,cooldown:.4,baseRange:120,turnSpeed:360,heatPerShot:6,projectile:`bullet`,projectileSpeed:600,splashRadius:0,slowFactor:1,slowDuration:0,ammo:[`normal`,`pierce`],paths:[{name:`Multi-barrel`,tiers:[n(`twin_feed`,`Twin feed`,150,1,`Fires 25% faster.`,{cooldownMul:.8}),n(`shotgun`,`Shotgun`,350,1,`Every 3 s: a blast of 5 pellets. Hook: on_shotgun.`,{},{id:`shotgun`,cooldown:3,guide:[`Runs instead of action() when the shotgun is loaded (every 3 s).`,`enemies: what the turret sees, enemies[0] is furthest along the road.`,`Return fire(e) to blast e and the enemies around it, or None to wait.`],defaultCode:`return fire(enemies[0])`,global:!1}),n(`triple_barrel`,`Triple barrel`,800,1,`Shotgun gets 8 pellets and reloads in 1.8 s.`,{pelletsAdd:3,abilityCooldownMul:.6})]},{name:`Heavy rounds`,tiers:[n(`heavy_rounds`,`Heavy rounds`,120,1,`+1 damage.`,{damageAdd:1}),n(`long_barrels`,`Long barrels`,240,1,`+20% range.`,{rangeMul:1.2}),n(`ap_rounds`,`AP rounds`,600,1,`+2 damage.`,{damageAdd:2})]}]},cannon:{type:`cannon`,name:`Cannon`,description:`Lobs shells at a point. Splash damage, can miss fast targets.`,cost:400,damage:2,cooldown:1.2,baseRange:110,turnSpeed:120,heatPerShot:15,projectile:`shell`,projectileSpeed:350,splashRadius:40,slowFactor:1,slowDuration:0,ammo:[`normal`,`explosive`],paths:[{name:`Mortar`,tiers:[n(`wide_charge`,`Wide charge`,240,1,`+30% splash radius.`,{splashMul:1.3}),n(`mortar`,`Mortar`,500,1,`Every 4 s: a shell anywhere on the map. Hook: on_mortar.`,{},{id:`mortar`,cooldown:4,guide:[`Runs instead of action() when the mortar is loaded (every 4 s).`,`enemies: every enemy on the map, enemies[0] is furthest along the road.`,`Return fire_at(x, y) to drop a shell anywhere, or None to wait.`],defaultCode:`e = enemies[0]
return fire_at(e.x, e.y)`,global:!0}),n(`heavy_mortar`,`Heavy mortar`,1e3,1,`+2 damage, mortar reloads in 2 s.`,{damageAdd:2,abilityCooldownMul:.5})]},{name:`Cluster`,tiers:[n(`scrap_shrapnel`,`Scrap shrapnel`,300,1,`+2 damage.`,{damageAdd:2}),n(`cluster_bombs`,`Cluster bombs`,600,1,`Shells drop 3 bomblets on impact.`,{clusterAdd:3}),n(`auto_loader`,`Auto loader`,1e3,1,`Fires 30% faster, 5 bomblets.`,{cooldownMul:.7,clusterAdd:2})]}]},sniper:{type:`sniper`,name:`Sniper`,description:`Instant long-range shots. Slow to turn and reload.`,cost:350,damage:6,cooldown:1.8,baseRange:200,turnSpeed:90,heatPerShot:20,projectile:`hitscan`,projectileSpeed:0,splashRadius:0,slowFactor:1,slowDuration:0,ammo:[`normal`,`pierce`],paths:[{name:`Precision`,tiers:[n(`hollow_points`,`Hollow points`,210,1,`+4 damage.`,{damageAdd:4}),n(`greased_mount`,`Greased mount`,420,1,`Turns 60% faster.`,{turnMul:1.6}),n(`rail_rifle`,`Rail rifle`,875,1,`+10 damage.`,{damageAdd:10})]},{name:`Marksman`,tiers:[n(`thermal_scope`,`Thermal scope`,250,1,`+20% range. Sees camo enemies.`,{rangeMul:1.2,camoSight:!0}),n(`bolt_action`,`Bolt action`,450,1,`Reloads 25% faster.`,{cooldownMul:.75}),n(`semi_auto`,`Semi-auto`,900,1,`Reloads 30% faster.`,{cooldownMul:.7})]}]},cryo:{type:`cryo`,name:`Cryo`,description:`Sprays coolant that slows enemies. Little damage.`,cost:300,damage:.5,cooldown:1,baseRange:90,turnSpeed:180,heatPerShot:8,projectile:`frost`,projectileSpeed:450,splashRadius:0,slowFactor:.7,slowDuration:1.5,ammo:[`normal`,`cryo`],paths:[{name:`Deep freeze`,tiers:[n(`thick_coolant`,`Thick coolant`,180,1,`Slows last 50% longer.`,{slowDurationMul:1.5}),n(`pressure_pump`,`Pressure pump`,360,1,`+25% range.`,{rangeMul:1.25}),n(`liquid_nitrogen`,`Liquid nitrogen`,750,1,`+1 damage, slows to half speed.`,{damageAdd:1,slowFactor:.5})]},{name:`Rapid spray`,tiers:[n(`wide_nozzle`,`Wide nozzle`,200,1,`+15% range.`,{rangeMul:1.15}),n(`fast_pump`,`Fast pump`,400,1,`Sprays 30% faster.`,{cooldownMul:.7}),n(`flash_freeze`,`Flash freeze`,800,1,`Slows last twice as long.`,{slowDurationMul:2})]}]},missile:{type:`missile`,name:`Missile pod`,description:`Launches homing missiles. Steer them in flight with guide(missile, enemies).`,cost:500,damage:5,cooldown:1.6,baseRange:150,turnSpeed:150,heatPerShot:18,projectile:`missile`,projectileSpeed:200,splashRadius:32,slowFactor:1,slowDuration:0,ammo:[`normal`,`explosive`],unlock:`missile`,paths:[{name:`Payload`,tiers:[n(`big_warhead`,`Big warhead`,300,1,`+3 damage.`,{damageAdd:3}),n(`twin_pods`,`Twin pods`,600,1,`Launches 2 missiles per shot.`,{salvoAdd:1}),n(`swarm`,`Swarm`,1200,1,`Launches 4 missiles per shot.`,{salvoAdd:2})]},{name:`Guidance`,tiers:[n(`long_burn`,`Long burn`,250,1,`Missiles fly 60% longer, +20% launch range.`,{fuelMul:1.6,rangeMul:1.2}),n(`agile_fins`,`Agile fins`,500,1,`Missiles turn and fly 40% faster, pod reloads 25% faster.`,{agilityMul:1.4,cooldownMul:.75}),n(`shaped_charge`,`Shaped charge`,1e3,1,`+50% blast radius, +3 damage.`,{splashMul:1.5,damageAdd:3})]}]},purifier:{type:`purifier`,name:`Purifier`,description:`Makes water during waves. Kills in range give +25% water; fire(e) marks an enemy for +50%.`,cost:300,damage:0,cooldown:1.5,baseRange:110,turnSpeed:240,heatPerShot:8,projectile:`mark`,projectileSpeed:0,splashRadius:0,slowFactor:1,slowDuration:0,ammo:[`normal`],unlock:`purifier`,paths:[{name:`Filters`,tiers:[n(`fine_mesh`,`Fine mesh`,200,1,`+8 water per tick.`,{incomeAdd:8}),n(`reverse_osmosis`,`Reverse osmosis`,400,1,`Ticks every 3.5 s instead of 5 s.`,{incomeIntervalMul:.7}),n(`distillery`,`Distillery`,800,1,`Kill bonuses +25% more.`,{bonusAdd:.25})]},{name:`Pressure`,tiers:[n(`wet_ground`,`Wet ground`,250,1,`Enemies in range move 15% slower.`,{auraSlow:.85}),n(`coolant_line`,`Coolant line`,450,1,`Turrets in range cool 40% faster.`,{coolAura:1.4}),n(`steam_vent`,`Steam vent`,900,1,`Every 3 s: 3 damage to every enemy in range.`,{ventDamage:3})]}]},barricade:{type:`barricade`,name:`Barricade layer`,description:`Blocks the road. fire(e) puts a barricade just ahead of e, fire_at(x, y) on the road there. Enemies stop until they chew through it.`,cost:250,damage:0,cooldown:3.5,baseRange:110,turnSpeed:180,heatPerShot:14,projectile:`barricade`,projectileSpeed:0,splashRadius:0,slowFactor:1,slowDuration:0,ammo:[`normal`,`pierce`],unlock:`barricade`,paths:[{name:`Spikes`,tiers:[n(`spike_mat`,`Spike mat`,200,1,`Blocked enemies take 2 damage a second.`,{spikeDpsAdd:2}),n(`razor_wire`,`Razor wire`,450,1,`+3 spike damage a second, barricades 50% tougher.`,{spikeDpsAdd:3,barricadeHpMul:1.5}),n(`kill_zone`,`Kill zone`,900,1,`Blocked enemies take +25% damage from every turret.`,{killZone:!0})]},{name:`Mines`,tiers:[n(`booby_trap`,`Booby trap`,220,1,`A barricade blows up when it breaks: 6 damage around it.`,{mineDamageAdd:6,mineRadiusAdd:50}),n(`reinforced`,`Reinforced`,450,1,`Barricades twice as tough, one more on the road.`,{barricadeHpMul:2,barricadesAdd:1}),n(`claymore`,`Claymore`,950,1,`+12 blast damage, +30 px blast radius.`,{mineDamageAdd:12,mineRadiusAdd:30})]}]},radar:{type:`radar`,name:`Radar`,description:`Reveals camo enemies in range to every turret. fire(e) pings e: for 3 s every turret in range sees it, whatever its cone, and it takes +25% damage.`,cost:250,damage:0,cooldown:1,baseRange:150,turnSpeed:240,heatPerShot:8,projectile:`ping`,projectileSpeed:0,splashRadius:0,slowFactor:1,slowDuration:0,ammo:[`normal`],unlock:`radar_dish`,paths:[{name:`Array`,tiers:[n(`big_dish`,`Big dish`,200,1,`+25% range.`,{rangeMul:1.25}),n(`long_echo`,`Long echo`,400,1,`Pings last twice as long.`,{pingTimeMul:2}),n(`sky_sweep`,`Sky sweep`,850,1,`Reveals camo enemies on the whole map.`,{revealAll:!0})]},{name:`Signal`,tiers:[n(`fast_cycle`,`Fast cycle`,220,1,`Pings 40% faster.`,{cooldownMul:.6}),n(`wide_ping`,`Wide ping`,450,1,`A ping also hits enemies within 50 px of the target.`,{pingRadiusAdd:50}),n(`jammer`,`Jammer`,900,1,`Pinged enemies move 25% slower.`,{pingSlow:.75})]}]},spotter:{type:`spotter`,name:`Spotter`,description:`Linked turrets in range get +20% range and fire 15% faster. fire(e) designates e: linked turrets deal +35% damage to it for 3 s.`,cost:200,damage:0,cooldown:2,baseRange:170,turnSpeed:240,heatPerShot:8,projectile:`designate`,projectileSpeed:0,splashRadius:0,slowFactor:1,slowDuration:0,ammo:[`normal`],unlock:`spotter`,paths:[{name:`Optics`,tiers:[n(`rangefinder`,`Rangefinder`,200,1,`Linked turrets get +35% range instead of +20%.`,{allyRangeAdd:.15}),n(`relay`,`Relay`,400,1,`+30% link range.`,{rangeMul:1.3}),n(`overwatch`,`Overwatch`,900,1,`Linked turrets see all around, their cone no longer limits them.`,{overwatch:!0})]},{name:`Fire control`,tiers:[n(`laser_mark`,`Laser mark`,250,1,`Designated enemies take +60% instead of +35%.`,{designateAmpAdd:.25}),n(`steady_hands`,`Steady hands`,450,1,`Designates last twice as long, designates 30% faster.`,{designateTimeMul:2,cooldownMul:.7}),n(`fire_plan`,`Fire plan`,850,1,`Linked turrets fire 30% faster instead of 15%.`,{allyFireMul:1.3/1.15})]}]}};function i(e,t){return[...e.paths[0].tiers.slice(0,t[0]),...e.paths[1].tiers.slice(0,t[1])]}function a(e,t,n){let r=e[t]+1;if(r>3)return`Maxed`;let i=e[1-t];return r>1&&i>1?`Specialized in the other path`:r>n[t]?`Unlock in the workshop`:null}const o=[`armored`,`shielded`,`fast`,`splitter`,`camo`,`regen`,`boss`],s={armored:1,shielded:2,fast:4,splitter:8,camo:16,regen:32,boss:64},c=[`normal`,`pierce`,`explosive`,`cryo`],l=[`spin`,`sweep`,`hold`],u=[`health`,`traits`,`tracking`,`thermal`,`memory`,`radar`,`predictor`,`missile`,`purifier`,`barricade`,`radar_dish`,`spotter`],d=[`gunner`,`cannon`,`sniper`,`cryo`,`missile`,`purifier`,`barricade`,`radar`,`spotter`],ee=[`shotgun`,`mortar`,`guide`],te=[`basic`,`fast`,`armored`,`shielded`,`splitter`,`camo`,`regen`,`boss`],f=`def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan(Scan.spin, width=120)
`,ne=[`info`,`warn`,`error`];function re(e){return typeof e==`object`&&!!e&&`toJs`in e&&`destroy`in e}function p(e){if(!re(e))return e;try{return e.toJs()}finally{e.destroy()}}function ie(e){return e.map(([e,t,n])=>({line:e,col:t,message:n}))}var ae=class{py;fns;constructor(e){this.py=e;let t=e.toPy({});try{e.runPython(`import ast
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
ENUMS = {"Ammo": tuple(AMMO_CODES), "Scan": tuple(SCAN_CODES), "Trait": tuple(n for _, n in TRAIT_BITS)}
ATTR_UNLOCK = {"hp": "health", "max_hp": "health", "traits": "traits", "progress": "tracking",
               "speed": "tracking", "max_speed": "tracking", "distance": "tracking", "heat": "thermal", "cooling": "thermal", "memory": "memory"}
FUNC_UNLOCK = {"predict": "predictor"}
FIRE_KW_UNLOCK = {"rate": "thermal"}
UNLOCK_NAMES = {"health": "Health Sensor", "traits": "Trait Scanner", "tracking": "Tracking",
                "thermal": "Thermal Sensor", "memory": "Memory Module", "radar": "Radar", "predictor": "Predictor"}
BASE_ATTRS = {"id", "x", "y", "angle", "type", "level", "has", "fuel"}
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
TIER_IDS: dict[str, list[list[str]]] = {}
_ops = [0, 0]
_prints: list[str] = []
_print_overflow = [False]


def reset():
    UNLOCKS.clear()
    PATH.clear()
    SLOTS.clear()
    TIER_IDS.clear()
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
    __slots__ = ("id", "x", "y", "angle", "type", "level", "_heat", "_cooling", "_memory", "_owned")

    def __init__(self, id, x, y, angle, type, tiers, heat, cooling, memory):
        self.id = id
        self.x = x
        self.y = y
        self.angle = angle
        self.type = type
        self.level = tiers[0] + tiers[1]
        self._heat = heat
        self._cooling = cooling
        self._memory = memory
        paths = TIER_IDS.get(type, [[], []])
        self._owned = frozenset(paths[0][:tiers[0]] + paths[1][:tiers[1]])

    def has(self, name):
        if not isinstance(name, str):
            raise TypeError('has() needs an upgrade name, like "shotgun"')
        return name in self._owned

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


def scan(mode, width=120, angle=0, arc=90, clockwise=True, left=None, right=None):
    code = SCAN_CODES[_choice(mode, "Scan", "scan mode")]
    if not isinstance(clockwise, bool):
        raise TypeError("clockwise must be True or False")
    angle = _num(angle, "angle")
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


def set_tiers(table):
    TIER_IDS.clear()
    TIER_IDS.update({str(k): [list(map(str, p)) for p in v] for k, v in dict(table).items()})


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
        tid, x, y, angle, heat, cooling, tier_a, tier_b, type_code, hook_code, n = data[pos:pos + 11]
        tid, n, hook_code = int(tid), int(n), int(hook_code)
        hook = HOOKS[hook_code - 1] if hook_code > 0 else None
        pos += 11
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
            turret = Turret(tid, x, y, angle, TURRET_TYPES[int(type_code)], (int(tier_a), int(tier_b)), heat, cooling,
                            slot.memory)
        _ops[:] = [0, slot.budget]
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
`,{globals:t});let n=e=>t.get(e);this.fns={reset:n(`reset`),set_path:n(`set_path`),set_tiers:n(`set_tiers`),set_unlocks:n(`set_unlocks`),install:n(`install`),set_budget:n(`set_budget`),remove:n(`remove`),validate:n(`validate`),diff_tokens:n(`diff_tokens`),decide:n(`decide`)}}finally{t.destroy()}this.fns.reset(),this.setTiers()}setTiers(){let e=Object.fromEntries(d.map(e=>[e,r[e].paths.map(e=>e.tiers.map(e=>e.id))])),t=this.py.toPy(e);try{this.fns.set_tiers(t)}finally{t.destroy()}}interrupt=null;busy=null;setInterruptBuffer(e){this.py.setInterruptBuffer(e)}setWatchdog(e){this.interrupt=new Int32Array(e,0,1),this.busy=new Int32Array(e,4,1),this.py.setInterruptBuffer(this.interrupt)}enter(){this.interrupt&&this.busy&&(Atomics.store(this.interrupt,0,0),Atomics.store(this.busy,0,Date.now()%1e9||1))}leave(){this.interrupt&&this.busy&&(Atomics.store(this.busy,0,0),Atomics.store(this.interrupt,0,0))}setPath(e){let t=[];for(let n of e)t.push(n.x,n.y);this.fns.set_path(t)}setUnlocks(e){this.fns.set_unlocks([...e])}install(e,t,n){this.enter();try{return ie(p(this.fns.install(e,t,n)))}finally{this.leave()}}setCpuBudget(e,t){this.fns.set_budget(e,t)}remove(e){this.fns.remove(e)}validate(e){let[t,n]=p(this.fns.validate(e));return{errors:ie(t),lines:n}}diffTokens(e,t){return Number(this.fns.diff_tokens(e,t))}decide(e){if(e.length===0)return{decisions:[],logs:[]};let t=oe(e);this.enter();try{let n=p(this.fns.decide(t,e.length));return ce(n[0],n[1])}catch{return{decisions:e.map(e=>({turretId:e.turretId,action:{kind:`error`,stall:1},hook:e.hook,ops:0})),logs:e.map(e=>({turretId:e.turretId,level:`error`,text:`Execution timeout`}))}}finally{this.leave()}}};function oe(e){let t=0;for(let n of e)t+=11+n.enemies.length*11;let n=new Float64Array(t),r=0;for(let t of e){n[r++]=t.turretId,n[r++]=t.x,n[r++]=t.y,n[r++]=t.angle,n[r++]=t.missile?t.missile.fuel:t.heat,n[r++]=t.missile?t.missile.id:t.cooling,n[r++]=t.tiers[0],n[r++]=t.tiers[1],n[r++]=d.indexOf(t.type),n[r++]=t.hook?ee.indexOf(t.hook)+1:0,n[r++]=t.enemies.length;for(let e of t.enemies)n[r++]=e.id,n[r++]=e.hp,n[r++]=e.maxHp,n[r++]=e.traits,n[r++]=e.progress,n[r++]=e.speed,n[r++]=e.distance,n[r++]=e.pathDist,n[r++]=e.x,n[r++]=e.y,n[r++]=e.maxSpeed}return n}function se(e,t){let[n,r,i,a,o]=[e[t+2],e[t+3],e[t+4],e[t+5],e[t+6]];switch(e[t+1]){case 1:return{kind:`fire`,target:{enemyId:n},ammo:c[r]??`normal`,rate:i};case 2:return{kind:`fire`,target:{x:n,y:r},ammo:c[i]??`normal`,rate:a};case 3:return{kind:`wait`,seconds:n};case 4:return{kind:`scan`,mode:l[n%10]??`spin`,width:r,angle:i,left:a,right:o,clockwise:n<10};case 5:return{kind:`default`};default:return{kind:`error`,stall:n}}}function ce(e,t){let n=[];for(let t=0;t+9<=e.length;t+=9){let r=e[t+8];n.push({turretId:e[t],action:se(e,t),hook:r>0?ee[r-1]??null:null,ops:e[t+7]})}return{decisions:n,logs:t.map(([e,t,n])=>({turretId:e,level:ne[t]??`error`,text:n}))}}const le=.7,m=(e,t,n,r=0)=>({enemy:e,count:t,interval:n,delay:r}),ue=[[m(`basic`,10,1)],[m(`basic`,16,.8)],[m(`basic`,12,.8),m(`fast`,5,1,6)],[m(`basic`,20,.6),m(`fast`,8,.8,5)],[m(`fast`,15,.5),m(`basic`,15,.5,3)],[m(`basic`,20,.5),m(`armored`,3,2,4)],[m(`armored`,6,1.5),m(`fast`,12,.5,3)],[m(`basic`,30,.35),m(`armored`,5,1.2,6)],[m(`shielded`,10,.8),m(`basic`,20,.4,2)],[m(`shielded`,15,.6),m(`armored`,8,1,4),m(`fast`,15,.3,8)],[m(`armored`,12,.8),m(`shielded`,12,.6,3)],[m(`splitter`,8,1.2),m(`basic`,25,.3,2)],[m(`splitter`,12,.9),m(`fast`,20,.3,4)],[m(`armored`,15,.6),m(`splitter`,10,.8,5)],[m(`camo`,8,1),m(`basic`,30,.3,2)],[m(`camo`,12,.7),m(`shielded`,15,.5,3)],[m(`fast`,40,.2),m(`camo`,10,.8,4)],[m(`regen`,8,1.2),m(`armored`,12,.6,3)],[m(`regen`,12,.9),m(`splitter`,12,.7,3),m(`camo`,10,.6,6)],[m(`boss`,1,1),m(`armored`,20,.5,2)],[m(`shielded`,34,.3),m(`regen`,11,.8,4)],[m(`splitter`,25,.5),m(`camo`,25,.4,3)],[m(`armored`,41,.4),m(`fast`,54,.15,5)],[m(`regen`,30,.6),m(`shielded`,37,.35,3)],[m(`boss`,3,6),m(`camo`,40,.3,2)],[m(`splitter`,52,.4),m(`regen`,26,.6,4)],[m(`armored`,74,.3),m(`camo`,55,.3,3),m(`fast`,74,.15,6)],[m(`regen`,59,.4),m(`splitter`,49,.4,3)],[m(`boss`,4,5),m(`shielded`,83,.25,1),m(`armored`,62,.3,4)],[m(`boss`,8,4),m(`regen`,66,.3,2),m(`camo`,66,.3,4),m(`splitter`,66,.3,6)]],h={hpGrowth:1.12,baseCount:20,countPerWave:3,baseInterval:.4,intervalPerWave:.01,minInterval:.1,groupsPerWave:3,bossEvery:5,pool:[`fast`,`armored`,`shielded`,`splitter`,`camo`,`regen`]};function g(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function de(e,t=30){let n=e-t,r=g(e),i=h.hpGrowth**n,a=[];for(let e=0;e<h.groupsPerWave;e++)a.push({enemy:h.pool[Math.floor(r()*h.pool.length)],count:h.baseCount+h.countPerWave*n,interval:Math.max(h.minInterval,h.baseInterval-h.intervalPerWave*n),delay:e*3});return n%h.bossEvery===0&&a.push({enemy:`boss`,count:n/h.bossEvery,interval:4,delay:0}),{groups:a,hpMul:i}}function _(e){let t=e%360;return t<0?t+360:t}function v(e,t){let n=((t-e+540)%360+360)%360-180;return n===-180?180:n}function y(e,t,n,r){return _(Math.atan2(r-t,n-e)*180/Math.PI)}function b(e,t,n){let r=v(e,t);return _(Math.abs(r)<=n?t:e+Math.sign(r)*n)}function x(e,t,n,r){let i=n-e,a=r-t;return i*i+a*a}function fe(e,t,n,r,i,a){let o=i-n,s=a-r,c=o*o+s*s;if(c===0)return Math.sqrt(x(e,t,n,r));let l=S(((e-n)*o+(t-r)*s)/c,0,1);return Math.sqrt(x(e,t,n+o*l,r+s*l))}function pe(e,t,n){return e*t*Math.min(Math.sqrt(120/n),2.5)}function S(e,t,n){return Math.min(n,Math.max(t,e))}function me(e){let t=[e[0]];for(let n=1;n<e.length-1;n++){let[r,i,a]=[e[n-1],e[n],e[n+1]],o=Math.hypot(i.x-r.x,i.y-r.y)||1,s=Math.hypot(a.x-i.x,a.y-i.y)||1,c=Math.min(34,o/2,s/2),l={x:i.x+(r.x-i.x)/o*c,y:i.y+(r.y-i.y)/o*c},u={x:i.x+(a.x-i.x)/s*c,y:i.y+(a.y-i.y)/s*c};for(let e=0;e<=10;e++){let n=e/10,r=1-n;t.push({x:r*r*l.x+2*r*n*i.x+n*n*u.x,y:r*r*l.y+2*r*n*i.y+n*n*u.y})}}return t.push(e[e.length-1]),t}var C=class{points;length;cumulative=[0];constructor(e){this.points=me(e);let t=this.points,n=0;for(let e=1;e<t.length;e++)n+=Math.hypot(t[e].x-t[e-1].x,t[e].y-t[e-1].y),this.cumulative.push(n);this.length=n}pointAt(e){let t=Math.min(this.length,Math.max(0,e)),n=0,r=this.points.length-2;for(;n<r;){let e=n+r>>1;this.cumulative[e+1]<t?n=e+1:r=e}let i=this.points[n],a=this.points[n+1],o=this.cumulative[n+1]-this.cumulative[n],s=o===0?0:(t-this.cumulative[n])/o;return{x:i.x+(a.x-i.x)*s,y:i.y+(a.y-i.y)*s,angle:Math.atan2(a.y-i.y,a.x-i.x)*180/Math.PI}}project(e,t){let n=1/0,r=0;for(let i=0;i<this.points.length-1;i++){let a=this.points[i],o=this.points[i+1],s=this.cumulative[i+1]-this.cumulative[i],c=s===0?0:Math.max(0,Math.min(1,((e-a.x)*(o.x-a.x)+(t-a.y)*(o.y-a.y))/(s*s))),l=(a.x+(o.x-a.x)*c-e)**2+(a.y+(o.y-a.y)*c-t)**2;l<n&&(n=l,r=this.cumulative[i]+s*c)}return r}distanceTo(e,t){let n=1/0;for(let r=0;r<this.points.length-1;r++){let i=this.points[r],a=this.points[r+1];n=Math.min(n,fe(e,t,i.x,i.y,a.x,a.y))}return n}};const w=1e3,he=[`Rust`,`Salt`,`Glass`,`Ash`,`Bone`,`Dust`,`Brine`,`Iron`,`Copper`,`Scrap`],ge=[`Run`,`Flats`,`Pass`,`Basin`,`Road`,`Wash`,`Gulch`,`Track`,`Reach`,`Line`],T=[`snake`,`serpent`,`spiral`,`vertical`],E=(e,t,n)=>Math.round(t+e()*(n-t));function _e(e,t,n,r){for(;;){let i=E(e,n,r);if(Math.abs(i-t)>=160)return i}}function ve(e){let t=3+Math.floor(e()*3),n=740/t,r=E(e,80,640),i=[{x:-30,y:r}];for(let a=0;a<t;a++){let t=Math.round(130+a*n+e()*(n-130)*.8);i.push({x:t,y:r}),r=_e(e,r,80,640),i.push({x:t,y:r})}return i.push({x:1030,y:r}),i}function ye(e){let t=2+Math.floor(e()*2),n=460/t,r=E(e,80,920),i=[{x:r,y:-30}];for(let a=0;a<t;a++){let t=Math.round(130+a*n+e()*Math.max(0,n-130)*.8);i.push({x:r,y:t}),r=_e(e,r,80,920),i.push({x:r,y:t})}return i.push({x:r,y:750}),i}function be(e){let t=3+Math.floor(e()*2),n=E(e,60,90),r=(720-2*n)/(t-1),i=E(e,90,170),a=[];for(let e=0;e<t;e++){let o=Math.round(n+e*r),s=e%2==0,c=e===0?-30:s?i:w-i,l=e===t-1?s?1030:-30:s?w-i:i;a.push({x:c,y:o},{x:l,y:o})}return a}function xe(e){let t=E(e,60,90),n=E(e,140,165),r={left:t,top:t,right:w-t,bottom:720-t},i=[{x:-30,y:r.top},{x:r.right,y:r.top}];r.top+=n;for(let e=0;;e++){let t=i[i.length-1],a=e%4,o=a===0?{x:r.right,y:r.bottom}:a===1?{x:r.left,y:r.bottom}:a===2?{x:r.left,y:r.top}:{x:r.right,y:r.top};if(Math.abs(o.x-t.x)+Math.abs(o.y-t.y)<120)break;i.push(o),a===0?r.right-=n:a===1?r.bottom-=n:a===2?r.left+=n:r.top+=n}return i}const Se={snake:ve,serpent:be,spiral:xe,vertical:ye};function Ce(e,t,n){let r=new C(t),i=[];for(let t=0;t<400&&i.length<n;t++){let t=E(e,50,120),n=E(e,35,80),a=E(e,t+20,w-t-20),o=E(e,n+20,720-n-20);r.distanceTo(a,o)<Math.max(t,n)+20+15||i.some(e=>Math.hypot(e.x-a,e.y-o)<Math.max(e.rx,e.ry)+Math.max(t,n)+40)||i.push({x:a,y:o,rx:t,ry:n})}return i}function D(e,t={}){let n=g(e),r=t.style??T[Math.floor(n()*T.length)],i=Se[r](n);n()<.5&&(i=i.map(e=>({x:w-e.x,y:e.y})));let a=Ce(n,i,t.pools??Math.floor(n()*3)),o=`${he[Math.floor(n()*he.length)]} ${ge[Math.floor(n()*ge.length)]}`,s=t.theme??(n()<.5?`marsh`:void 0);return{name:o,seed:e,width:w,height:720,pathWidth:40,path:i,theme:s,pools:a}}function we(e,t,n,r){return(e.pools??[]).some(e=>((t-e.x)/(e.rx+r))**2+((n-e.y)/(e.ry+r))**2<=1)}const Te=[{name:`Dust Road`,seed:7,width:1e3,height:720,pathWidth:40,path:[{x:-30,y:150},{x:300,y:150},{x:300,y:450},{x:600,y:450},{x:600,y:200},{x:850,y:200},{x:850,y:600},{x:1030,y:600}]},{name:`Salt Flats`,seed:11,width:1e3,height:720,pathWidth:40,path:[{x:-30,y:600},{x:200,y:600},{x:200,y:250},{x:480,y:250},{x:480,y:560},{x:760,y:560},{x:760,y:120},{x:1030,y:120}]},{name:`Rust Canyon`,seed:23,width:1e3,height:720,pathWidth:40,pools:[{x:260,y:330,rx:70,ry:100}],path:[{x:120,y:-30},{x:120,y:520},{x:400,y:520},{x:400,y:180},{x:680,y:180},{x:680,y:620},{x:900,y:620},{x:900,y:300},{x:1030,y:300}]},{name:`Glass Basin`,seed:31,width:1e3,height:720,pathWidth:40,path:[{x:-30,y:360},{x:220,y:360},{x:220,y:120},{x:520,y:120},{x:520,y:600},{x:820,y:600},{x:820,y:360},{x:1030,y:360}]},{name:`Brine Pans`,seed:41,width:1e3,height:720,pathWidth:40,theme:`marsh`,pools:[{x:500,y:200,rx:150,ry:40}],path:[{x:-30,y:100},{x:860,y:100},{x:860,y:300},{x:140,y:300},{x:140,y:500},{x:860,y:500},{x:860,y:660},{x:1030,y:660}]},{name:`Crust Lake`,seed:53,width:1e3,height:720,pathWidth:40,theme:`marsh`,path:[{x:500,y:-30},{x:500,y:180},{x:160,y:180},{x:160,y:560},{x:420,y:560},{x:420,y:380},{x:700,y:380},{x:700,y:600},{x:880,y:600},{x:880,y:140},{x:1030,y:140}]},{name:`Reed Maze`,seed:67,width:1e3,height:720,pathWidth:40,theme:`marsh`,pools:[{x:620,y:360,rx:45,ry:150}],path:[{x:-30,y:620},{x:120,y:620},{x:120,y:100},{x:320,y:100},{x:320,y:620},{x:520,y:620},{x:520,y:100},{x:720,y:100},{x:720,y:620},{x:900,y:620},{x:900,y:300},{x:1030,y:300}]}],O=[`Dust Flats`,`Salt Marsh`,`Ash Fields`,`Rust Canyon`,`Glass Desert`,`Toxic Wastes`],k=e=>(t,n,r,i,a,o,s,c)=>({id:t,name:n,area:O[e-1],mapIndex:r,waves:c,startWater:i,startHull:100,introduces:a,maxCodeLines:o,endless:!1,node:s,chapter:e,hpMul:1}),Ee=[{x:470,y:610},{x:610,y:470},{x:770,y:600},{x:900,y:440},{x:1060,y:560},{x:1100,y:300}],A=[{chapter:3,prefix:`a`,theme:`ash`,unlock:`purifier`,names:[`Cinder Gate`,`Soot Road`,`Ember Run`,`Black Drift`,`Smoke Line`,`The Ash Baron`],pool:[`basic`,`fast`,`shielded`,`splitter`,`armored`],startWater:2e3,size:1.1,hpMul:1.1},{chapter:4,prefix:`r`,theme:`rust`,unlock:`barricade`,names:[`Red Mouth`,`Oxide Pass`,`Scrap Gulch`,`Iron Teeth`,`Rust Falls`,`The Scrap Tyrant`],pool:[`basic`,`fast`,`splitter`,`shielded`,`regen`],startWater:2200,size:1.2,hpMul:1.2,easier:[2]},{chapter:5,prefix:`g`,theme:`glass`,unlock:`radar_dish`,names:[`Shard Field`,`Mirror Flats`,`Prism Road`,`Glare Basin`,`Crystal Wash`,`The Glass Ghost`],pool:[`fast`,`camo`,`camo`,`regen`,`armored`],startWater:2400,size:1.2,hpMul:1.3,easier:[1,5]},{chapter:6,prefix:`t`,theme:`toxic`,unlock:`spotter`,names:[`Sludge Gate`,`Bile Run`,`Fume Pits`,`Rot Basin`,`Acid Line`,`The Last Warlord`],pool:[`shielded`,`splitter`,`camo`,`regen`,`armored`],startWater:2600,size:1.2,hpMul:1.4,easier:[0]}],De=[1,2,0,3,1,2];function Oe(e,t){let n=g(e.chapter*1e3+t*37),r=[];for(let i=0;i<6;i++){let a=e.size*(e.easier?.includes(t)?.75:1)*(1+.12*t)*(1+.3*i),o=i>=4?3:2,s=[];for(let t=0;t<o;t++){let r=Math.min(e.pool.length,3+Math.floor(i/2)),o=e.pool[Math.floor(n()*r)],c=ke[o];s.push(m(o,Math.max(2,Math.round(c*a)),Math.max(.15,Ae[o]/(1+.12*i)),t*3))}r.push(s)}return t===Ee.length-1&&r[5].unshift(m(`boss`,1,1)),r}const ke={basic:14,fast:12,armored:6,shielded:8,splitter:5,camo:7,regen:5,boss:1},Ae={basic:.4,fast:.35,armored:.8,shielded:.6,splitter:.9,camo:.6,regen:.9,boss:4};function j(e){let t=k(e.chapter);return e.names.map((n,r)=>({...t(`${e.prefix}${r+1}`,n,0,e.startWater+r*100,r===0?[e.unlock]:[],22+r*2,Ee[r],Oe(e,r)),map:D(e.chapter*100+r*7+3,{theme:e.theme,style:T[(r+e.chapter)%T.length],pools:De[r]}),hpMul:e.hpMul}))}const M=k(1),N=k(2),je=[M(`l1`,`First Light`,0,650,[],6,{x:470,y:610},[[m(`basic`,8,1)],[m(`basic`,12,.8)],[m(`basic`,10,.8),m(`fast`,3,1,5)],[m(`basic`,16,.6),m(`fast`,5,.8,4)],[m(`fast`,10,.6),m(`basic`,14,.5,3)]]),M(`l2`,`Scav Run`,1,700,[`health`],8,{x:610,y:500},[[m(`basic`,12,.8)],[m(`fast`,8,.8),m(`basic`,10,.6,3)],[m(`basic`,20,.5),m(`fast`,8,.7,4)],[m(`fast`,18,.4)],[m(`basic`,25,.4),m(`fast`,12,.5,4)]]),M(`l3`,`Iron Column`,2,800,[`traits`],10,{x:760,y:590},[[m(`basic`,15,.6),m(`armored`,2,2,4)],[m(`armored`,4,1.5),m(`fast`,10,.6,3)],[m(`basic`,25,.4),m(`armored`,5,1.2,5)],[m(`armored`,8,1),m(`fast`,15,.4,3)],[m(`armored`,12,.8),m(`basic`,25,.35,2)],[m(`armored`,15,.6),m(`fast`,20,.3,4)]]),M(`l4`,`Hot Barrels`,0,900,[`thermal`],12,{x:870,y:450},[[m(`basic`,30,.35)],[m(`fast`,25,.3),m(`armored`,4,1.2,3)],[m(`basic`,40,.25),m(`fast`,15,.4,5)],[m(`armored`,12,.7),m(`fast`,30,.25,2)],[m(`basic`,50,.2),m(`armored`,12,.6,4)],[m(`fast`,50,.15),m(`armored`,15,.5,3)]]),M(`l5`,`Shield Wall`,3,1e3,[`tracking`],14,{x:1030,y:520},[[m(`shielded`,8,.9),m(`basic`,15,.5,2)],[m(`shielded`,12,.7),m(`fast`,15,.4,3)],[m(`shielded`,15,.6),m(`armored`,8,1,4)],[m(`armored`,12,.7),m(`shielded`,15,.5,3)],[m(`shielded`,25,.4),m(`fast`,25,.3,4)],[m(`shielded`,30,.35),m(`armored`,15,.6,3)]]),M(`l6`,`Convoy`,1,1300,[`memory`],16,{x:1150,y:380},[[m(`splitter`,4,1.4),m(`basic`,12,.5,2)],[m(`splitter`,6,1.1),m(`fast`,10,.5,4)],[m(`armored`,8,.9),m(`splitter`,6,1,4)],[m(`splitter`,10,.8),m(`shielded`,10,.6,3)],[m(`splitter`,14,.7),m(`armored`,10,.7,3)],[m(`splitter`,18,.6),m(`fast`,25,.3,2),m(`shielded`,12,.5,5)]]),M(`l7`,`Ghost Dunes`,2,1400,[`radar`],18,{x:990,y:270},[[m(`camo`,5,1.1),m(`basic`,15,.5,2)],[m(`camo`,8,.8),m(`shielded`,10,.6,3)],[m(`fast`,25,.3),m(`camo`,8,.9,4)],[m(`camo`,12,.7),m(`splitter`,8,.8,3)],[m(`camo`,18,.5),m(`armored`,12,.6,3)],[m(`camo`,24,.4),m(`splitter`,12,.6,2),m(`shielded`,15,.5,5)]]),M(`l8`,`The Warlord`,3,1800,[`predictor`],20,{x:1150,y:160},[[m(`regen`,6,1.3),m(`armored`,8,.7,3)],[m(`regen`,6,1.1),m(`splitter`,6,.9,3),m(`camo`,5,.8,6)],[m(`shielded`,20,.4),m(`regen`,8,.9,4)],[m(`splitter`,15,.6),m(`camo`,15,.5,3)],[m(`regen`,15,.7),m(`armored`,18,.5,3),m(`fast`,30,.2,6)],[m(`boss`,1,1),m(`armored`,8,.7,3)]]),N(`m1`,`Salt Gate`,4,2e3,[`missile`],22,{x:470,y:610},[[m(`armored`,10,.8),m(`fast`,20,.3,3)],[m(`splitter`,10,.8),m(`shielded`,15,.5,4)],[m(`regen`,10,.8),m(`camo`,10,.6,3)],[m(`armored`,20,.5),m(`splitter`,12,.6,4)],[m(`fast`,50,.15),m(`regen`,14,.6,3)],[m(`armored`,25,.4),m(`shielded`,25,.35,3),m(`camo`,15,.5,6)]]),N(`m2`,`Brine Run`,5,2200,[],22,{x:610,y:470},[[m(`basic`,30,.3),m(`fast`,12,.4,4)],[m(`shielded`,14,.55),m(`armored`,6,.9,4)],[m(`splitter`,6,1),m(`regen`,4,1.2,4)],[m(`camo`,14,.55),m(`fast`,20,.3,3)],[m(`regen`,10,.8),m(`armored`,12,.6,3)],[m(`splitter`,8,.9),m(`shielded`,16,.45,3),m(`regen`,4,1.1,6)]]),N(`m3`,`Crust Line`,6,2e3,[],24,{x:770,y:600},[[m(`splitter`,8,.8),m(`basic`,20,.35,3)],[m(`fast`,35,.2),m(`splitter`,6,.8,4)],[m(`armored`,12,.7),m(`splitter`,8,.7,4)],[m(`splitter`,14,.6),m(`regen`,6,.9,3)],[m(`shielded`,28,.35),m(`splitter`,12,.55,3)],[m(`splitter`,18,.5),m(`armored`,15,.55,3),m(`fast`,25,.2,6)]]),N(`m4`,`White Out`,4,2200,[],24,{x:900,y:440},[[m(`camo`,15,.6),m(`basic`,25,.3,3)],[m(`camo`,20,.5),m(`shielded`,15,.5,4)],[m(`camo`,25,.4),m(`armored`,12,.6,3)],[m(`regen`,14,.6),m(`camo`,25,.35,3)],[m(`camo`,35,.3),m(`splitter`,14,.5,3)],[m(`camo`,45,.25),m(`armored`,20,.4,3),m(`regen`,14,.6,6)]]),N(`m5`,`Reed Hunt`,6,2400,[],26,{x:1060,y:560},[[m(`regen`,6,1.1),m(`armored`,6,.9,3)],[m(`armored`,14,.65),m(`fast`,20,.3,4)],[m(`regen`,10,.8),m(`shielded`,16,.45,3)],[m(`boss`,1,1),m(`armored`,8,.8,3)],[m(`regen`,14,.6),m(`splitter`,10,.7,3),m(`camo`,12,.6,5)],[m(`armored`,20,.45),m(`regen`,14,.6,3),m(`shielded`,20,.4,6)]]),N(`m6`,`The Salt King`,5,3200,[],28,{x:1100,y:300},[[m(`armored`,12,.6),m(`camo`,10,.6,3)],[m(`splitter`,10,.75),m(`regen`,8,.8,3)],[m(`regen`,12,.6),m(`shielded`,14,.5,4)],[m(`fast`,45,.18),m(`armored`,15,.55,3)],[m(`regen`,16,.55),m(`camo`,18,.5,3),m(`splitter`,12,.65,5)],[m(`boss`,1,1),m(`armored`,18,.5,3),m(`regen`,14,.6,5)]]),...j(A[0]),...j(A[1]),...j(A[2]),...j(A[3])],P={id:`endless`,name:`Endless`,area:O[0],mapIndex:0,waves:ue,startWater:650,startHull:100,introduces:[],maxCodeLines:0,endless:!0,node:{x:0,y:0},chapter:1,hpMul:1};function Me(e){let t=e.filter(e=>e.count>0).map((e,t)=>m(e.type,e.count,1,t/2));return{...P,id:`practice`,name:`Practice`,waves:[t],startWater:1e5,endless:!1}}function Ne(e){return e.map??Te[e.mapIndex]}const Pe=`daily-`;function Fe(e=/* @__PURE__ */ new Date){return`${e.getFullYear()}${String(e.getMonth()+1).padStart(2,`0`)}${String(e.getDate()).padStart(2,`0`)}`}function Ie(e=Fe()){let t=D(Number(e));return{...P,id:Pe+e,name:`Daily · ${t.name}`,waves:ue.slice(0,15),startWater:1200,endless:!1,maxCodeLines:20,map:t}}function Le(e){return e===`practice`?Me([]):e.startsWith(Pe)&&/^\d{8}$/.test(e.slice(6))?Ie(e.slice(6)):e===P.id?P:je.find(t=>t.id===e)}function Re(e){return je.find(t=>t.introduces.includes(e))}function ze(e){let t=r[e].unlock;return t?Re(t)?.chapter??null:1}d.filter(e=>ze(e)!==null);const F=1/60,I=e=>e.join(`|`),Be=[[RegExp(`\\bammo(\\s*=\\s*)(["'])(${I(c)})\\2`,`g`),`ammo$1Ammo.$3`],[RegExp(`\\bmode(\\s*=\\s*)(["'])(${I(l)})\\2`,`g`),`mode$1Scan.$3`],[RegExp(`\\bscan\\((\\s*)(["'])(${I(l)})\\2`,`g`),`scan($1Scan.$3`],[RegExp(`(["'])(${I(o)})\\1(\\s+(?:not\\s+)?in\\b)`,`g`),`Trait.$2$3`]];function Ve(e){return Be.reduce((e,[t,n])=>e.replace(t,n),e)}const L={normal:{name:`Normal`,cost:0,description:`Free. Weak against armor.`,armorPiercing:!1,splashRadius:0,splitterMul:1,freezeDuration:0},pierce:{name:`Pierce`,cost:1,description:`Full damage against armored.`,armorPiercing:!0,splashRadius:0,splitterMul:1,freezeDuration:0},explosive:{name:`Explosive`,cost:2,description:`Bigger blast, x1.5 against splitters.`,armorPiercing:!1,splashRadius:70,splitterMul:1.5,freezeDuration:0},cryo:{name:`Cryo`,cost:1,description:`Freezes the target for 1 s.`,armorPiercing:!1,splashRadius:0,splitterMul:1,freezeDuration:1}},He=[-10,0,10],Ue={basic:{type:`basic`,name:`Scav bike`,description:`Slow and fragile. Anything kills it.`,hp:3,speed:60,reward:2,traits:[],radius:9},fast:{type:`fast`,name:`Dune buggy`,description:`Twice as fast as a bike. Turn speed and lead matter.`,hp:2,speed:130,reward:3,traits:[`fast`],radius:10},armored:{type:`armored`,name:`War rig`,description:`Takes a quarter damage unless you shoot pierce ammo.`,hp:10,speed:45,reward:6,traits:[`armored`],radius:14},shielded:{type:`shielded`,name:`Shield crawler`,description:`A shield eats the first hit. Hit it twice.`,hp:4,speed:70,reward:4,traits:[`shielded`],radius:11},splitter:{type:`splitter`,name:`Convoy hauler`,description:`Breaks into three bikes when destroyed. Explosives hit it harder.`,hp:6,speed:55,reward:5,traits:[`splitter`],radius:13},camo:{type:`camo`,name:`Dust runner`,description:`Invisible to your code until you have Radar.`,hp:3,speed:75,reward:5,traits:[`camo`],radius:9},regen:{type:`regen`,name:`Patch truck`,description:`Repairs itself if you stop hitting it.`,hp:12,speed:50,reward:7,traits:[`regen`],radius:12},boss:{type:`boss`,name:`Warlord`,description:`Armored, regenerating and huge. Focus fire.`,hp:200,speed:30,reward:100,traits:[`armored`,`regen`,`boss`],radius:20}};function We(e,t){let n=1;return e.has(`armored`)&&!L[t].armorPiercing&&(n*=.25),e.has(`splitter`)&&(n*=L[t].splitterMul),n}var Ge=class{id;def;alive=!0;x=0;y=0;heading=0;dist;hp;maxHp;shield;speedNow;slowFactor=1;slowLeft=0;frozenLeft=0;auraSlow=1;markLeft=0;markBonus=0;revealed=!1;pingLeft=0;pingSlow=1;trapped=!1;designateLeft=0;lastDamageTime=-1/0;hits=0;hpMul;constructor(e,t,n,r){this.id=e,this.def=t,this.dist=n,this.hpMul=r,this.hp=this.maxHp=t.hp*r,this.shield=t.traits.includes(`shielded`),this.speedNow=t.speed}has(e){return e===`shielded`?this.shield:this.def.traits.includes(e)}traitMask(){let e=0;for(let t of o)this.has(t)&&(e|=s[t]);return e}};function Ke(e,t,n,r){e.frozenLeft>0?(e.frozenLeft-=r,e.speedNow=0):e.slowLeft>0?(e.slowLeft-=r,e.speedNow=e.def.speed*Math.min(e.slowFactor,e.auraSlow)):(e.speedNow=e.def.speed*e.auraSlow,e.slowFactor=1),e.markLeft=Math.max(0,e.markLeft-r),e.pingLeft=Math.max(0,e.pingLeft-r),e.designateLeft=Math.max(0,e.designateLeft-r),e.dist+=e.speedNow*r;let i=t.pointAt(e.dist);return e.x=i.x,e.y=i.y,e.heading=_(i.angle),e.has(`regen`)&&n-e.lastDamageTime>=1.5&&(e.hp=Math.min(e.maxHp,e.hp+2*r)),e.dist>=t.length?`leaked`:`moving`}const qe=[`basic`,`armored`,`fast`],Je=.05;var Ye=class{alive;hpMul=1;done=!1;acc=0;n=0;constructor(e){this.alive=e}update(e){this.acc+=e;let t=[];for(;this.acc>=Je;)this.acc-=Je,this.alive()+t.length<300&&t.push(qe[this.n++%qe.length]);return t}},Xe=class{groups;hpMul;time=0;spawned;constructor(e,t){this.groups=e,this.hpMul=t,this.spawned=e.map(()=>0)}update(e){this.time+=e;let t=[];return this.groups.forEach((e,n)=>{for(;this.spawned[n]<e.count&&this.time>=e.delay+this.spawned[n]*e.interval;)t.push(e.enemy),this.spawned[n]++}),t}get done(){return this.groups.every((e,t)=>this.spawned[t]>=e.count)}};function Ze(e,t){let n={damage:e.damage,rangeMul:1,cooldown:e.cooldown,splashRadius:e.splashRadius,turnSpeed:e.turnSpeed,slowDuration:e.slowDuration,slowFactor:e.slowFactor,pellets:5,cluster:0,ability:null,abilityCooldown:0,seesCamo:!1,salvo:1,fuel:3.5,agility:1,income:e.type===`purifier`?10:0,incomeInterval:5,killBonus:e.type===`purifier`?.25:0,markBonus:e.type===`purifier`?.5:0,auraSlow:1,coolAura:1,ventDamage:0,barricadeHp:13,barricades:2,spikeDps:0,killZone:!1,mineDamage:0,mineRadius:0,pingTime:3,pingRadius:0,pingSlow:1,revealAll:!1,allyRange:e.type===`spotter`?.2:0,designateAmp:e.type===`spotter`?.35:0,designateTime:3,overwatch:!1,allyFire:e.type===`spotter`?1.15:1},r=1;for(let a of i(e,t)){a.ability&&(n.ability=a.ability);let e=a.mods;e.damageAdd!==void 0&&(n.damage+=e.damageAdd),e.rangeMul!==void 0&&(n.rangeMul*=e.rangeMul),e.cooldownMul!==void 0&&(n.cooldown*=e.cooldownMul),e.splashMul!==void 0&&(n.splashRadius*=e.splashMul),e.turnMul!==void 0&&(n.turnSpeed*=e.turnMul),e.slowDurationMul!==void 0&&(n.slowDuration*=e.slowDurationMul),e.slowFactor!==void 0&&(n.slowFactor=e.slowFactor),e.pelletsAdd!==void 0&&(n.pellets+=e.pelletsAdd),e.clusterAdd!==void 0&&(n.cluster+=e.clusterAdd),e.abilityCooldownMul!==void 0&&(r*=e.abilityCooldownMul),e.camoSight&&(n.seesCamo=!0),e.salvoAdd!==void 0&&(n.salvo+=e.salvoAdd),e.fuelMul!==void 0&&(n.fuel*=e.fuelMul),e.agilityMul!==void 0&&(n.agility*=e.agilityMul),e.incomeAdd!==void 0&&(n.income+=e.incomeAdd),e.incomeIntervalMul!==void 0&&(n.incomeInterval*=e.incomeIntervalMul),e.bonusAdd!==void 0&&(n.killBonus+=e.bonusAdd,n.markBonus+=e.bonusAdd),e.auraSlow!==void 0&&(n.auraSlow*=e.auraSlow),e.coolAura!==void 0&&(n.coolAura*=e.coolAura),e.ventDamage!==void 0&&(n.ventDamage+=e.ventDamage),e.barricadeHpMul!==void 0&&(n.barricadeHp*=e.barricadeHpMul),e.barricadesAdd!==void 0&&(n.barricades+=e.barricadesAdd),e.spikeDpsAdd!==void 0&&(n.spikeDps+=e.spikeDpsAdd),e.killZone&&(n.killZone=!0),e.mineDamageAdd!==void 0&&(n.mineDamage+=e.mineDamageAdd),e.mineRadiusAdd!==void 0&&(n.mineRadius+=e.mineRadiusAdd),e.pingTimeMul!==void 0&&(n.pingTime*=e.pingTimeMul),e.pingRadiusAdd!==void 0&&(n.pingRadius+=e.pingRadiusAdd),e.pingSlow!==void 0&&(n.pingSlow*=e.pingSlow),e.revealAll&&(n.revealAll=!0),e.allyRangeAdd!==void 0&&(n.allyRange+=e.allyRangeAdd),e.designateAmpAdd!==void 0&&(n.designateAmp+=e.designateAmpAdd),e.designateTimeMul!==void 0&&(n.designateTime*=e.designateTimeMul),e.overwatch&&(n.overwatch=!0),e.allyFireMul!==void 0&&(n.allyFire*=e.allyFireMul)}return n.ability&&(n.abilityCooldown=n.ability.cooldown*r),n}var Qe=class{id;def;x;y;angle=0;width=120;heat=0;tiers=[0,0];cpuLevel=0;coolLevel=0;totalSpent;code=f;queuedCode=null;stats;action={kind:`none`};needsDecision=!0;sinceDecision=1/0;cooldownLeft=0;waitLeft=0;stallLeft=0;overheatLeft=0;firedThisAction=!1;sweepPos=0;sweepDir=1;prevVisible=/* @__PURE__ */ new Set;visible=[];lastDecision=``;lastOps=0;abilityLeft=0;damageDealt=0;incomeLeft=0;ventLeft=0;coolBoost=1;rangeBoost=1;fireBoost=1;fullVision=!1;designateBoost=0;constructor(e,t,n,r){this.id=e,this.def=t,this.x=n,this.y=r,this.totalSpent=t.cost,this.stats=Ze(t,this.tiers),this.incomeLeft=this.stats.incomeInterval,this.ventLeft=3}get level(){return this.tiers[0]+this.tiers[1]}setTiers(e){this.tiers=[e[0],e[1]],this.stats=Ze(this.def,this.tiers)}get auraRange(){return this.def.baseRange*this.stats.rangeMul}get range(){return pe(this.def.baseRange,this.stats.rangeMul,this.width)*this.rangeBoost}canSee(e,t){return this.canSeeWithin(e,t,this.range)}canSeeWithin(e,t,n){if(e.has(`camo`)&&!t&&!e.revealed&&e.pingLeft<=0)return!1;let r=n+e.def.radius;return x(e.x,e.y,this.x,this.y)>r*r?!1:this.width>=360||this.fullVision||e.pingLeft>0?!0:Math.abs(v(this.angle,y(this.x,this.y,e.x,e.y)))<=this.width/2}clearStall(){this.action={kind:`none`},this.needsDecision=!0,this.stallLeft=0}resetForBuild(){this.action={kind:`none`},this.needsDecision=!0,this.sinceDecision=1/0,this.heat=0,this.cooldownLeft=0,this.waitLeft=0,this.stallLeft=0,this.overheatLeft=0,this.firedThisAction=!1,this.abilityLeft=0,this.incomeLeft=this.stats.incomeInterval,this.ventLeft=3,this.prevVisible.clear(),this.visible.length=0}};const $e=()=>({shots:0,misses:0,overkill:0,scanSeconds:0,leaks:[]}),R=.5,et=.2,tt=e=>Math.round(r[e].cost*.1),nt=()=>Object.fromEntries(d.map(e=>[e,[3,3]]));function rt(e){let t=0;for(let n=0;n<e.length;n++)e[n].alive&&(e[t++]=e[n]);e.length=t}const z={ok:!0},B=e=>({ok:!1,error:e});var V=class{brain;level;map;path;water;hull;leaks=0;wave=0;phase=`build`;time=0;autoStart=!1;won=!1;stress=!1;practice=!1;lastRequests=/* @__PURE__ */ new Map;unlocks;starterCode={};tierUnlocks=nt();turrets=[];enemies=[];projectiles=[];effects=[];logs=[];events=[];errorPause=null;waveStartTime=0;stats=$e();hookEnemies=/* @__PURE__ */ new Map;nextEnemyId=1;nextTurretId=1;nextMissileId=1;spawner=null;autoStartLeft=-1;enemyById=/* @__PURE__ */ new Map;enemiesDirty=!1;projectilesDirty=!1;constructor(e,t=P,n=[]){this.brain=e,this.level=t,this.map=Ne(t),this.path=new C(this.map.path),this.water=t.startWater,this.hull=t.startHull,this.unlocks=new Set(n),e.setPath(this.path.points),e.setUnlocks(this.unlocks)}getTurret(e){return this.turrets.find(t=>t.id===e)}canPlace(e,t,n,r=-1){return this.phase===`gameover`||t<22||t>this.map.width-22||n<22||n>this.map.height-22||this.path.distanceTo(t,n)<this.map.pathWidth/2+22||we(this.map,t,n,22)?!1:this.turrets.every(e=>e.id===r||x(e.x,e.y,t,n)>=1936)}placeTurret(e,n,i){if(!this.canPlace(e,n,i))return B(`Can't build here`);let a=r[e];if(a.unlock&&!this.unlocks.has(a.unlock)&&!this.practice)return B(`${a.name} isn't unlocked yet`);if(this.water<a.cost)return B(`Not enough water`);let o=new Qe(this.nextTurretId++,a,n,i);this.water-=a.cost,this.turrets.push(o);let s=this.starterCode[e];return o.code=s&&this.brain.install(o.id,s,t[0].budget).length===0?s:f,o.code===`def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan(Scan.spin, width=120)
`&&this.brain.install(o.id,f,t[0].budget),{ok:!0,turretId:o.id}}restoreTurret(e){let n=new Qe(e.id,r[e.type],e.x,e.y);n.angle=e.angle,n.setTiers(e.tiers),n.cpuLevel=e.cpuLevel,n.coolLevel=e.coolLevel??0,n.totalSpent=e.totalSpent,n.code=e.code,this.turrets.push(n),this.nextTurretId=Math.max(this.nextTurretId,e.id+1),this.brain.install(n.id,n.code,t[n.cpuLevel].budget).length>0&&(n.code=f,this.brain.install(n.id,f,t[n.cpuLevel].budget))}moveTurret(e,t,n){let r=this.getTurret(e);if(!r)return B(`No such turret`);if(!this.canPlace(r.def.type,t,n,e))return B(`Can't build here`);let i=tt(r.def.type);return this.water<i?B(`Not enough water`):(this.water-=i,r.x=t,r.y=n,r.clearStall(),r.prevVisible.clear(),z)}upgradeTurret(e,t){let n=this.getTurret(e);if(!n)return B(`No such turret`);let r=a(n.tiers,t,this.tierUnlocks[n.def.type]);if(r)return B(r);let i=n.def.paths[t].tiers[n.tiers[t]].cost;if(this.water<i)return B(`Not enough water`);this.water-=i,n.totalSpent+=i;let o=[n.tiers[0],n.tiers[1]];return o[t]++,n.setTiers(o),z}get waveElapsed(){return this.time-this.waveStartTime}upgradeCpu(e){let n=this.getTurret(e);if(!n)return B(`No such turret`);if(n.cpuLevel>=t.length-1)return B(`Max CPU`);let r=t[n.cpuLevel+1].cost;return this.water<r?B(`Not enough water`):(this.water-=r,n.cpuLevel++,n.totalSpent+=r,this.brain.setCpuBudget(e,t[n.cpuLevel].budget),z)}upgradeCooling(t){let n=this.getTurret(t);if(!n)return B(`No such turret`);if(n.coolLevel>=e.length-1)return B(`Max cooling`);let r=e[n.coolLevel+1].cost;return this.water<r?B(`Not enough water`):(this.water-=r,n.coolLevel++,n.totalSpent+=r,z)}sellTurret(e){let t=this.getTurret(e);return t?(this.water+=Math.floor(t.totalSpent*le),this.turrets=this.turrets.filter(e=>e!==t),this.brain.remove(e),z):B(`No such turret`)}deployCost(e,t){let n=this.brain.validate(e),r=n.errors.length>0?0:this.brain.diffTokens(t,e);return{cost:this.practice?0:+r,tokens:r,lines:n.lines,errors:n.errors}}deploy(e,t){let n=this.getTurret(e);return n?this.practice?this.installCode(n,t):this.phase===`wave`&&!this.errorPause?this.queueDeploy(n,t):this.phase!==`build`&&!this.errorPause?B(`Code can only be deployed between waves`):this.installCode(n,t):B(`No such turret`)}queueDeploy(e,t){if(t===e.code)return e.queuedCode=null,z;let{errors:n}=this.deployCost(t,e.code);return n.length>0?B(n[0].message):(e.queuedCode=t,z)}installCode(e,n){if(e.queuedCode=null,n===e.code)return z;let{cost:r,errors:i}=this.deployCost(n,e.code);if(i.length>0)return B(i[0].message);if(this.water<r)return B(`Not enough water`);let a=this.brain.install(e.id,n,t[e.cpuLevel].budget);return a.length>0?B(a[0].message):(this.water-=r,e.code=n,this.errorPause&&e.clearStall(),z)}installQueued(){for(let e of this.turrets){let t=e.queuedCode;if(t===null)continue;let n=this.deployCost(t,e.code).cost,r=this.installCode(e,t);r.ok?this.logs.push({turretId:e.id,level:`info`,text:`Queued code deployed (-${n} water)`}):this.logs.push({turretId:e.id,level:`warn`,text:`Queued deploy failed: ${r.error}`})}}resume(){return this.errorPause?(this.errorPause=null,z):B(`Not paused`)}startWave(){if(this.phase===`gameover`)return B(`Game over`);if(this.phase!==`build`)return B(`Wave already running`);if(this.won)return B(`Level cleared`);this.wave++;let e=this.level.waves,t=this.practice?0:this.wave-1;if(t<e.length)this.spawner=new Xe(e[t],this.level.hpMul);else{let t=de(this.wave,e.length);this.spawner=new Xe(t.groups,t.hpMul)}this.phase=`wave`,this.autoStartLeft=-1,this.waveStartTime=this.time,this.stats=$e();for(let e of this.turrets)e.resetForBuild(),e.damageDealt=0;return this.events.push({type:`waveStart`,wave:this.wave}),z}startStress(){this.stress=!0,this.startWave(),this.spawner=new Ye(()=>this.enemies.length)}setAutoStart(e){this.autoStart=e}step(){if(this.phase===`gameover`)return;if(this.phase===`build`){this.autoStartLeft>0&&(this.autoStartLeft-=F,this.autoStartLeft<=0&&this.startWave());return}let e=this.spawner;if(e&&!this.errorPause){this.time+=F;for(let t of e.update(F))this.spawnEnemy(t,0,e.hpMul);this.updateSupport();for(let e of this.enemies)e.alive&&Ke(e,this.path,this.time,.016666666666666666)===`leaked`&&(!this.stress&&!this.practice&&(this.hull-=Math.min(Math.ceil(e.hp),50),this.leaks++),this.stress||this.stats.leaks.push({type:e.def.type,reason:this.leakReason(e)}),e.alive=!1,this.enemiesDirty=!0);if(this.hull<=0)this.hull=0,this.phase=`gameover`,this.events.push({type:`gameOver`,wave:this.wave});else{for(let e of this.turrets)this.updateTurret(e);if(this.runDecisions(),this.projectiles.length>0){this.enemyById.clear();for(let e of this.enemies)this.enemyById.set(e.id,e);for(let e of this.projectiles)this.updateProjectile(e)}this.enemiesDirty&&=(rt(this.enemies),!1),this.projectilesDirty&&=(rt(this.projectiles),!1),e.done&&this.enemies.length===0&&this.endWave()}}}updateSupport(){for(let e of this.enemies)e.auraSlow=e.pingLeft>0?e.pingSlow:1,e.revealed=!1,e.trapped=!1;for(let e of this.turrets)e.coolBoost=1,e.rangeBoost=1,e.fireBoost=1,e.fullVision=!1,e.designateBoost=0;for(let e of this.turrets)e.def.type===`purifier`?this.updatePurifier(e):e.def.type===`radar`?this.updateRadar(e):e.def.type===`spotter`&&this.updateSpotter(e);this.updateBarricades()}updateRadar(e){for(let t of this.enemies)(e.stats.revealAll||this.inAura(e,t.x,t.y,t.def.radius))&&(t.revealed=!0)}updateSpotter(e){let t=e.stats;for(let n of this.turrets)n!==e&&n.def.type!==`spotter`&&this.inAura(e,n.x,n.y,0)&&(n.rangeBoost=Math.max(n.rangeBoost,1+t.allyRange),n.fireBoost=Math.max(n.fireBoost,t.allyFire),n.designateBoost=Math.max(n.designateBoost,t.designateAmp),t.overwatch&&(n.fullVision=!0))}updatePurifier(e){let t=e.stats;if(e.incomeLeft-=F,e.incomeLeft<=0&&(e.incomeLeft+=t.incomeInterval,this.water+=t.income,this.stress||this.effects.push({kind:`reward`,x1:e.x,y1:e.y-22,x2:t.income,y2:1})),t.coolAura>1)for(let n of this.turrets)this.inAura(e,n.x,n.y,0)&&(n.coolBoost=Math.max(n.coolBoost,t.coolAura));let n=this.enemies.filter(t=>t.alive&&this.inAura(e,t.x,t.y,t.def.radius));if(t.auraSlow<1)for(let e of n)e.auraSlow=Math.min(e.auraSlow,t.auraSlow);if(t.ventDamage>0&&(e.ventLeft=Math.max(0,e.ventLeft-F),e.ventLeft===0&&n.length>0)){e.ventLeft=3,this.effects.push({kind:`explosion`,x1:e.x,y1:e.y,x2:e.auraRange,y2:0});for(let r of n)r.alive&&this.hitEnemy(r,t.ventDamage,`normal`,1,0,e)}}inAura(e,t,n,r){let i=e.auraRange+r;return x(t,n,e.x,e.y)<=i*i}leakReason(e){let t=this.unlocks.has(`radar`)||this.turrets.some(e=>e.stats.seesCamo||e.def.type===`radar`);return e.has(`camo`)&&!t?`Camo: no turret could see it`:e.hits===0?`Never hit`:e.has(`armored`)?`Armored: normal ammo does a quarter damage`:e.has(`regen`)?`Repaired itself between hits`:`Got through with ${Math.ceil(e.hp/e.maxHp*100)}% HP`}get tick(){return Math.round(this.time/F)}spawnEnemy(e,t,n){let r=new Ge(this.nextEnemyId++,Ue[e],t,n),i=this.path.pointAt(r.dist);r.x=i.x,r.y=i.y,r.heading=_(i.angle),this.enemies.push(r)}endWave(){this.water+=170+this.wave,this.phase=`build`,this.projectiles=[];for(let e of this.turrets)e.resetForBuild();this.installQueued(),this.events.push({type:`waveEnd`,wave:this.wave,stats:this.stats}),!this.level.endless&&!this.practice&&this.wave===this.level.waves.length?(this.won=!0,this.events.push({type:`win`,wave:this.wave,result:this.result()})):this.autoStart&&(this.autoStartLeft=1)}codeLines(){let e=0;for(let t of new Set(this.turrets.map(e=>e.code)))e=Math.max(e,this.brain.validate(t).lines);return e}result(){let e=this.codeLines();return{levelId:this.level.id,stars:[!0,this.leaks===0,e<=this.level.maxCodeLines],leaks:this.leaks,codeLines:e,maxCodeLines:this.level.maxCodeLines}}updateTurret(t){let n=t.action.kind===`wait`&&t.overheatLeft<=0;if(t.heat=Math.max(0,t.heat-e[t.coolLevel].rate*(n?2:1)*t.coolBoost*F),t.cooldownLeft=Math.max(0,t.cooldownLeft-F),t.abilityLeft=Math.max(0,t.abilityLeft-F),t.action.kind===`scan`&&(this.stats.scanSeconds+=F),t.sinceDecision+=F,t.overheatLeft>0){t.overheatLeft-=F,t.overheatLeft<=0&&(t.overheatLeft=0,t.needsDecision=!0);return}if(t.stallLeft>0){t.stallLeft-=F,t.stallLeft<=0&&(t.stallLeft=0,t.needsDecision=!0);return}let r=this.unlocks.has(`radar`)||t.stats.seesCamo,i=t.range,a=t.visible;a.length=0;for(let e of this.enemies)e.alive&&t.canSeeWithin(e,r,i)&&a.push(e);let o=t.action;switch(o.kind){case`none`:case`error`:t.needsDecision=!0;break;case`wait`:t.waitLeft-=F,t.waitLeft<=0&&(t.needsDecision=!0);break;case`scan`:{let e=t.stats.turnSpeed*.5,n=t.stats.turnSpeed*F;if(o.mode===`spin`)t.angle=_(t.angle+(o.clockwise===!1?-1:1)*e*F);else if(o.mode===`sweep`){let r=_(o.right-o.left);r===0?t.angle=b(t.angle,o.left,n):(t.sweepPos+=t.sweepDir*e*F,t.sweepPos>=r?(t.sweepPos=r,t.sweepDir=-1):t.sweepPos<=0&&(t.sweepPos=0,t.sweepDir=1),t.angle=b(t.angle,_(o.left+t.sweepPos),n))}else t.angle=b(t.angle,o.angle,n);a.some(e=>!t.prevVisible.has(e.id))&&(t.needsDecision=!0);break}case`fire`:{let e=null,n,r;if(`enemyId`in o.target){let i=o.target.enemyId;if(e=a.find(e=>e.id===i)??null,!e){t.needsDecision=!0;break}n=e.x,r=e.y}else n=o.target.x,r=o.target.y;let i=y(t.x,t.y,n,r);t.angle=b(t.angle,i,t.stats.turnSpeed*F),t.firedThisAction?t.cooldownLeft<=0&&(t.needsDecision=!0):Math.abs(v(t.angle,i))<=5&&t.cooldownLeft<=0&&(this.shoot(t,o,e,n,r),t.firedThisAction=!0);break}}t.prevVisible.clear();for(let e of a)t.prevVisible.add(e.id)}shoot(e,t,n,r,i){let a=e.def,o=t.ammo,s=L[o].cost;this.water<s?(this.logs.push({turretId:e.id,level:`warn`,text:`Not enough water for ${o}, fired normal`}),o=`normal`):this.water-=s;let c=t.rate;e.heat+=a.heatPerShot*c*c,e.cooldownLeft=e.stats.cooldown/c/e.fireBoost,e.heat>=100&&(e.overheatLeft=3,e.heat=100,this.logs.push({turretId:e.id,level:`warn`,text:`Overheated! Stopped for 3s`})),this.effects.push({kind:`muzzle`,x1:e.x,y1:e.y,x2:r,y2:i});let l=e.stats;switch(a.projectile){case`hitscan`:if(this.effects.push({kind:`tracer`,x1:e.x,y1:e.y,x2:r,y2:i}),this.stats.shots++,n)this.hitEnemy(n,l.damage,o,l.slowFactor,l.slowDuration,e);else{let t=this.enemies.length,n=!1;for(let a=0;a<t;a++){let t=this.enemies[a];t.alive&&x(t.x,t.y,r,i)<=144&&(this.hitEnemy(t,l.damage,o,l.slowFactor,l.slowDuration,e),n=!0)}n||this.stats.misses++}break;case`bullet`:case`frost`:this.projectiles.push({kind:a.projectile,x:e.x,y:e.y,tx:r,ty:i,targetId:n?.id??-1,speed:a.projectileSpeed,damage:l.damage,ammo:o,splashRadius:0,slowFactor:l.slowFactor,slowDuration:l.slowDuration,alive:!0,cluster:0,owner:e});break;case`shell`:this.fireShell(e,r,i,o);break;case`missile`:this.launchMissiles(e,n,r,i,o);break;case`barricade`:this.dropBarricade(e,n,r,i,o);break;case`ping`:n&&this.ping(e,n);break;case`designate`:n&&(n.designateLeft=Math.max(n.designateLeft,l.designateTime),this.effects.push({kind:`tracer`,x1:e.x,y1:e.y,x2:r,y2:i}));break;case`mark`:n&&(n.markLeft=4,n.markBonus=Math.max(n.markBonus,l.markBonus),this.effects.push({kind:`tracer`,x1:e.x,y1:e.y,x2:r,y2:i}))}}ping(e,t){let n=e.stats;for(let e of this.enemies)!e.alive||e!==t&&x(e.x,e.y,t.x,t.y)>n.pingRadius*n.pingRadius||(e.pingSlow=e.pingLeft>0?Math.min(e.pingSlow,n.pingSlow):n.pingSlow,e.pingLeft=Math.max(e.pingLeft,n.pingTime));this.effects.push({kind:`tracer`,x1:e.x,y1:e.y,x2:t.x,y2:t.y})}dropBarricade(e,t,n,r,i){let a;if(t)a=t.dist+t.def.radius+40;else if(this.path.distanceTo(n,r)<=this.map.pathWidth/2)a=this.path.project(n,r);else{this.logs.push({turretId:e.id,level:`warn`,text:`A barricade must stand on the road`});return}if(a>=this.path.length)return;let o=e.stats,s=this.projectiles.filter(t=>t.alive&&t.barricade&&t.owner===e);s.length>=o.barricades&&(s[0].alive=!1,this.projectilesDirty=!0);let c=this.path.pointAt(a),l=this.path.pointAt(a+1);this.projectiles.push({kind:`barricade`,x:c.x,y:c.y,tx:l.x,ty:l.y,targetId:-1,speed:0,damage:0,ammo:i,splashRadius:0,slowFactor:1,slowDuration:0,alive:!0,cluster:0,owner:e,barricade:{hp:o.barricadeHp,maxHp:o.barricadeHp,dist:a,spikeDps:o.spikeDps,spikeLeft:R,killZone:o.killZone,mineDamage:o.mineDamage,mineRadius:o.mineRadius}})}updateBarricades(){for(let e of this.projectiles){let t=e.barricade;if(!t||!e.alive)continue;t.spikeLeft-=F;let n=t.spikeLeft<=0;n&&(t.spikeLeft+=R);let r=null;for(let i of this.enemies)!i.alive||i.dist>=t.dist||i.dist+i.def.radius<t.dist-6||(i.auraSlow=0,t.killZone&&(i.trapped=!0),(!r||i.maxHp>r.maxHp)&&(r=i),n&&t.spikeDps>0&&this.hitEnemy(i,t.spikeDps*R,e.ammo,1,0,e.owner));r&&(t.hp-=(2+r.maxHp*.25)*F),t.hp<=0&&this.breakBarricade(e)}}breakBarricade(e){let t=e.barricade;if(e.alive=!1,this.projectilesDirty=!0,t.mineDamage<=0)return;this.effects.push({kind:`explosion`,x1:e.x,y1:e.y,x2:t.mineRadius,y2:0});let n=t.mineRadius;for(let r of[...this.enemies])r.alive&&x(r.x,r.y,e.x,e.y)<=(n+r.def.radius)**2&&this.hitEnemy(r,t.mineDamage,e.ammo,1,0,e.owner)}launchMissiles(e,t,n,r,i){let a=e.stats;for(let o=0;o<a.salvo;o++)this.projectiles.push({kind:`missile`,x:e.x,y:e.y,tx:n,ty:r,targetId:t?.id??-1,speed:e.def.projectileSpeed*a.agility,damage:a.damage,ammo:i,splashRadius:a.splashRadius,slowFactor:1,slowDuration:0,alive:!0,cluster:0,owner:e,missile:{id:this.nextMissileId++,heading:_(e.angle+(o-(a.salvo-1)/2)*18),turnRate:220*a.agility,fuel:a.fuel,guideLeft:et,point:t===null}})}globalTargets(e){let t=this.unlocks.has(`radar`)||e.stats.seesCamo;return this.enemies.filter(e=>e.alive&&(t||!e.has(`camo`))).sort((e,t)=>t.dist-e.dist)}updateMissile(e){let t=e.missile;if(!t)return;t.guideLeft-=F,t.fuel-=F;let n=e.targetId>=0?this.enemyById.get(e.targetId):void 0;if(n?.alive)e.tx=n.x,e.ty=n.y;else if(!t.point&&e.owner){let t=this.globalTargets(e.owner)[0];t&&(e.targetId=t.id,e.tx=t.x,e.ty=t.y)}t.heading=b(t.heading,y(e.x,e.y,e.tx,e.ty),t.turnRate*F);let r=e.speed*F,i=t.heading*Math.PI/180;e.x+=Math.cos(i)*r,e.y+=Math.sin(i)*r;let a=this.enemies.find(t=>t.alive&&x(t.x,t.y,e.x,e.y)<=(t.def.radius+6)**2),o=t.point&&x(e.x,e.y,e.tx,e.ty)<=r*r;a||o?(this.stats.shots++,this.detonate(e)||this.stats.misses++):t.fuel<=0&&(this.stats.shots++,this.stats.misses++,e.alive=!1,this.projectilesDirty=!0,this.effects.push({kind:`impact`,x1:e.x,y1:e.y,x2:e.x,y2:e.y}))}detonate(e){e.alive=!1,this.projectilesDirty=!0;let t=!1,n=this.enemies.length;for(let r=0;r<n;r++){let n=this.enemies[r];if(!n.alive)continue;let i=e.splashRadius+n.def.radius;x(n.x,n.y,e.x,e.y)<=i*i&&(this.hitEnemy(n,e.damage,e.ammo,e.slowFactor,e.slowDuration,e.owner),t=!0)}return this.effects.push({kind:`explosion`,x1:e.x,y1:e.y,x2:e.splashRadius,y2:0}),t}fireShell(e,t,n,r){let i=e.def,a=e.stats;this.projectiles.push({kind:`shell`,x:e.x,y:e.y,tx:t,ty:n,targetId:-1,speed:i.projectileSpeed,damage:a.damage,ammo:r,splashRadius:(L[r].splashRadius||i.splashRadius)*(a.splashRadius/i.splashRadius),slowFactor:a.slowFactor,slowDuration:a.slowDuration,alive:!0,cluster:a.cluster,owner:e})}dropBomblets(e){for(let t=0;t<e.cluster;t++){let n=t/e.cluster*Math.PI*2;this.projectiles.push({...e,tx:e.tx+Math.cos(n)*35,ty:e.ty+Math.sin(n)*35,x:e.tx,y:e.ty,speed:200,damage:e.damage*.5,splashRadius:22,alive:!0,cluster:0})}}useAbility(e,t,n,r,i){if(e.abilityLeft=e.stats.abilityCooldown,this.effects.push({kind:`muzzle`,x1:e.x,y1:e.y,x2:n,y2:r}),t.id===`mortar`){this.fireShell(e,S(n,0,this.map.width),S(r,0,this.map.height),`normal`);return}let a=e.visible.filter(e=>e.alive&&x(e.x,e.y,n,r)<=4900).sort((e,t)=>x(e.x,e.y,n,r)-x(t.x,t.y,n,r));i&&!a.includes(i)&&a.unshift(i);let o=e.stats;for(let t=0;t<o.pellets;t++){let i=a.length>0?a[t%a.length]:null;this.projectiles.push({kind:`bullet`,x:e.x,y:e.y,tx:i?.x??n,ty:i?.y??r,targetId:i?.id??-1,speed:e.def.projectileSpeed,damage:o.damage,ammo:`normal`,splashRadius:0,slowFactor:o.slowFactor,slowDuration:o.slowDuration,alive:!0,cluster:0,owner:e})}}updateProjectile(e){if(!e.alive)return;if(e.missile){this.updateMissile(e);return}if(e.barricade)return;let t=e.targetId>=0?this.enemyById.get(e.targetId):void 0;t?.alive&&(e.tx=t.x,e.ty=t.y);let n=e.speed*F,r=e.tx-e.x,i=e.ty-e.y,a=Math.hypot(r,i);a>n?(e.x+=r/a*n,e.y+=i/a*n):(e.x=e.tx,e.y=e.ty,e.alive=!1,this.projectilesDirty=!0,this.stats.shots++,e.kind===`shell`?(this.detonate(e)||this.stats.misses++,e.cluster>0&&this.dropBomblets(e)):t?.alive?(this.hitEnemy(t,e.damage,e.ammo,e.slowFactor,e.slowDuration,e.owner),this.effects.push({kind:`impact`,x1:e.tx,y1:e.ty,x2:e.tx,y2:e.ty})):this.stats.misses++)}hitEnemy(e,t,n,r,i,a){let o=L[n].freezeDuration;if(o>0?e.frozenLeft=Math.max(e.frozenLeft,o):i>0&&(e.slowFactor=Math.min(e.slowFactor,r),e.slowLeft=Math.max(e.slowLeft,i)),e.hits++,e.shield){e.shield=!1,e.lastDamageTime=this.time;return}let s=1+(a&&e.designateLeft>0?a.designateBoost:0)+(e.pingLeft>0?.25:0)+(e.trapped?.25:0),c=t*We(e,n)*s;a&&(a.damageDealt+=Math.min(Math.max(e.hp,0),c)),c>e.hp&&e.alive&&(this.stats.overkill+=c-Math.max(e.hp,0)),e.hp-=c,e.lastDamageTime=this.time,this.stress||this.effects.push({kind:`damage`,x1:e.x,y1:e.y-e.def.radius,x2:c,y2:0}),e.hp<=0&&e.alive&&this.kill(e)}kill(e){e.alive=!1,this.enemiesDirty=!0;let t=Math.round(e.def.reward*(1+this.killBonus(e)));if(this.water+=t,this.stress||this.effects.push({kind:`reward`,x1:e.x,y1:e.y,x2:t,y2:0}),e.has(`splitter`))for(let t of He)this.spawnEnemy(`basic`,Math.max(0,e.dist+t),e.hpMul)}killBonus(e){let t=e.markLeft>0?e.markBonus:0;for(let n of this.turrets)n.stats.killBonus>t&&this.inAura(n,e.x,e.y,e.def.radius)&&(t=n.stats.killBonus);return t}decisionEnemy(e,t){return{id:e.id,hp:e.hp,maxHp:e.maxHp,traits:e.traitMask(),progress:e.dist/this.path.length,speed:e.speedNow,maxSpeed:e.def.speed,distance:Math.hypot(e.x-t.x,e.y-t.y),pathDist:e.dist,x:e.x,y:e.y}}request(t,n,r){return{turretId:t.id,type:t.def.type,x:t.x,y:t.y,angle:t.angle,heat:t.heat,cooling:e[t.coolLevel].rate,tiers:t.tiers,hook:r?.id??null,enemies:n.map(e=>this.decisionEnemy(e,t))}}abilityTargets(e,t){return t.global?this.globalTargets(e):e.visible.filter(e=>e.alive).sort((e,t)=>t.dist-e.dist)}runDecisions(){let e=e=>e.stallLeft<=0&&e.overheatLeft<=0,t=[];this.hookEnemies.clear();for(let n of this.turrets){let r=n.stats.ability;if(!r||n.abilityLeft>0||!e(n))continue;let i=this.abilityTargets(n,r);i.length!==0&&(this.hookEnemies.set(n.id,i),t.push(this.request(n,i,r)))}for(let n of this.turrets)n.needsDecision&&n.sinceDecision>=.1&&e(n)&&t.push(this.request(n,n.visible.filter(e=>e.alive).sort((e,t)=>t.dist-e.dist),null));let n=/* @__PURE__ */ new Map;for(let e of this.projectiles){let r=e.missile,i=e.owner;if(!r||!e.alive||!i||r.guideLeft>0||!this.turrets.includes(i))continue;r.guideLeft=et;let a=this.globalTargets(i);a.length!==0&&(n.set(t.length,{missile:e,targets:a}),t.push({...this.request(i,a,null),x:e.x,y:e.y,angle:r.heading,hook:`guide`,missile:{id:r.id,fuel:r.fuel},enemies:a.map(t=>this.decisionEnemy(t,e))}))}if(t.length===0)return;let r=this.tick;if(this.practice)for(let e of t)this.lastRequests.set(e.turretId,{tick:r,request:e});let i=this.brain.decide(t);for(let e of i.logs)e.tick=r;this.logs.push(...i.logs);for(let e of i.logs)e.level===`error`&&this.pauseOnError(e.turretId,e.text);i.decisions.forEach((e,t)=>{let r=n.get(t);r&&this.applyGuide(r.missile,e.action,r.targets)});for(let e of i.decisions){let t=this.getTurret(e.turretId);t&&e.hook!==`guide`&&(e.hook?this.applyHook(t,e.action):(t.needsDecision=!1,t.sinceDecision=0,t.firedThisAction=!1,t.lastOps=e.ops,this.applyAction(t,e.action)))}}applyGuide(e,t,n){let r=e.missile;if(r&&e.alive&&t.kind===`fire`){if(`enemyId`in t.target){let i=t.target.enemyId,a=n.find(e=>e.id===i&&e.alive);if(!a){e.owner&&this.logs.push({turretId:e.owner.id,level:`warn`,text:`guide(): target #${i} is gone, kept course`});return}e.targetId=a.id,r.point=!1}else Number.isFinite(t.target.x)&&Number.isFinite(t.target.y)&&(e.targetId=-1,e.tx=t.target.x,e.ty=t.target.y,r.point=!0)}}applyHook(e,t){let n=e.stats.ability,r=this.hookEnemies.get(e.id)??[];if(n)switch(t.kind){case`default`:{let t=r.find(e=>e.alive);t&&this.useAbility(e,n,t.x,t.y,t);return}case`fire`:if(`enemyId`in t.target){let i=t.target.enemyId,a=r.find(e=>e.id===i&&e.alive);if(!a){this.stallWithError(e,`Target #${i} is not visible`),e.abilityLeft=1;return}this.useAbility(e,n,a.x,a.y,a)}else Number.isFinite(t.target.x)&&Number.isFinite(t.target.y)?this.useAbility(e,n,t.target.x,t.target.y,null):(this.stallWithError(e,`Invalid target point`),e.abilityLeft=1);return;case`error`:e.abilityLeft=1;return;default:e.abilityLeft=.5}}pauseOnError(e,t){this.phase===`wave`&&!this.errorPause&&(this.errorPause={turretId:e,text:t})}stallWithError(e,t){this.logs.push({turretId:e.id,level:`error`,text:t}),this.pauseOnError(e.id,t),e.stallLeft=1,e.action={kind:`error`,stall:1},e.lastDecision=`error`}applyAction(e,t){switch(t.kind){case`fire`:{if(!e.def.ammo.includes(t.ammo)){this.stallWithError(e,`${e.def.name} can't use ${t.ammo} ammo`);return}let n=this.unlocks.has(`thermal`)&&Number.isFinite(t.rate)?S(t.rate,.25,3):1;if(`enemyId`in t.target){let r=t.target.enemyId;if(!e.visible.some(e=>e.id===r&&e.alive)){this.stallWithError(e,`Target #${r} is not visible`);return}e.action={kind:`fire`,target:{enemyId:r},ammo:t.ammo,rate:n},e.lastDecision=`fire #${r} ${t.ammo} x${n}`}else{let{x:r,y:i}=t.target;if(!Number.isFinite(r)||!Number.isFinite(i)){this.stallWithError(e,`Invalid target point`);return}let a=S(r,0,this.map.width),o=S(i,0,this.map.height),s=e.range,c=Math.hypot(a-e.x,o-e.y);c>s&&(a=e.x+(a-e.x)/c*s,o=e.y+(o-e.y)/c*s),e.action={kind:`fire`,target:{x:a,y:o},ammo:t.ammo,rate:n},e.lastDecision=`fire (${Math.round(a)}, ${Math.round(o)}) ${t.ammo} x${n}`}return}case`wait`:{let n=Number.isFinite(t.seconds)?S(t.seconds,.05,10):.5;e.waitLeft=n,e.action={kind:`wait`,seconds:n},e.lastDecision=`wait ${n}s`;return}case`scan`:{let n=e=>Number.isFinite(e)?e:0,r=Number.isFinite(t.width)?S(t.width,20,360):120,i=_(n(t.angle)),a=_(n(t.left)),o=_(n(t.right));e.width=r;let s=t.clockwise!==!1;t.mode===`sweep`&&(e.sweepPos=s?0:_(o-a),e.sweepDir=s?1:-1),e.action={kind:`scan`,mode:t.mode,width:r,angle:i,left:a,right:o,clockwise:s},e.lastDecision=t.mode===`hold`?`scan hold ${Math.round(i)}° w${r}`:t.mode===`spin`?`scan spin${s?``:` ccw`} w${r}`:`scan sweep ${Math.round(a)}°-${Math.round(o)}° w${r}`;return}case`error`:case`default`:e.stallLeft=S(t.kind===`error`&&Number.isFinite(t.stall)?t.stall:1,.1,5),e.action={kind:`error`,stall:e.stallLeft},e.lastDecision=`error`;return}}};function it(e){return{version:3,levelId:e.level.id,water:e.water,leaks:e.leaks,hull:e.hull,wave:e.wave,won:e.won,autoStart:e.autoStart,turrets:e.turrets.map(e=>({id:e.id,type:e.def.type,x:e.x,y:e.y,angle:e.angle,tiers:e.tiers,cpuLevel:e.cpuLevel,coolLevel:e.coolLevel,code:e.code,totalSpent:e.totalSpent})),savedAt:Date.now()}}function at(e,t,n){let r=Le(t.levelId);if(!r)throw Error(`Unknown level ${t.levelId}`);let i=new V(e,r,n);i.water=t.water,i.leaks=t.leaks,i.hull=t.hull,i.wave=t.wave,i.won=t.won,i.autoStart=t.autoStart;for(let e of t.turrets)i.restoreTurret({...e,code:Ve(e.code)});return i}const H={shield:1,frozen:2,slowed:4,camo:8,marked:16,pinged:32,designated:64},ot=[`bullet`,`shell`,`frost`,`missile`,`barricade`],st=[`tracer`,`explosion`,`impact`,`muzzle`,`damage`,`reward`],ct=1e6;let U=null,W=null,G=1,K=!1,q=0,lt=!1;function J(e,t=[]){self.postMessage(e,t)}function ut(e){if(e.overheatLeft>0)return`overheat`;if(e.stallLeft>0)return`stall`;switch(e.action.kind){case`none`:return`idle`;case`error`:return`stall`;default:return e.action.kind}}function dt(e,n){return{id:e.id,type:e.def.type,x:e.x,y:e.y,angle:e.angle,width:e.width,range:e.range,heat:e.heat,tiers:e.tiers,cpuLevel:e.cpuLevel,cpuBudget:t[e.cpuLevel].budget,coolLevel:e.coolLevel,state:ut(e),lastDecision:e.lastDecision,lastOps:e.lastOps,totalSpent:e.totalSpent,sellValue:Math.floor(e.totalSpent*le),queued:e.queuedCode!==null,dps:n>0?e.damageDealt/n:0,abilityReady:e.stats.ability!==null&&e.abilityLeft<=0}}function ft(e,t){let n=new Float32Array(e.enemies.length*7),r=0;for(let t of e.enemies)n[r++]=te.indexOf(t.def.type),n[r++]=t.x,n[r++]=t.y,n[r++]=t.heading,n[r++]=t.hp/t.maxHp,n[r++]=(t.shield?H.shield:0)|(t.frozenLeft>0?H.frozen:0)|(t.slowLeft>0||t.auraSlow<1?H.slowed:0)|(t.has(`camo`)&&!t.revealed&&t.pingLeft<=0?H.camo:0)|(t.markLeft>0?H.marked:0)|(t.pingLeft>0?H.pinged:0)|(t.designateLeft>0?H.designated:0),n[r++]=t.def.radius;let i=new Float32Array(e.projectiles.length*4);r=0;for(let t of e.projectiles)i[r++]=ot.indexOf(t.kind),i[r++]=t.x,i[r++]=t.y,i[r++]=t.missile?.heading??y(t.x,t.y,t.tx,t.ty);let a=new Float32Array(e.effects.length*5);r=0;for(let t of e.effects)a[r++]=st.indexOf(t.kind),a[r++]=t.x1,a[r++]=t.y1,a[r++]=t.x2,a[r++]=t.y2;let o=e.effects.length;return e.effects=[],{type:`snapshot`,snap:{levelId:e.level.id,totalWaves:e.level.waves.length,endless:e.level.endless,water:e.water,hull:e.hull,wave:e.wave,phase:e.phase,speed:G,autoStart:e.autoStart,won:e.won,errorPause:e.errorPause,unlocks:[...e.unlocks],tierUnlocks:e.tierUnlocks,turrets:e.turrets.map(t=>dt(t,e.waveElapsed)),enemyCount:e.enemies.length,projectileCount:e.projectiles.length,effectCount:o,simMs:t,practice:e.practice,paused:K,tick:e.tick},enemies:n,projectiles:i,effects:a}}function pt(e,t){let n=performance.now();q+=K?0:Math.min(t,.1)*G;let r=Math.floor(q/F);r>12?(r=12,q=0):q-=r*F;for(let t=0;t<r;t++)e.step();let i=performance.now()-n;if(e.logs.length>0&&J({type:`logs`,lines:e.logs.splice(0)}),e.events.length>0){let t=e.events.splice(0);J({type:`events`,events:t}),t.some(e=>e.type===`gameOver`||e.type===`win`)?J({type:`save`,state:null}):t.some(e=>e.type===`waveEnd`)&&Y(e)}let a=ft(e,i);a.type===`snapshot`&&J(a,[a.enemies.buffer,a.projectiles.buffer,a.effects.buffer])}function Y(e){e.phase===`build`&&!e.practice&&J({type:`save`,state:it(e)})}function mt(e,t){let n=e.getTurret(t);return n?n.queuedCode??n.code:``}function ht(e){for(let t of e.turrets)W?.remove(t.id)}function X(e){U&&W&&(ht(U),U=e(W),q=0)}function gt(e){let t=new V(e,P,u);t.water=ct;let n=[];for(let e=30;e<t.map.width;e+=50)for(let r=30;r<t.map.height;r+=50)n.push({x:e,y:r,d:t.path.distanceTo(e,r)});n.sort((e,t)=>e.d-t.d);let r=0;for(let e of n){if(r>=40)break;t.placeTurret(d[r%d.length],e.x,e.y).ok&&r++}return t.water=ct,t.startStress(),t}function _t(e,t,n){let r=Z(new V(e,Me(t.enemies),n.unlocks),n);r.practice=!0;let i=r.path.pointAt(r.path.length*.35),a=[];for(let e=20;e<r.map.width;e+=20)for(let n=20;n<r.map.height;n+=20)r.canPlace(t.turretType,e,n)&&a.push({x:e,y:n});a.sort((e,t)=>x(e.x,e.y,i.x,i.y)-x(t.x,t.y,i.x,i.y));let o=a[0],s=o?r.placeTurret(t.turretType,o.x,o.y):null;return s?.turretId!==void 0&&r.getTurret(s.turretId)?.setTiers(t.tiers),r}function Z(e,t){return e.starterCode=t.starterCode,e.tierUnlocks=t.tierUnlocks,e}function Q(e,t,n){$(t,n),n.ok&&Y(e)}function $(e,t,n){J({type:`commandResult`,command:e,ok:t.ok,error:t.error,turretId:n})}function vt(e,t){switch(t.type){case`frame`:pt(e,t.dt);return;case`place`:{let n=e.placeTurret(t.turretType,t.x,t.y);$(`place`,n,n.turretId),n.ok&&Y(e);return}case`upgrade`:Q(e,`upgrade`,e.upgradeTurret(t.id,t.path));return;case`move`:Q(e,`move`,e.moveTurret(t.id,t.x,t.y));return;case`upgradeCpu`:Q(e,`upgradeCpu`,e.upgradeCpu(t.id));return;case`upgradeCooling`:Q(e,`upgradeCooling`,e.upgradeCooling(t.id));return;case`sell`:Q(e,`sell`,e.sellTurret(t.id));return;case`startWave`:$(`startWave`,e.startWave());return;case`resume`:$(`resume`,e.resume());return;case`stress`:X(gt),G=3;return;case`startLevel`:{let e=Le(t.levelId);if(!e){$(`startLevel`,{ok:!1,error:`Unknown level`});return}X(n=>Z(new V(n,e,t.setup.unlocks),t.setup)),G=1,K=!1,U&&Y(U);return}case`load`:X(e=>Z(at(e,t.state,t.setup.unlocks),t.setup)),K=!1,$(`load`,{ok:!0});return;case`startPractice`:X(e=>_t(e,t.config,t.setup)),G=1,K=!1;return;case`setPaused`:K=t.paused;return;case`stepTick`:K&&e.step();return;case`inspect`:{let n=e.lastRequests.get(t.id);J({type:`inspectResult`,reqId:t.reqId,tick:n?.tick??0,request:n?.request??null});return}case`setSpeed`:G=t.speed,$(`setSpeed`,{ok:!0});return;case`setAutoStart`:e.setAutoStart(t.on),$(`setAutoStart`,{ok:!0}),Y(e);return;case`validate`:{let n=e.getTurret(t.id)?.code??``,{cost:r,tokens:i,lines:a,errors:o}=e.deployCost(t.source,n);J({type:`validateResult`,reqId:t.reqId,errors:o,lines:a,tokens:i,cost:r});return}case`deploy`:{let n=e.deploy(t.id,t.source);J({type:`deployResult`,reqId:t.reqId,ok:n.ok,error:n.error}),n.ok&&Y(e);return}case`getCode`:J({type:`code`,reqId:t.reqId,source:mt(e,t.id)});return;case`init`:return}}async function yt(e,t){J({type:`progress`,text:`Loading Python…`});let n=await(await import(
/* @vite-ignore */
`${t}pyodide.mjs`)).loadPyodide({indexURL:t});J({type:`progress`,text:`Booting turrets…`});let r=new ae(n);e&&r.setWatchdog(e),W=r,U=new V(r),J({type:`ready`,watchdog:e!==null})}self.onmessage=e=>{let t=e.data;if(t.type===`init`){if(lt)return;lt=!0,yt(t.watchdog,t.pyodideUrl).catch(e=>{J({type:`fatal`,message:e instanceof Error?e.message:String(e)})})}else if(U)try{vt(U,t)}catch(e){J({type:`fatal`,message:e instanceof Error?e.message:String(e)})}};