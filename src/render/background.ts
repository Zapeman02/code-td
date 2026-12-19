import { inPool, type MapDef, type MapTheme } from "../data/maps";
import { Path } from "../sim/path";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = lattice(ix, iy, seed);
  const b = lattice(ix + 1, iy, seed);
  const c = lattice(ix, iy + 1, seed);
  const d = lattice(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  for (let o = 0; o < 3; o++) {
    sum += valueNoise(fx, fy, seed + o) * amp;
    amp /= 2;
    fx *= 2;
    fy *= 2;
  }
  return sum / 0.875;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function drawDunes(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const qw = Math.ceil(w / 4);
  const qh = Math.ceil(h / 4);
  const small = document.createElement("canvas");
  small.width = qw;
  small.height = qh;
  const sctx = small.getContext("2d");
  if (!sctx) return;
  const img = sctx.createImageData(qw, qh);
  const d = img.data;
  for (let y = 0; y < qh; y++) {
    for (let x = 0; x < qw; x++) {
      const n = fbm(x * 4 * 0.004 * 1.6, y * 4 * 0.012 * 1.6, 11);
      const dark = clamp01((n - 0.5) * 2.2) * 0.55;
      const light = clamp01((0.5 - n) * 2.2) * 0.4;
      const i = (y * qw + x) * 4;
      if (dark >= light) {
        d[i] = 0x8a;
        d[i + 1] = 0x66;
        d[i + 2] = 0x38;
        d[i + 3] = dark * 255;
      } else {
        d[i] = 0xe2;
        d[i + 1] = 0xc9;
        d[i + 2] = 0x95;
        d[i + 3] = light * 255;
      }
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, w, h);
}

function ridge(ctx: CanvasRenderingContext2D, d: string, color: string, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D(d));
  ctx.restore();
}

type Pt = { x: number; y: number };

const TRACK_OFFSET = 9;

function tracePath(ctx: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}

/** The line `side` px to the left of the path, using each point's averaged direction. */
function offsetPath(pts: readonly Pt[], side: number): Pt[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x - ((b.y - a.y) / len) * side, y: p.y + ((b.x - a.x) / len) * side };
  });
}

function drawRoad(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const path = new Path(map.path).points;
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = "#523a20";
  ctx.lineWidth = map.pathWidth + 12;
  tracePath(ctx, path);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#8a6436";
  ctx.lineWidth = map.pathWidth;
  tracePath(ctx, path);
  ctx.stroke();

  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = "#47311b";
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 4]);
  for (const side of [-TRACK_OFFSET, TRACK_OFFSET]) {
    tracePath(ctx, offsetPath(path, side));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

const ENTRY_INSET = 45;

/** Arrow on the road where enemies enter the map, pointing the way they travel. */
function drawEntryArrow(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const path = new Path(map.path);
  let d = 0;
  for (; d < path.length; d += 2) {
    const p = path.pointAt(d);
    if (p.x >= 0 && p.y >= 0 && p.x <= map.width && p.y <= map.height) break;
  }
  const { x, y, angle } = path.pointAt(Math.min(d + ENTRY_INSET, path.length));
  const s = map.pathWidth * 0.35;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.4, -s);
  ctx.lineTo(-s * 0.4, -s * 0.45);
  ctx.lineTo(-s * 1.3, -s * 0.45);
  ctx.lineTo(-s * 1.3, s * 0.45);
  ctx.lineTo(-s * 0.4, s * 0.45);
  ctx.lineTo(-s * 0.4, s);
  ctx.closePath();
  ctx.fillStyle = "rgba(240, 214, 160, 0.75)";
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(71, 49, 27, 0.8)";
  ctx.stroke();
  ctx.restore();
}

function drawRock(ctx: CanvasRenderingContext2D, rnd: () => number, cx: number, cy: number, size: number): void {
  const n = 7;
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
    const r = size * (0.65 + rnd() * 0.4);
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8);
  }
  ctx.fillStyle = "#6e5236";
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#8a6a46";
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  ctx.lineTo(pts[2], pts[3]);
  ctx.lineTo(pts[4], pts[5]);
  ctx.lineTo(cx, cy - size * 0.1);
  ctx.closePath();
  ctx.fill();
}

function drawWreck(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#4a2e1c";
  ctx.fillRect(-34, -15, 68, 30);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-34, -15, 68, 30);
  ctx.clip();
  ctx.strokeStyle = "#2a1a0c";
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = -60; k < 60; k += 6) {
    ctx.moveTo(k, -15);
    ctx.lineTo(k + 30, 15);
  }
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#2c1b10";
  ctx.fillRect(-14, -12, 24, 24);
  ctx.fillStyle = "#1a120c";
  ctx.fillRect(-40, -19, 12, 7);
  ctx.fillRect(26, 12, 12, 7);
  ctx.restore();
}

function drawBones(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = "#e8dcc0";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, -6);
  ctx.moveTo(6, 10);
  ctx.lineTo(32, -4);
  ctx.moveTo(14, -12);
  ctx.lineTo(18, 10);
  ctx.stroke();
  ctx.restore();
}

function drawGrain(ctx: CanvasRenderingContext2D, pw: number, ph: number, rnd: () => number): void {
  const img = ctx.createImageData(pw, ph);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 0x4d;
    d[i + 1] = 0x38;
    d[i + 2] = 0x1f;
    d[i + 3] = (0.08 + rnd() * 0.04) * 255;
  }
  const tmp = document.createElement("canvas");
  tmp.width = pw;
  tmp.height = ph;
  const tctx = tmp.getContext("2d");
  if (!tctx) return;
  tctx.putImageData(img, 0, 0);
  ctx.drawImage(tmp, 0, 0);
}

/** Liquid in the pools, by theme; sand maps have water. */
const POOL_COLOR: Record<MapTheme | "sand", { fill: string; rim: string; shine: string }> = {
  sand: { fill: "#3f7f95", rim: "#a98a5a", shine: "rgba(210,240,250,0.35)" },
  marsh: { fill: "#4f8a86", rim: "#d8dccb", shine: "rgba(230,250,245,0.35)" },
  ash: { fill: "#c8461c", rim: "#2a2522", shine: "rgba(255,200,90,0.5)" },
  rust: { fill: "#2a1d18", rim: "#6e2c16", shine: "rgba(160,120,90,0.3)" },
  glass: { fill: "#8fd4f0", rim: "#f2f8ff", shine: "rgba(255,255,255,0.6)" },
  toxic: { fill: "#7cc22a", rim: "#3f4a18", shine: "rgba(220,255,140,0.45)" },
};

function drawPools(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const c = POOL_COLOR[map.theme ?? "sand"];
  for (const p of map.pools ?? []) {
    ctx.fillStyle = c.rim;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx + 6, p.ry + 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.fill;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.shine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x - p.rx * 0.2, p.y - p.ry * 0.25, p.rx * 0.5, p.ry * 0.35, 0, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
  }
}

interface ThemeLook {
  /** Colour blended over the sand ("color" blend keeps its light and shade). */
  tint: string;
  /** Patches scattered on the ground. */
  patch: string;
  patches: number;
  /** Small specks such as embers or crystals; empty for none. */
  speck: string;
}

const THEMES: Record<MapTheme, ThemeLook> = {
  marsh: { tint: "rgba(120,150,140,0.75)", patch: "236,240,228", patches: 14, speck: "" },
  ash: { tint: "rgba(90,88,86,0.85)", patch: "30,28,27", patches: 16, speck: "255,120,40" },
  rust: { tint: "rgba(170,70,40,0.7)", patch: "90,30,16", patches: 12, speck: "" },
  glass: { tint: "rgba(120,170,235,0.8)", patch: "245,250,255", patches: 22, speck: "255,255,255" },
  toxic: { tint: "rgba(140,160,60,0.75)", patch: "120,200,40", patches: 10, speck: "190,255,90" },
};

/** Later chapters: the sand recoloured, with patches and specks in the chapter's look. */
function drawTheme(ctx: CanvasRenderingContext2D, w: number, h: number, theme: MapTheme, rnd: () => number): void {
  const look = THEMES[theme];
  ctx.save();
  ctx.globalCompositeOperation = "color";
  ctx.fillStyle = look.tint;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < look.patches; i++) {
    ctx.fillStyle = `rgba(${look.patch},${0.18 + rnd() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(rnd() * w, rnd() * h, 30 + rnd() * 70, 12 + rnd() * 26, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  if (look.speck) {
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(${look.speck},${0.3 + rnd() * 0.5})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.5 + rnd() * 2, 1.5 + rnd() * 2);
    }
  }
  ctx.restore();
}

export function renderBackground(map: MapDef, dpr = window.devicePixelRatio || 1): HTMLCanvasElement {
  const w = map.width;
  const h = map.height;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = "#c49c62";
  ctx.fillRect(0, 0, w, h);
  drawDunes(ctx, w, h);

  ridge(ctx, "M0,40 C150,20 260,70 420,45 S700,10 1000,50", "#e2c995", 0.45);
  ridge(ctx, "M380,300 C470,280 520,330 560,310", "#e2c995", 0.45);
  ridge(ctx, "M640,520 C700,500 760,540 800,515", "#e2c995", 0.45);
  ridge(ctx, "M40,560 C140,530 200,600 330,570", "#e2c995", 0.45);
  ridge(ctx, "M0,44 C150,24 260,74 420,49 S700,14 1000,54", "#8a6638", 0.35);
  ridge(ctx, "M40,564 C140,534 200,604 330,574", "#8a6638", 0.35);
  if (map.theme) drawTheme(ctx, w, h, map.theme, mulberry32(map.seed + 1));

  drawPools(ctx, map);
  drawRoad(ctx, map);
  drawEntryArrow(ctx, map);

  const rnd = mulberry32(map.seed);
  const path = new Path(map.path);
  const minDist = map.pathWidth / 2 + 40;
  const placed: { x: number; y: number }[] = [];
  const spot = (margin: number): { x: number; y: number } => {
    for (let tries = 0; tries < 200; tries++) {
      const x = margin + rnd() * (w - margin * 2);
      const y = margin + rnd() * (h - margin * 2);
      if (path.distanceTo(x, y) < minDist + margin) continue;
      if (inPool(map, x, y, margin)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < 90)) continue;
      placed.push({ x, y });
      return { x, y };
    }
    return { x: margin, y: margin };
  };
  for (let i = 0; i < 6; i++) {
    const p = spot(40);
    drawRock(ctx, rnd, p.x, p.y, 18 + rnd() * 22);
  }
  const wreck = spot(50);
  drawWreck(ctx, wreck.x, wreck.y, -0.3);
  for (let i = 0; i < 2; i++) {
    const p = spot(40);
    drawBones(ctx, p.x, p.y);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawGrain(ctx, canvas.width, canvas.height, rnd);

  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, h / w);
  ctx.translate(-w / 2, -h / 2);
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.75);
  g.addColorStop(0.6, "rgba(26,13,4,0)");
  g.addColorStop(1, "rgba(26,13,4,0.65)");
  ctx.fillStyle = g;
  ctx.fillRect(0, (h - w) / 2, w, w);
  return canvas;
}
