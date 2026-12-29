import { describe, expect, it } from "vitest";
import { reduce, type GameEvent, type GameState } from "../src/core/fsm";

function play(start: GameState, events: GameEvent[]): GameState {
  return events.reduce((state, event) => reduce(state, event), start);
}

describe("game flow", () => {
  it("starts a run from the title screen into a task intro", () => {
    expect(reduce("title", { type: "START" })).toBe("taskIntro");
  });

  it("begins play after the intro", () => {
    expect(reduce("taskIntro", { type: "INTRO_DONE" })).toBe("playing");
  });

  it("shows a first-time tutorial then starts play on Go", () => {
    expect(
      play("taskIntro", [{ type: "SHOW_TUTORIAL" }, { type: "TUTORIAL_DONE" }]),
    ).toBe("playing");
  });

  it("pauses and resumes a run in progress", () => {
    expect(play("playing", [{ type: "PAUSE" }])).toBe("paused");
    expect(play("playing", [{ type: "PAUSE" }, { type: "RESUME" }])).toBe("playing");
  });

  it("shows a result after a task ends, then the next intro", () => {
    expect(
      play("playing", [{ type: "TASK_ENDED" }, { type: "NEXT" }]),
    ).toBe("taskIntro");
  });

  it("ends the run from a result when lives are gone", () => {
    expect(
      play("playing", [{ type: "TASK_ENDED" }, { type: "GAME_OVER" }]),
    ).toBe("gameOver");
  });

  it("returns to the title after a restart", () => {
    expect(reduce("gameOver", { type: "RESTART" })).toBe("title");
  });

  it("plays a full title-to-title loop", () => {
    expect(
      play("title", [
        { type: "START" },
        { type: "INTRO_DONE" },
        { type: "TASK_ENDED" },
        { type: "GAME_OVER" },
        { type: "RESTART" },
      ]),
    ).toBe("title");
  });

  it("ignores events that are not valid in the current screen", () => {
    expect(reduce("title", { type: "PAUSE" })).toBe("title");
    expect(reduce("title", { type: "RESUME" })).toBe("title");
    expect(reduce("playing", { type: "START" })).toBe("playing");
    expect(reduce("paused", { type: "TASK_ENDED" })).toBe("paused");
    expect(reduce("result", { type: "RESUME" })).toBe("result");
    expect(reduce("gameOver", { type: "START" })).toBe("gameOver");
    expect(reduce("taskIntro", { type: "PAUSE" })).toBe("taskIntro");
    expect(reduce("tutorial", { type: "PAUSE" })).toBe("tutorial");
    expect(reduce("tutorial", { type: "INTRO_DONE" })).toBe("tutorial");
  });
});
