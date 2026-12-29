import { describe, expect, it } from "vitest";
import {
  WRAP_END_X,
  WRAP_NEEDED,
  beltSpeed,
  nextColor,
  presentFellOff,
  wrapFailReason,
  wrapNeeded,
  wrapTap,
  wrapWinReason,
} from "../../src/tasks/wrap-it/rules";

describe("wrap it rules", () => {
  it("asks for several presents at level 1 without speeding the belt", () => {
    expect(wrapNeeded(1)).toBe(WRAP_NEEDED);
    expect(WRAP_NEEDED).toBeGreaterThanOrEqual(8);
    expect(beltSpeed(1)).toBeCloseTo(1.7);
    expect(beltSpeed(3)).toBeGreaterThan(beltSpeed(1));
  });

  it("wraps a present when the tapped ribbon matches", () => {
    expect(wrapTap("red", "red")).toBe("wrap");
    expect(wrapTap("gold", "gold")).toBe("wrap");
  });

  it("fails when the ribbon is the wrong color", () => {
    expect(wrapTap("red", "green")).toBe("fail");
    expect(wrapTap("gold", "red")).toBe("fail");
  });

  it("fails when the present reaches the end of the belt", () => {
    expect(presentFellOff(WRAP_END_X - 0.2)).toBe(false);
    expect(presentFellOff(WRAP_END_X)).toBe(true);
    expect(presentFellOff(WRAP_END_X + 1)).toBe(true);
  });

  it("clears the task after the needed number of matching wraps", () => {
    let wrapped = 0;
    let failed = false;
    for (let i = 0; i < wrapNeeded(1); i++) {
      const color = nextColor(i);
      if (wrapTap(color, color) === "wrap") wrapped += 1;
      else failed = true;
    }
    expect(failed).toBe(false);
    expect(wrapped).toBe(WRAP_NEEDED);
  });

  it("reports why a wrap passed or failed, including partial progress", () => {
    expect(wrapWinReason(8)).toBe("You wrapped all 8 presents.");
    expect(wrapFailReason(0, 8, "fell")).toBe("The present fell off the belt.");
    expect(wrapFailReason(0, 8, "color")).toBe("Wrong ribbon color.");
    expect(wrapFailReason(3, 8, "fell")).toBe(
      "3 of 8 presents wrapped, the 4th fell off the belt.",
    );
    expect(wrapFailReason(3, 8, "color")).toBe("3 of 8 presents wrapped. Wrong ribbon color.");
  });
});
