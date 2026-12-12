import type { ScanMode } from "../shared/codes";
import { svg } from "./svg";

const AMBER = "#ffb547";
const CONE = "#ffb54733";

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function wedge(cx: number, cy: number, r: number, from: number, to: number): SVGPathElement {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  return svg("path", { d: `M${cx} ${cy}L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}Z`, fill: CONE, stroke: AMBER, "stroke-width": 1 });
}

function arc(cx: number, cy: number, r: number, from: number, to: number, ends: "end" | "both"): SVGPathElement {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const attrs: Record<string, string | number> = {
    d: `M${x1} ${y1}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`,
    fill: "none",
    stroke: AMBER,
    "stroke-width": 1.5,
    "marker-end": "url(#scan-head)",
  };
  if (ends === "both") attrs["marker-start"] = "url(#scan-head)";
  return svg("path", attrs);
}

function dashed(cx: number, cy: number, r: number, deg: number): SVGLineElement {
  const [x, y] = polar(cx, cy, r, deg);
  return svg("line", { x1: cx, y1: cy, x2: x, y2: y, stroke: AMBER, "stroke-width": 1, "stroke-dasharray": "3 3" });
}

export function scanModeArt(mode: ScanMode): SVGSVGElement {
  const root = svg("svg", { viewBox: "0 0 160 110", width: 160, height: 110, class: "scan-art" });
  const defs = svg("defs");
  const head = svg("marker", { id: `scan-head-${mode}`, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" });
  head.append(svg("path", { d: "M0 0L10 5L0 10z", fill: AMBER }));
  defs.append(head);
  root.append(defs, svg("rect", { x: 0, y: 0, width: 160, height: 110, fill: "#0f0a05" }));
  const mark = `url(#scan-head-${mode})`;
  const dot = (x: number, y: number): SVGCircleElement => svg("circle", { cx: x, cy: y, r: 5, fill: AMBER });

  if (mode === "spin") {
    root.append(wedge(80, 55, 48, -75, -15), dot(80, 55));
    const a = arc(80, 55, 24, 20, 330, "end");
    a.setAttribute("marker-end", mark);
    root.append(a);
  } else if (mode === "sweep") {
    root.append(wedge(80, 98, 82, -100, -80));
    for (const deg of [-135, -45]) root.append(dashed(80, 98, 82, deg));
    const a = arc(80, 98, 66, -135, -45, "both");
    a.setAttribute("marker-end", mark);
    a.setAttribute("marker-start", mark);
    root.append(a, dot(80, 98));
  } else {
    root.append(wedge(14, 55, 142, -6, 6), dot(14, 55));
  }
  return root;
}
