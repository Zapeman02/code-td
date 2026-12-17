import { describe, expect, it } from "vitest";
import { findScan } from "../../src/ui/scanPreview";

describe("scan preview parser", () => {
  it("reads a centred sweep with direction", () => {
    expect(findScan("return scan(Scan.sweep, angle=90, arc=120, width=40, clockwise=False)", 1)).toEqual({
      mode: "sweep", width: 40, angle: 90, left: 30, right: 150, clockwise: false,
    });
  });

  it("keeps old left/right sweeps working", () => {
    expect(findScan("scan(Scan.sweep, left=0, right=120)", 1)).toMatchObject({ left: 0, right: 120, clockwise: true });
  });

  it("prefers the call on the cursor line, else the last one", () => {
    const src = "a = scan(Scan.hold, angle=45)\nb = 1\nc = scan(Scan.spin)";
    expect(findScan(src, 1)?.mode).toBe("hold");
    expect(findScan(src, 2)?.mode).toBe("spin");
    expect(findScan("x = 1", 1)).toBeNull();
  });
});
