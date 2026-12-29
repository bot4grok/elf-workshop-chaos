import { describe, expect, it } from "vitest";
import {
  CUT_RADIUS,
  CUT_THRESHOLD,
  cutPasses,
  cutThreshold,
  pathCoverage,
  starPath,
  treePath,
} from "../../src/tasks/cookie-cutter/rules";

describe("cookie cutter rules", () => {
  it("keeps the accuracy bar in one config value", () => {
    expect(CUT_THRESHOLD).toBeGreaterThan(0.5);
    expect(CUT_THRESHOLD).toBeLessThan(1);
    expect(cutThreshold(1)).toBe(CUT_THRESHOLD);
    expect(cutThreshold(3)).toBeGreaterThan(CUT_THRESHOLD);
  });

  it("passes when the trace covers enough of a star outline", () => {
    const path = starPath(0, 0);
    expect(cutPasses(pathCoverage(path, path, CUT_RADIUS))).toBe(true);
  });

  it("fails when the trace misses the outline", () => {
    const path = treePath(0, 0);
    const misses = path.map((p) => ({ x: p.x + 2, y: p.y + 2 }));
    expect(cutPasses(pathCoverage(path, misses, CUT_RADIUS))).toBe(false);
    expect(cutPasses(pathCoverage(path, [], CUT_RADIUS))).toBe(false);
  });
});
