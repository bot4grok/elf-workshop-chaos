import { describe, expect, it } from "vitest";
import {
  RESULT_HOLD_MS,
  buildResultView,
  formatBest,
  formatCleared,
  formatLives,
  formatPeakSpeed,
  formatScore,
  formatScoreDelta,
  formatSpeed,
  isNewBest,
  ordinal,
  speedHint,
} from "../src/core/results";
import { pointsForClear } from "../src/core/scoring";

describe("result card view", () => {
  it("shows the task headline, reason, +N score, lives, and speed", () => {
    const view = buildResultView({
      verdict: {
        ok: true,
        headline: "Wrapped!",
        reason: "You wrapped all 8 presents.",
      },
      playedSpeed: 2,
      lives: 3,
      displaySpeed: 2,
      speedUp: false,
    });
    expect(view.headline).toBe("Wrapped!");
    expect(view.reason).toBe("You wrapped all 8 presents.");
    expect(view.scoreDelta).toBe(pointsForClear(2));
    expect(formatScoreDelta(view.scoreDelta)).toBe("+2");
    expect(formatLives(view.lives)).toBe("Lives 3");
    expect(formatSpeed(view.speedLevel)).toBe("Speed 2");
    expect(speedHint(view.speedUp)).toBe("");
  });

  it("shows +0 and remaining lives after a miss", () => {
    const view = buildResultView({
      verdict: {
        ok: false,
        headline: "Missed!",
        reason: "Wrong ribbon color.",
      },
      playedSpeed: 1,
      lives: 2,
      displaySpeed: 1,
      speedUp: false,
    });
    expect(view.scoreDelta).toBe(0);
    expect(formatScoreDelta(view.scoreDelta)).toBe("+0");
    expect(formatLives(view.lives)).toBe("Lives 2");
    expect(speedHint(false)).toBe("");
  });

  it("hints when a full round raises the speed level", () => {
    const view = buildResultView({
      verdict: {
        ok: true,
        headline: "Stacked!",
        reason: "You stacked all 5 balls.",
      },
      playedSpeed: 1,
      lives: 3,
      displaySpeed: 2,
      speedUp: true,
    });
    expect(formatSpeed(view.speedLevel)).toBe("Speed 2");
    expect(speedHint(view.speedUp)).toMatch(/faster/i);
  });

  it("auto-advances in the 1.5–2 second window", () => {
    expect(RESULT_HOLD_MS).toBeGreaterThanOrEqual(1500);
    expect(RESULT_HOLD_MS).toBeLessThanOrEqual(2000);
  });
});

describe("game-over summary", () => {
  it("reports score, high score, new best, clears, and peak speed", () => {
    expect(formatScore(7)).toBe("Score 7");
    expect(formatBest(7, true)).toBe("Best 7 · New best!");
    expect(formatBest(12, false)).toBe("Best 12");
    expect(formatCleared(0)).toBe("Cleared 0 tasks");
    expect(formatCleared(1)).toBe("Cleared 1 task");
    expect(formatCleared(4)).toBe("Cleared 4 tasks");
    expect(formatPeakSpeed(3)).toBe("Highest speed 3");
  });

  it("marks a new best only when the run beats the previous high", () => {
    expect(isNewBest(5, 3)).toBe(true);
    expect(isNewBest(3, 3)).toBe(false);
    expect(isNewBest(0, 0)).toBe(false);
  });
});

describe("ordinals", () => {
  it("names the present that failed", () => {
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(2)).toBe("2nd");
    expect(ordinal(3)).toBe("3rd");
    expect(ordinal(4)).toBe("4th");
    expect(ordinal(11)).toBe("11th");
    expect(ordinal(12)).toBe("12th");
  });
});
