import { describe, expect, it } from "vitest";
import { addClear, pointsForClear } from "../src/core/scoring";

describe("scoring", () => {
  it("awards the current speed level for a cleared task", () => {
    expect(pointsForClear(1)).toBe(1);
    expect(pointsForClear(3)).toBe(3);
  });

  it("adds those points onto the running score", () => {
    expect(addClear(2, 1)).toBe(3);
    expect(addClear(3, 2)).toBe(5);
  });
});
