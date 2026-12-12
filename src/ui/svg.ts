const NS = "http://www.w3.org/2000/svg";

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  text?: string,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

function padlockShapes(parent: SVGElement): void {
  parent.append(
    svg("path", { d: "M3 5.5V3.8a3 3 0 0 1 6 0v1.7", fill: "none", stroke: "currentColor", "stroke-width": 1.5 }),
    svg("rect", { x: 1, y: 5.5, width: 10, height: 7, rx: 1, fill: "currentColor" }),
  );
}

/** Padlock drawn inside an existing SVG at (x, y); size is the height in px. */
export function padlockAt(x: number, y: number, size: number, color: string): SVGGElement {
  const g = svg("g", { transform: `translate(${x} ${y}) scale(${size / 13})`, color, "pointer-events": "none" });
  padlockShapes(g);
  return g;
}

/** Standalone padlock icon for HTML. */
export function padlockIcon(size: number): SVGSVGElement {
  const root = svg("svg", { viewBox: "0 0 12 13", width: (size * 12) / 13, height: size, class: "padlock" });
  padlockShapes(root);
  return root;
}
