import { describe, expect, it } from "vitest";
import { createTutorialLog, pointerVerb } from "../src/core/tutorials";
import { tasks } from "../src/core/registry";
import { createStubTask } from "../src/tasks/stub";

describe("run tutorials", () => {
  it("shows a tutorial the first time a task appears in a run", () => {
    const log = createTutorialLog();
    expect(log.appearance("wrap-it")).toBe("tutorial");
    expect(log.timerRuns()).toBe(false);
  });

  it("skips the tutorial the next time that task appears", () => {
    const log = createTutorialLog();
    log.appearance("wrap-it");
    log.dismiss();
    expect(log.appearance("wrap-it")).toBe("intro");
    expect(log.timerRuns()).toBe(true);
  });

  it("still tutorials a different task the first time it appears", () => {
    const log = createTutorialLog();
    log.appearance("wrap-it");
    log.dismiss();
    expect(log.appearance("cookie-cutter")).toBe("tutorial");
    expect(log.timerRuns()).toBe(false);
  });

  it("shows tutorials again after a restart of the run", () => {
    const log = createTutorialLog();
    log.appearance("wrap-it");
    log.appearance("cookie-cutter");
    log.dismiss();
    log.reset();
    expect(log.appearance("wrap-it")).toBe("tutorial");
    expect(log.timerRuns()).toBe(false);
  });

  it("keeps the timer paused until the card is dismissed", () => {
    const log = createTutorialLog();
    expect(log.timerRuns()).toBe(true);
    log.appearance("snowman-stacker");
    expect(log.timerRuns()).toBe(false);
    log.dismiss();
    expect(log.timerRuns()).toBe(true);
  });
});

describe("task tutorial copy", () => {
  it("lets a fourth factory bring its own tutorial", () => {
    expect(createStubTask.tutorial.body("tap")).toMatch(/Tap/i);
    expect(createStubTask.tutorial.illustration).toContain("<svg");
  });

  it("adapts verbs for touch and mouse and ships an illustration", () => {
    for (const factory of tasks) {
      const tap = factory.tutorial.body("tap");
      const click = factory.tutorial.body("click");
      expect(tap.length).toBeGreaterThan(20);
      expect(click.length).toBeGreaterThan(20);
      expect(factory.tutorial.illustration).toContain("<svg");
      if (factory.id === "cookie-cutter") {
        expect(tap).toMatch(/Hold and drag/i);
        expect(click).toMatch(/^Drag /);
        expect(click).not.toMatch(/Hold and drag/i);
      } else if (factory.id === "present-sort" || factory.id === "feed-rudolph") {
        expect(tap).toMatch(/Flick|Swipe/);
        expect(click).toMatch(/Flick|Swipe/);
      } else if (factory.id === "hide-elf") {
        expect(tap).toMatch(/Hold/);
        expect(click).toMatch(/Hold/);
      } else if (factory.id === "untangle-lights") {
        expect(tap).toMatch(/Drag/);
        expect(click).toMatch(/Drag/);
      } else {
        expect(tap).toMatch(/Tap/);
        expect(click).toMatch(/Click/);
      }
    }
  });

  it("defaults to click when there is no window pointer query", () => {
    expect(pointerVerb()).toBe("click");
  });
});
