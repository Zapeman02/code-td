import type { ScanMode } from "../shared/codes";
import { el } from "./dom";

export interface ScanSpec {
  mode: ScanMode;
  width: number;
  angle: number;
  /** Sweep ends in degrees; left is where a clockwise sweep starts. */
  left: number;
  right: number;
  clockwise: boolean;
}

const CALL = /\bscan\(\s*Scan\.(spin|sweep|hold)\b([^)]*)\)/;
const KEYWORD = /(\w+)\s*=\s*(-?\d+(?:\.\d+)?|True|False)/g;
const MAX_ARC = 350;

function parseCall(line: string): ScanSpec | null {
  const m = CALL.exec(line);
  if (!m) return null;
  const kw = new Map<string, string>();
  for (const k of m[2].matchAll(KEYWORD)) kw.set(k[1], k[2]);
  const num = (key: string, fallback: number): number => (kw.has(key) ? Number(kw.get(key)) : fallback);
  const angle = num("angle", 0);
  let left: number;
  let right: number;
  if (kw.has("left") || kw.has("right")) {
    left = num("left", 0);
    right = num("right", 90);
  } else {
    const half = Math.min(Math.max(num("arc", 90), 0), MAX_ARC) / 2;
    left = angle - half;
    right = angle + half;
  }
  return { mode: m[1] as ScanMode, width: Math.min(Math.max(num("width", 120), 20), 360), angle, left, right, clockwise: kw.get("clockwise") !== "False" };
}

/** The scan() call on the cursor's line, or else the last one in the script. Only literal arguments are read. */
export function findScan(source: string, cursorLine: number): ScanSpec | null {
  const lines = source.split("\n");
  const here = lines[cursorLine - 1];
  const onCursor = here === undefined ? null : parseCall(here);
  if (onCursor) return onCursor;
  for (let i = lines.length - 1; i >= 0; i--) {
    const spec = parseCall(lines[i]);
    if (spec) return spec;
  }
  return null;
}

const SIZE = 96;
const C = SIZE / 2;
const BASE_R = 18;
const MAX_R = 38;
/** Degrees per second for the animated cone; only a preview, not the real turn speed. */
const PREVIEW_SPEED = 70;
const rad = (deg: number): number => (deg * Math.PI) / 180;
const norm = (deg: number): number => ((deg % 360) + 360) % 360;

/** Small top-down picture of what the scan() being edited does. */
export class ScanPreview {
  readonly root = el("div", "scan-preview hidden");
  private readonly canvas = el("canvas");
  private readonly caption = el("div", "scan-preview-text");
  private spec: ScanSpec | null = null;
  private frame = 0;
  private start = 0;

  constructor() {
    this.root.dataset.testid = "scan-preview";
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = SIZE * dpr;
    this.canvas.height = SIZE * dpr;
    this.canvas.style.width = `${SIZE}px`;
    this.canvas.style.height = `${SIZE}px`;
    this.root.append(this.canvas, this.caption);
  }

  show(spec: ScanSpec | null): void {
    const same = JSON.stringify(spec) === JSON.stringify(this.spec);
    this.spec = spec;
    this.root.classList.toggle("hidden", !spec);
    if (!spec) return this.stop();
    if (!same) {
      this.start = performance.now();
      this.caption.textContent = describe(spec);
    }
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (!this.spec || !this.root.isConnected || this.root.offsetParent === null) return;
    this.draw(this.spec, (now - this.start) / 1000);
    this.frame = requestAnimationFrame(this.tick);
  };

  private draw(s: ScanSpec, t: number): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    const r = Math.min(MAX_R, BASE_R * Math.min(2.5, Math.sqrt(120 / s.width)));

    // Compass: faint rings and the four angle labels.
    ctx.strokeStyle = "rgba(255,176,0,0.12)";
    ctx.lineWidth = 1;
    for (const rr of [MAX_R / 2, MAX_R]) {
      ctx.beginPath();
      ctx.arc(C, C, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,176,0,0.4)";
    ctx.font = "8px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("0", C + MAX_R + 6, C);
    ctx.fillText("90", C, C + MAX_R + 6);
    ctx.fillText("180", C - MAX_R - 4, C - 8);
    ctx.fillText("270", C, C - MAX_R - 6);

    const arc = norm(s.right - s.left);
    let facing: number;
    if (s.mode === "hold") facing = s.angle;
    else if (s.mode === "spin") facing = (s.clockwise ? 1 : -1) * PREVIEW_SPEED * t;
    else {
      // Ping-pong across the arc, starting from the end the sweep starts at.
      const period = Math.max(arc, 1) / PREVIEW_SPEED;
      const p = (t / period) % 2;
      const along = p < 1 ? p : 2 - p;
      facing = s.clockwise ? s.left + along * arc : s.right - along * arc;
    }

    if (s.mode === "sweep" && arc > 0) {
      // Everything the cone passes over.
      ctx.fillStyle = "rgba(255,176,0,0.10)";
      ctx.beginPath();
      ctx.moveTo(C, C);
      ctx.arc(C, C, r, rad(s.left - s.width / 2), rad(s.left + arc + s.width / 2));
      ctx.closePath();
      ctx.fill();
      this.startMarker(ctx, s.clockwise ? s.left : s.right, r);
      this.arrowArc(ctx, rad(s.left), rad(s.left + arc), r + 7, true);
    } else if (s.mode === "spin") {
      this.arrowArc(ctx, rad(facing + 40), rad(facing + 140), r + 7, s.clockwise);
    } else {
      this.startMarker(ctx, s.angle, r);
    }

    ctx.fillStyle = "rgba(255,176,0,0.32)";
    ctx.strokeStyle = "rgba(255,176,0,0.9)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(C, C);
    if (s.width >= 360) ctx.arc(C, C, r, 0, Math.PI * 2);
    else ctx.arc(C, C, r, rad(facing - s.width / 2), rad(facing + s.width / 2));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffb000";
    ctx.beginPath();
    ctx.arc(C, C, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  private startMarker(ctx: CanvasRenderingContext2D, deg: number, r: number): void {
    const x = C + Math.cos(rad(deg)) * (r + 7);
    const y = C + Math.sin(rad(deg)) * (r + 7);
    ctx.fillStyle = "#7fd9ff";
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** An arc with an arrow head showing the turning direction. */
  private arrowArc(ctx: CanvasRenderingContext2D, from: number, to: number, r: number, clockwise: boolean): void {
    ctx.strokeStyle = "rgba(127,217,255,0.8)";
    ctx.fillStyle = "rgba(127,217,255,0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(C, C, r, from, to);
    ctx.stroke();
    const end = clockwise ? to : from;
    const x = C + Math.cos(end) * r;
    const y = C + Math.sin(end) * r;
    const heading = end + (clockwise ? Math.PI / 2 : -Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(heading) * 5, y + Math.sin(heading) * 5);
    ctx.lineTo(x + Math.cos(heading + 2.5) * 5, y + Math.sin(heading + 2.5) * 5);
    ctx.lineTo(x + Math.cos(heading - 2.5) * 5, y + Math.sin(heading - 2.5) * 5);
    ctx.closePath();
    ctx.fill();
  }
}

function describe(s: ScanSpec): string {
  const w = `width ${Math.round(s.width)}°`;
  if (s.mode === "hold") return `HOLD ${Math.round(norm(s.angle))}° · ${w}`;
  if (s.mode === "spin") return `SPIN ${s.clockwise ? "clockwise" : "counter-clockwise"} · ${w}`;
  const start = Math.round(norm(s.clockwise ? s.left : s.right));
  return `SWEEP ${Math.round(norm(s.left))}°→${Math.round(norm(s.right))}° · starts ${start}° · ${w}`;
}
