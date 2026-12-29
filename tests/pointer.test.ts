import { describe, expect, it } from "vitest";
import {
  SWIPE_MAX_MS,
  TAP_MAX_PX,
  isSwipe,
  isTapMove,
  swipeDirection,
  type PointerType,
} from "../src/input/pointer";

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

  it("treats a quick longer move as a swipe with a cardinal direction", () => {
    expect(isSwipe(80, 0, 180)).toBe(true);
    expect(isSwipe(80, 0, SWIPE_MAX_MS + 1)).toBe(false);
    expect(isSwipe(0, 0, 100)).toBe(false);
    expect(swipeDirection(-40, 8)).toBe("left");
    expect(swipeDirection(40, 8)).toBe("right");
    expect(swipeDirection(4, -40)).toBe("up");
    expect(swipeDirection(4, 40)).toBe("down");
  });

  it("names hold start and end as shared gesture types", () => {
    const start: PointerType = "holdStart";
    const end: PointerType = "holdEnd";
    expect(start).toBe("holdStart");
    expect(end).toBe("holdEnd");
    const dragStart: PointerType = "dragStart";
    const drag: PointerType = "drag";
    const dragEnd: PointerType = "dragEnd";
    expect(dragStart).toBe("dragStart");
    expect(drag).toBe("drag");
    expect(dragEnd).toBe("dragEnd");
  });
});
