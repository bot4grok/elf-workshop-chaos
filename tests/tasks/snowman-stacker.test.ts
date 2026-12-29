import { describe, expect, it } from "vitest";
import {
  dropStays,
  snowMaxOffset,
  stackStraight,
  swingX,
} from "../../src/tasks/snowman-stacker/rules";

describe("snowman stacker rules", () => {
  it("swings on a sine curve", () => {
    expect(swingX(0, 1, 1)).toBeCloseTo(0);
    expect(swingX(Math.PI / 2, 1.2, 1)).toBeCloseTo(1.2);
    expect(swingX(Math.PI, 1.2, 1)).toBeCloseTo(0);
  });

  it("a drop stays when the landing offset is inside the limit", () => {
    expect(dropStays(0.1, 0.4)).toBe(true);
    expect(dropStays(-0.5, 0.4)).toBe(false);
  });

  it("the snowman is straight when the top sits over the base", () => {
    expect(stackStraight([0, 0.1, 0.15], 0.4)).toBe(true);
    expect(stackStraight([0, 0.2, 0.8], 0.4)).toBe(false);
  });

  it("gets stricter as speed level rises", () => {
    expect(snowMaxOffset(3)).toBeLessThan(snowMaxOffset(1));
  });
});
