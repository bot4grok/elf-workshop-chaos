import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import {
  WRAP_END_X,
  WRAP_NEEDED,
  beltPlaySpeed,
  beltSpeed,
  presentFellOff,
  wrapColorSequence,
  wrapCount,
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

  it("varies the present count around the base and keeps belt speed near the level", () => {
    const counts = new Set<number>();
    const speeds = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createRng(seed);
      counts.add(wrapCount(1, rng));
      speeds.add(Number(beltPlaySpeed(1, rng).toFixed(4)));
    }
    expect(counts.has(7)).toBe(true);
    expect(counts.has(8)).toBe(true);
    expect(counts.has(9)).toBe(true);
    expect([...counts].every((n) => n >= 7 && n <= 9)).toBe(true);
    expect(speeds.size).toBeGreaterThan(1);
    for (const speed of speeds) {
      expect(speed).toBeGreaterThan(1.55);
      expect(speed).toBeLessThan(1.85);
    }
  });

  it("never draws three of the same ribbon color in a row", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const colors = wrapColorSequence(24, createRng(seed));
      for (let i = 2; i < colors.length; i++) {
        expect(colors[i] === colors[i - 1] && colors[i] === colors[i - 2]).toBe(false);
      }
    }
  });

  it("replays the same color order for the same seed", () => {
    expect(wrapColorSequence(8, createRng(17))).toEqual(wrapColorSequence(8, createRng(17)));
    expect(wrapColorSequence(8, createRng(17))).not.toEqual(wrapColorSequence(8, createRng(18)));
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
    const colors = wrapColorSequence(wrapCount(1, createRng(4)), createRng(4));
    let wrapped = 0;
    let failed = false;
    for (const color of colors) {
      if (wrapTap(color, color) === "wrap") wrapped += 1;
      else failed = true;
    }
    expect(failed).toBe(false);
    expect(wrapped).toBe(colors.length);
  });

  it("reports why a wrap passed or failed, including partial progress", () => {
    expect(wrapWinReason(8)).toBe("You wrapped all 8 presents.");
    expect(wrapWinReason(7)).toBe("You wrapped all 7 presents.");
    expect(wrapFailReason(0, 8, "fell")).toBe("The present fell off the belt.");
    expect(wrapFailReason(0, 8, "color")).toBe("Wrong ribbon color.");
    expect(wrapFailReason(3, 8, "fell")).toBe(
      "3 of 8 presents wrapped, the 4th fell off the belt.",
    );
    expect(wrapFailReason(3, 8, "color")).toBe("3 of 8 presents wrapped. Wrong ribbon color.");
  });
});
