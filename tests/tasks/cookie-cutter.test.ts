import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import {
  COOKIE_SHAPE_COUNT,
  COOKIE_SHAPES,
  CUT_RADIUS,
  CUT_THRESHOLD,
  cookieFailReason,
  cookieShapeCount,
  cookieWinReason,
  cutPasses,
  cutThreshold,
  pathCoverage,
  pathFitsDough,
  pickCookieShape,
  placeCookiePath,
  starPath,
  treePath,
} from "../../src/tasks/cookie-cutter/rules";

describe("cookie cutter rules", () => {
  it("asks for two shapes at level 1 and still ramps accuracy later", () => {
    expect(cookieShapeCount(1)).toBe(COOKIE_SHAPE_COUNT);
    expect(COOKIE_SHAPE_COUNT).toBe(2);
    expect(COOKIE_SHAPES).toContain("star");
    expect(COOKIE_SHAPES).toContain("tree");
    expect(CUT_THRESHOLD).toBeGreaterThan(0.5);
    expect(cutThreshold(1)).toBe(CUT_THRESHOLD);
    expect(cutThreshold(3)).toBeGreaterThan(CUT_THRESHOLD);
  });

  it("picks shapes from the pool and keeps every placement on the dough", () => {
    const shapes = new Set<string>();
    const rotations = new Set<string>();
    const offsets = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const rng = createRng(seed);
      const shape = pickCookieShape(rng);
      shapes.add(shape);
      const placed = placeCookiePath(shape, rng);
      expect(pathFitsDough(placed.path)).toBe(true);
      rotations.add(placed.rotation.toFixed(3));
      offsets.add(`${placed.offset.x.toFixed(3)},${placed.offset.y.toFixed(3)}`);
    }
    expect(shapes.has("star")).toBe(true);
    expect(shapes.has("tree")).toBe(true);
    expect(rotations.size).toBeGreaterThan(5);
    expect(offsets.size).toBeGreaterThan(5);
  });

  it("replays the same placement for the same seed", () => {
    const once = (seed: number) => {
      const rng = createRng(seed);
      const shape = pickCookieShape(rng);
      const placed = placeCookiePath(shape, rng);
      return { shape, rotation: placed.rotation, offset: placed.offset };
    };
    expect(once(21)).toEqual(once(21));
    expect(once(21)).not.toEqual(once(22));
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
    expect(cookieWinReason(["star", "star"])).toBe("You cut the star and the star.");
    expect(cookieFailReason([], "star")).toBe("Your cut strayed too far from the star.");
    expect(cookieFailReason(["star"], "tree")).toBe(
      "You cut the star, then your cut strayed too far from the tree.",
    );
  });
});
