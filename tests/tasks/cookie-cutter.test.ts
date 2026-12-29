import { describe, expect, it } from "vitest";
import {
  COOKIE_SHAPE_COUNT,
  CUT_RADIUS,
  CUT_THRESHOLD,
  cookieFailReason,
  cookieShapeAt,
  cookieShapeCount,
  cookieWinReason,
  cutPasses,
  cutThreshold,
  pathCoverage,
  starPath,
  treePath,
} from "../../src/tasks/cookie-cutter/rules";

describe("cookie cutter rules", () => {
  it("asks for two shapes at level 1 and still ramps accuracy later", () => {
    expect(cookieShapeCount(1)).toBe(COOKIE_SHAPE_COUNT);
    expect(COOKIE_SHAPE_COUNT).toBe(2);
    expect(cookieShapeAt(0)).toBe("star");
    expect(cookieShapeAt(1)).toBe("tree");
    expect(CUT_THRESHOLD).toBeGreaterThan(0.5);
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

  it("reports why a cut passed or failed, including the first of two shapes", () => {
    expect(cookieWinReason(["star", "tree"])).toBe("You cut the star and the tree.");
    expect(cookieFailReason([], "star")).toBe("Your cut strayed too far from the star.");
    expect(cookieFailReason(["star"], "tree")).toBe(
      "You cut the star, then your cut strayed too far from the tree.",
    );
  });
});
