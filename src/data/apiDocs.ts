import type { UnlockKey } from "../shared/codes";

export type ApiGroup = "entry" | "actions" | "helpers" | "turret" | "enemy" | "builtins";

export interface ParamDoc {
  name: string;
  type: string;
  default?: string;
  description: string;
}

export interface ApiEntry {
  id: string;
  group: ApiGroup;
  /** Short form shown in the terminal side list. */
  label: string;
  signature: string;
  summary: string;
  description: string;
  params?: readonly ParamDoc[];
  returns?: string;
  examples: readonly string[];
  notes?: readonly string[];
  unlock?: UnlockKey;
}

export const API_GROUP_TITLES: Record<ApiGroup, string> = {
  entry: "Your function",
  actions: "Actions (return one)",
  helpers: "Helpers",
  turret: "turret",
  enemy: "enemy (items in enemies)",
  builtins: "Python built-ins",
};

export const API_ENTRIES: readonly ApiEntry[] = [
  {
    id: "action",
    group: "entry",
    label: "action(turret, enemies)",
    signature: "def action(turret, enemies):",
    summary: "Called whenever the turret needs to decide what to do.",
    description:
      "Every turret runs this function. It is called when the turret is ready to fire, when a new enemy enters its vision while scanning, and when a wait() ends. It must return exactly one action: fire(...), wait(...) or scan(...).",
    params: [
      { name: "turret", type: "Turret", description: "The turret running the code (a read-only copy)." },
      { name: "enemies", type: "list[Enemy]", description: "Enemies inside the vision cone right now, sorted so enemies[0] is closest to the exit. Empty list when nothing is visible." },
    ],
    returns: "fire(...) | wait(...) | scan(...)",
    examples: [
      `def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan(Scan.spin, width=120)`,
    ],
    notes: [
      "Runtime error during a wave → the game pauses and opens the code so you can fix it, deploy, then resume.",
      "Using more CPU ops than the turret's budget → stalls 0.5 s.",
      "You may define helper functions and constants above action.",
    ],
  },
  {
    id: "hooks",
    group: "entry",
    label: "on_<ability>(turret, enemies)",
    signature: "def on_shotgun(turret, enemies):\ndef on_mortar(turret, enemies):",
    summary: "Ability hooks: called when an upgrade ability is loaded.",
    description:
      "Some upgrade tiers (Gunner Shotgun, Cannon Mortar) add an ability with its own reload. When it is loaded and there is something to hit, the hook is called instead of action(). Unlocking the tier in the workshop adds the hook to your script with the default behaviour written out; it is greyed out until you buy the tier on the turret. A missing or empty hook (only pass or comments) also uses the default behaviour.",
    params: [
      { name: "turret", type: "Turret", description: "Same as in action()." },
      { name: "enemies", type: "list[Enemy]", description: "Shotgun: enemies in the vision cone. Mortar: every enemy on the map. enemies[0] is furthest along the road." },
    ],
    returns: "fire(...) | fire_at(...) | None",
    examples: [
      `def on_shotgun(turret, enemies):
    return fire(enemies[0])`,
      `def on_mortar(turret, enemies):
    e = enemies[0]
    return fire_at(e.x, e.y)`,
    ],
    notes: ["Return None to hold the ability; the hook is asked again 0.5 s later.", "Shotgun: pellets go to the target and the enemies within 70 px of it."],
  },
  {
    id: "guide",
    group: "entry",
    label: "guide(missile, enemies)",
    signature: "def guide(missile, enemies):",
    summary: "Missile pod: steer each missile in flight.",
    description:
      "Called about 5 times a second for every missile in the air. Return fire(e) to home in on an enemy or fire_at(x, y) to fly to a point and go off there. Return None to keep the current course. Without guide() a missile chases its launch target, and when that dies it switches to the enemy furthest along the road. A missile explodes when it passes close to any enemy, and falls harmlessly when its fuel runs out.",
    params: [
      { name: "missile", type: "Missile", description: "missile.x, missile.y, missile.angle (heading in degrees), missile.fuel (seconds left), missile.id." },
      { name: "enemies", type: "list[Enemy]", description: "Every enemy on the map; enemies[0] is furthest along the road. distance is measured from the missile." },
    ],
    returns: "fire(...) | fire_at(...) | None",
    examples: [
      `def guide(missile, enemies):
    return fire(enemies[0])`,
      `def guide(missile, enemies):
    # go for the closest enemy to the missile
    e = min(enemies, key=lambda e: e.distance)
    return fire(e)`,
    ],
    notes: ["distance needs the Tracking unlock, like in action().", "The pod launches with fire(e) in action() as usual."],
    unlock: "missile",
  },
  {
    id: "fire",
    group: "actions",
    label: "fire(target, ammo, rate)",
    signature: 'fire(target, ammo=Ammo.normal, rate=1.0)',
    summary: "Turn toward the target and shoot once.",
    description:
      "The turret rotates toward the target at its turn speed and fires when it is aimed within 5°. After the shot and its cooldown, action() is called again. If an enemy target leaves the vision cone or dies first, action() is called again.",
    params: [
      { name: "target", type: "Enemy | (x, y)", description: "An enemy from enemies, or a map point as a tuple. Points are useful for the Cannon and with predict(). A point beyond the turret's range is pulled in to the range edge (the Mortar hook is the exception)." },
      { name: "ammo", type: "Ammo", default: "Ammo.normal", description: "Ammo type. Each turret only accepts its own types (see Ammo table). Costs water per shot; if you can't afford it, Ammo.normal is fired." },
      { name: "rate", type: "float", default: "1.0", description: "Fire-rate multiplier, 0.25 – 3.0. Cooldown = base / rate. Heat per shot = base heat × rate². Requires Thermal Sensor." },
    ],
    returns: "Action",
    examples: [
      "return fire(enemies[0])",
      'return fire(enemies[0], ammo=Ammo.pierce)',
      "return fire(enemies[0], rate=1.5)   # Thermal Sensor",
      "return fire((420, 300))            # shoot at a point",
    ],
    notes: [
      "Heat cools 10 per second (more with COOLING upgrades), twice as fast during wait(). At 100 heat the turret overheats: it stops for 3 s and only cools at the normal rate.",
      "Targeting an enemy that is not in enemies is rejected (turret stalls 1 s).",
    ],
  },
  {
    id: "fire_at",
    group: "actions",
    label: "fire_at(x, y, ammo, rate)",
    signature: "fire_at(x, y, ammo=Ammo.normal, rate=1.0)",
    summary: "Shoot at a map point. Same as fire((x, y)).",
    description: "Handy in on_mortar, where the shell can land anywhere on the map.",
    params: [
      { name: "x", type: "float", description: "Map x in px." },
      { name: "y", type: "float", description: "Map y in px." },
    ],
    returns: "Action",
    examples: ["return fire_at(500, 360)", "return fire_at(*predict(enemies[0], 1.0))"],
  },
  {
    id: "wait",
    group: "actions",
    label: "wait(seconds)",
    signature: "wait(seconds)",
    summary: "Do nothing for a while and cool down.",
    description: "The turret holds still and does not react to enemies. Heat cools twice as fast while waiting, so a short wait beats overheating. action() is called again when the time is up.",
    params: [{ name: "seconds", type: "float", description: "0.05 – 10 seconds (clamped)." }],
    returns: "Action",
    examples: ["return wait(0.5)", `if turret.heat > 80:\n    return wait(1)`],
  },
  {
    id: "scan",
    group: "actions",
    label: "scan(mode, ...)",
    signature: "scan(mode, width=120, angle=turret.home, arc=90, clockwise=True)",
    summary: "Look for enemies. Sets how the turret moves and how wide it sees.",
    description:
      "The turret keeps scanning until a new enemy enters its vision cone, then action() is called. width sets the vision cone: wide cones see short, narrow cones see far (range = base range × √(120 / width), max 2.5×). The width stays until the next scan().",
    params: [
      { name: "mode", type: "Scan", description: "Scan.spin, Scan.sweep or Scan.hold — see Scan modes." },
      { name: "width", type: "float", default: "120", description: "Vision cone in degrees, 20 – 360." },
      { name: "angle", type: "float", default: "turret.home", description: "hold: direction to face. sweep: middle of the swing. 0 = right, 90 = down, 180 = left, 270 = up. Leave it out to use the direction set with AIM." },
      { name: "arc", type: "float", default: "90", description: "sweep only: how many degrees the swing covers, split evenly around angle." },
      { name: "clockwise", type: "bool", default: "True", description: "spin: turning direction. sweep: which end the swing starts from (clockwise starts at the counter-clockwise end)." },
    ],
    returns: "Action",
    examples: [
      'return scan(Scan.spin, width=120)',
      'return scan(Scan.sweep, angle=90, arc=120, width=40)',
      'return scan(Scan.spin, clockwise=False)',
      'return scan(Scan.hold, angle=90, width=30)',
    ],
    notes: ["Spin and sweep rotate at half the turret's turn speed. Hold turns to the angle at full speed and stays.", "Older scripts may still pass left= and right= to sweep between two angles."],
  },
  {
    id: "print",
    group: "helpers",
    label: "print(...)",
    signature: "print(*values)",
    summary: "Write a line to the turret's log.",
    description: "Use it to see what your code is doing. Max 20 lines per call, 200 characters per line.",
    examples: ['print("targets:", len(enemies))', 'print(f"heat {turret.heat}")'],
  },
  {
    id: "enums",
    group: "helpers",
    label: "Ammo, Scan, Trait, Tier",
    signature: "Ammo.<type>  Scan.<mode>  Trait.<trait>  Tier.<a1 – b3>",
    summary: "Named choices, so typos are caught before deploy.",
    description: "Type Ammo. (or Scan., Trait., Tier.) in the editor to pick from the list. A misspelled name is a deploy error, not a crash mid-wave.",
    examples: ["return fire(enemies[0], ammo=Ammo.pierce)", "return scan(Scan.hold, angle=90, width=30)", "if Trait.camo in e.traits:\n    print(\"camo!\")"],
  },
  {
    id: "predict",
    group: "helpers",
    label: "predict(e, seconds)",
    signature: "predict(e, seconds)",
    summary: "Where an enemy will be after some seconds.",
    description: "Follows the road from the enemy's position at its current speed. Returns an (x, y) tuple you can pass to fire(). Great for the Cannon, whose shells fly to a point and can miss fast enemies.",
    params: [
      { name: "e", type: "Enemy", description: "An enemy from enemies." },
      { name: "seconds", type: "float", description: "How far ahead to look." },
    ],
    returns: "(x, y)",
    examples: ["return fire(predict(enemies[0], 0.4))"],
    unlock: "predictor",
  },
  { id: "turret.id", group: "turret", label: ".id", signature: "turret.id", summary: "Unique turret number.", description: "Same number as in the turret's name (GUNNER-03 → 3).", examples: ["print(turret.id)"] },
  { id: "turret.x", group: "turret", label: ".x .y", signature: "turret.x, turret.y", summary: "Position on the map in px.", description: "The map is 1000 × 720 px. (0, 0) is the top-left corner.", examples: ["dx = enemies[0].x - turret.x"] },
  { id: "turret.angle", group: "turret", label: ".angle", signature: "turret.angle", summary: "Direction the turret faces, in degrees.", description: "0 = right, 90 = down, 180 = left, 270 = up. Always 0 – 360.", examples: ["print(turret.angle)"] },
  {
    id: "turret.home",
    group: "turret",
    label: ".home",
    signature: "turret.home",
    summary: "The turret's home direction, in degrees.",
    description: "Points at the road when the turret is placed or moved. Change it with AIM in the turret panel (free). scan() without angle= uses it, so one script fits turrets placed anywhere.",
    examples: ["return scan(Scan.hold, width=60)", "return scan(Scan.sweep, angle=turret.home + 30, arc=60)"],
  },
  {
    id: "turret.nearest_road",
    group: "turret",
    label: ".nearest_road",
    signature: "turret.nearest_road",
    summary: "The road point closest to the turret, as (x, y).",
    description: "Follows the turret when it is moved. AIM does not change it. Pass it to fire() to keep shooting the road, for example to lay barricades.",
    examples: ["return fire(turret.nearest_road)", "x, y = turret.nearest_road"],
  },
  { id: "turret.type", group: "turret", label: ".type", signature: "turret.type", summary: 'Turret type: "gunner", "cannon", "sniper", "cryo", "missile", "purifier", "barricade", "radar" or "spotter".', description: "Lets one script handle several turret types.", examples: ['if turret.type == "cannon":\n    return fire(enemies[0], ammo=Ammo.explosive)'] },
  { id: "turret.level", group: "turret", label: ".level", signature: "turret.level", summary: "Upgrade tiers bought, both paths together (0 – 5).", description: "Increases when you buy upgrades.", examples: ["if turret.level >= 2: ..."] },
  {
    id: "turret.has",
    group: "turret",
    label: ".has",
    signature: "turret.has(Tier.a2)",
    summary: "True if this turret has bought that upgrade tier.",
    description: "Tier.a1 – Tier.a3 are the left path's tiers, Tier.b1 – Tier.b3 the right path's (the upgrade panel shows which is which). Lets one script work on turrets with different upgrades.",
    examples: ["if turret.has(Tier.a2):\n    print(\"shotgun ready\")", "if turret.has(Tier.b2):\n    return scan(Scan.hold, angle=90, width=60)"],
  },
  { id: "turret.heat", group: "turret", label: ".heat", signature: "turret.heat", summary: "Current heat 0 – 100.", description: "Each shot adds heat (more with a higher rate). Cools 10 per second (more with COOLING upgrades), ×2 during wait(). At 100 the turret overheats and stops for 3 s.", examples: ["if turret.heat > 80:\n    return fire(enemies[0], rate=0.5)"], unlock: "thermal" },
  { id: "turret.cooling", group: "turret", label: ".cooling", signature: "turret.cooling", summary: "Heat removed per second: 10 / 15 / 22 / 30.", description: "Goes up with COOLING upgrades. Doubles during wait(). Higher cooling lets you fire at a higher rate without overheating.", examples: ["if turret.cooling >= 22 and turret.heat < 60:\n    return fire(enemies[0], rate=3)"], unlock: "thermal" },
  {
    id: "turret.memory",
    group: "turret",
    label: ".memory",
    signature: "turret.memory",
    summary: "A dict that survives between calls.",
    description: "Store state like counters or the last target. Max 100 keys; values must be int, float, str, bool or None. Cleared when you deploy new code.",
    examples: ['shots = turret.memory.get("shots", 0)\nturret.memory["shots"] = shots + 1'],
    unlock: "memory",
  },
  { id: "enemy.id", group: "enemy", label: ".id", signature: "e.id", summary: "Unique enemy number.", description: "Stays the same while the enemy lives. Useful together with turret.memory to stick to one target.", examples: ['turret.memory["target"] = e.id'] },
  { id: "enemy.x", group: "enemy", label: ".x .y", signature: "e.x, e.y", summary: "Position on the map in px.", description: "Same coordinates as turret.x / turret.y.", examples: ["return fire((e.x, e.y))"] },
  { id: "enemy.hp", group: "enemy", label: ".hp .max_hp", signature: "e.hp, e.max_hp", summary: "Current and max hit points.", description: "Shields are not counted in hp; the first hit on a shielded enemy only breaks the shield.", examples: ["weakest = min(enemies, key=lambda e: e.hp)"], unlock: "health" },
  {
    id: "enemy.traits",
    group: "enemy",
    label: ".traits",
    signature: "e.traits",
    summary: "Set of trait names.",
    description: "Trait.armored, Trait.shielded, Trait.fast, Trait.splitter, Trait.camo, Trait.regen, Trait.boss. See the Traits table for what counters each one.",
    examples: ['if Trait.armored in e.traits:\n    return fire(e, ammo=Ammo.pierce)'],
    unlock: "traits",
  },
  { id: "enemy.progress", group: "enemy", label: ".progress", signature: "e.progress", summary: "How far along the road, 0.0 – 1.0.", description: "1.0 means it reaches your base.", examples: ["first = max(enemies, key=lambda e: e.progress)"], unlock: "tracking" },
  { id: "enemy.speed", group: "enemy", label: ".speed", signature: "e.speed", summary: "Current speed in px/s.", description: "Includes slows and freezes (0 when frozen).", examples: ["fastest = max(enemies, key=lambda e: e.speed)"], unlock: "tracking" },
  { id: "enemy.max_speed", group: "enemy", label: ".max_speed", signature: "e.max_speed", summary: "Normal speed in px/s.", description: "The enemy's speed without slows or freezes. Compare with e.speed to see if it is slowed.", examples: ["if e.speed < e.max_speed:\n    # already slowed\n    pass"], unlock: "tracking" },
  { id: "enemy.distance", group: "enemy", label: ".distance", signature: "e.distance", summary: "Distance from this turret in px.", description: "Handy for picking the closest enemy.", examples: ["closest = min(enemies, key=lambda e: e.distance)"], unlock: "tracking" },
  {
    id: "builtins",
    group: "builtins",
    label: "len, min, max, sorted …",
    signature: "len range min max abs sum sorted reversed enumerate zip any all round int float str bool list dict set tuple isinstance map filter sqrt atan2 hypot sin cos degrees radians floor ceil pi",
    summary: "The Python functions you can use.",
    description: "Everything else (import, open, eval, classes, try, names starting with _) is blocked for safety.",
    examples: ["for e in enemies:\n    print(e.id)", "best = sorted(enemies, key=lambda e: e.hp)[0]"],
  },
];

export interface ScanModeDoc {
  mode: "spin" | "sweep" | "hold";
  summary: string;
  example: string;
}

export const SCAN_MODE_DOCS: readonly ScanModeDoc[] = [
  { mode: "spin", summary: "Rotates forever (clockwise=False turns the other way). Sees everything around it eventually, but only briefly.", example: 'scan(Scan.spin, width=120)' },
  { mode: "sweep", summary: "Swings back and forth over arc degrees centred on angle. Good for covering one stretch of road.", example: 'scan(Scan.sweep, angle=90, arc=120, width=40)' },
  { mode: "hold", summary: "Faces one direction and stays. With a narrow width it sees very far.", example: 'scan(Scan.hold, angle=90, width=30)' },
];

export const TRAIT_DOCS: readonly { trait: string; effect: string; counter: string }[] = [
  { trait: "armored", effect: "Takes only 25 % damage from non-pierce ammo.", counter: 'ammo=Ammo.pierce (Gunner, Sniper)' },
  { trait: "shielded", effect: "First hit only breaks the shield.", counter: "Fast cheap shots, then the real damage" },
  { trait: "fast", effect: "Moves quickly; Cannon shells miss it.", counter: "Cryo slow, high rate, predict()" },
  { trait: "splitter", effect: "Splits into 3 bikes when destroyed.", counter: 'ammo=Ammo.explosive (Cannon, ×1.5 damage)' },
  { trait: "camo", effect: "Not in enemies unless something sees through it.", counter: "Gunner Long barrels, Sniper Thermal Scope, Radar turret (reveal, ping)" },
  { trait: "regen", effect: "Heals 2 hp/s after 1.5 s without damage.", counter: "Focus one target (turret.memory)" },
  { trait: "boss", effect: "Huge hp, armored and regen.", counter: "Pierce + focus fire from several turrets" },
];

export interface BlueprintDoc {
  name: string;
  needs: readonly UnlockKey[];
  code: string;
}

export const BLUEPRINTS: readonly BlueprintDoc[] = [
  {
    name: "Guard one stretch of road",
    needs: [],
    code: `def action(turret, enemies):
    if enemies:
        return fire(enemies[0])
    return scan(Scan.hold, angle=90, width=40)`,
  },
  {
    name: "Pierce only when it matters",
    needs: ["traits"],
    code: `def action(turret, enemies):
    if not enemies:
        return scan(Scan.spin, width=120)
    e = enemies[0]
    if Trait.armored in e.traits:
        return fire(e, ammo=Ammo.pierce)
    return fire(e)`,
  },
  {
    name: "Ride the heat",
    needs: ["thermal"],
    code: `def action(turret, enemies):
    if not enemies:
        return scan(Scan.spin, width=120)
    if turret.heat > 75:
        return fire(enemies[0], rate=0.6)
    return fire(enemies[0], rate=1.8)`,
  },
  {
    name: "Finish the weakest",
    needs: ["health"],
    code: `def action(turret, enemies):
    if not enemies:
        return scan(Scan.spin, width=120)
    weakest = min(enemies, key=lambda e: e.hp)
    return fire(weakest)`,
  },
  {
    name: "Stick to one target",
    needs: ["memory"],
    code: `def action(turret, enemies):
    if not enemies:
        return scan(Scan.spin, width=120)
    wanted = turret.memory.get("target")
    for e in enemies:
        if e.id == wanted:
            return fire(e)
    turret.memory["target"] = enemies[0].id
    return fire(enemies[0])`,
  },
  {
    name: "Lead the shot (Cannon)",
    needs: ["predictor"],
    code: `def action(turret, enemies):
    if not enemies:
        return scan(Scan.hold, angle=0, width=60)
    return fire(predict(enemies[0], 0.4))`,
  },
];

export const LIMIT_DOCS: readonly string[] = [
  "CPU: each function call and loop step costs 1 op. Budget per call: 150 / 400 / 1000 / 2500 (CPU upgrades).",
  "Deploy cost: 1 water per token you add or change since the last deploy. Comments, blank lines and deletions are free.",
  "Code can only be deployed between waves, or while the game is paused on a code error.",
  "Max 5000 characters, 20 print lines per call, 100 keys in turret.memory.",
  "Blocked: import, open, eval, exec, classes, try/except, with, global, names starting with _.",
];
