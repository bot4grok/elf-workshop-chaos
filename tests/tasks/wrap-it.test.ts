import { describe, expect, it } from "vitest";
import {
  WRAP_END_X,
  WRAP_NEEDED,
  nextColor,
  presentFellOff,
  wrapTap,
} from "../../src/tasks/wrap-it/rules";

describe("wrap it rules", () => {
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
    for (let i = 0; i < WRAP_NEEDED; i++) {
      const color = nextColor(i);
      if (wrapTap(color, color) === "wrap") wrapped += 1;
      else failed = true;
    }
    expect(failed).toBe(false);
    expect(wrapped).toBe(WRAP_NEEDED);
  });
});
