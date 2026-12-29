import { describe, expect, it } from "vitest";
import { TAP_MAX_PX, isTapMove } from "../src/input/pointer";

describe("shared pointer gestures", () => {
  it("treats a short release as a tap", () => {
    expect(isTapMove(0, 0)).toBe(true);
    expect(isTapMove(TAP_MAX_PX, 0)).toBe(true);
    expect(isTapMove(0, TAP_MAX_PX)).toBe(true);
  });

  it("does not treat a longer move as a tap", () => {
    expect(isTapMove(TAP_MAX_PX + 1, 0)).toBe(false);
    expect(isTapMove(20, 24)).toBe(false);
  });
});
