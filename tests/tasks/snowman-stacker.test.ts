import { describe, expect, it } from "vitest";
import {
  SNOW_COUNT,
  dropStays,
  snowCount,
  snowFailReason,
  snowMaxOffset,
  snowRadius,
  snowSpeed,
  snowWinReason,
  stackStraight,
  swingX,
} from "../../src/tasks/snowman-stacker/rules";

describe("snowman stacker rules", () => {
  it("asks for more balls at level 1 without speeding the swing", () => {
    expect(snowCount(1)).toBe(SNOW_COUNT);
    expect(SNOW_COUNT).toBeGreaterThanOrEqual(5);
    expect(snowSpeed(1)).toBeCloseTo(1.55);
    expect(snowSpeed(3)).toBeGreaterThan(snowSpeed(1));
    expect(snowRadius(4, 5)).toBeGreaterThan(0.15);
    expect(snowRadius(0, 5)).toBeGreaterThan(snowRadius(4, 5));
  });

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

  it("reports why a stack passed or failed, including partial progress", () => {
    expect(snowWinReason(5)).toBe("You stacked all 5 balls.");
    expect(snowFailReason(0, 5, "offset")).toBe(
      "The snowman toppled: ball landed too far off center.",
    );
    expect(snowFailReason(2, 5, "offset")).toBe(
      "2 of 5 balls stacked, then the next landed too far off center.",
    );
    expect(snowFailReason(4, 5, "lean")).toBe(
      "4 of 5 balls stacked, then the snowman leaned too far.",
    );
  });
});
