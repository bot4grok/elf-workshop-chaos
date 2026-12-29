import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import { createPresentSort } from "../../src/tasks/present-sort";
import {
  SORT_NEEDED,
  SORT_NEEDED_MAX,
  SORT_SEND_MS,
  sortFailReason,
  sortFellOff,
  sortGap,
  sortNeeded,
  sortPlan,
  sortSpawn,
  sortSpeed,
  sortSwipe,
  sortWinReason,
} from "../../src/tasks/present-sort/rules";
import type { PlayProbe, TaskContext } from "../../src/tasks/types";
import type { PointerInput } from "../../src/input/pointer";

function swipe(direction: "left" | "right"): PointerInput {
  return {
    type: "swipe",
    phase: "up",
    x: 80,
    y: 40,
    nx: 0,
    ny: 0,
    startX: 0,
    startY: 40,
    time: 120,
    duration: 120,
    vx: direction === "left" ? -400 : 400,
    vy: 0,
    pointerId: 1,
    direction,
  };
}

function mockCtx(seed = 3) {
  const probe: PlayProbe = {
    taskId: null,
    wrapColor: null,
    wrapPlan: null,
    cookiePath: null,
    cookieShape: null,
    snowX: 0,
    snowLimit: 0.4,
    santaX: 0,
    chimneyX: 0,
    chimneyOpen: 0,
    popNx: 0,
    popNy: 0,
    popPopped: 0,
    popHits: 0,
    popLive: 0,
    sortNx: 0,
    sortNy: 0,
    sortSorted: 0,
    sortLive: 0,
    sortKind: null,
    feedNx: 0,
    feedNy: 0,
    feedFed: 0,
    feedMisses: 0,
    feedMouth: 0,
    feedReady: 0,
    hideHeld: 0,
    hideLook: 0,
    hideWarn: 0,
    hideElfX: 0,
    hideJarX: 0,
    hideNx: 0,
    hideNy: 0,
    untangleCross: 0,
    untangleN: 0,
    untangleHeld: 0,
    untangleNx: 0,
    untangleNy: 0,
    untangleTx: 0,
    untangleTy: 0,
    seed,
  };
  const ctx = {
    scene: new Scene(),
    camera: new PerspectiveCamera(50, 390 / 844, 0.1, 50),
    rng: createRng(seed),
    result: null as string | null,
    reason: null as string | null,
    succeed(headline: string, reason: string) {
      ctx.result = headline;
      ctx.reason = reason;
    },
    fail(headline: string, reason: string) {
      ctx.result = headline;
      ctx.reason = reason;
    },
    playSfx() {},
    controls: null,
    probe,
  };
  return ctx as TaskContext & { result: string | null; reason: string | null };
}

describe("present sort rules", () => {
  it("asks for several presents at level 1 and caps at 6", () => {
    expect(sortNeeded(1)).toBe(SORT_NEEDED);
    expect(SORT_NEEDED).toBeGreaterThanOrEqual(5);
    expect(sortNeeded(3)).toBe(SORT_NEEDED_MAX);
    expect(sortSpeed(3)).toBeGreaterThan(sortSpeed(1));
    expect(sortGap(3)).toBeLessThan(sortGap(1));
  });

  it("sends nice presents left and naughty presents right", () => {
    expect(sortSwipe("nice", "left")).toBe("ok");
    expect(sortSwipe("nice", "right")).toBe("fail");
    expect(sortSwipe("naughty", "right")).toBe("ok");
    expect(sortSwipe("naughty", "left")).toBe("fail");
    expect(sortSwipe("nice", "up")).toBe("ignore");
  });

  it("a present falls off at the bottom of the chute", () => {
    expect(sortFellOff(0.62)).toBe(true);
    expect(sortFellOff(1.2)).toBe(false);
  });

  it("plans a mix of nice and naughty from the run RNG", () => {
    const rng = createRng(8);
    const plan = sortPlan(5, rng);
    expect(plan).toHaveLength(5);
    expect(plan.some((k) => k === "nice")).toBe(true);
    expect(plan.some((k) => k === "naughty")).toBe(true);
    expect(sortPlan(5, createRng(8))).toEqual(plan);
    expect(sortPlan(5, createRng(9))).not.toEqual(plan);
  });

  it("varies present color and speed from the run RNG", () => {
    const rng = createRng(4);
    const spawned = Array.from({ length: 5 }, () => sortSpawn("nice", 1, rng));
    expect(new Set(spawned.map((s) => s.color)).size).toBeGreaterThan(1);
    expect(new Set(spawned.map((s) => s.speed.toFixed(4))).size).toBeGreaterThan(1);
  });

  it("reports why a chute passed or failed", () => {
    expect(sortWinReason(5)).toBe("You sorted all 5 presents.");
    expect(sortFailReason(0, 5, "fell")).toBe("A present slid off the chute.");
    expect(sortFailReason(0, 5, "sack")).toBe("A present went in the wrong sack.");
    expect(sortFailReason(2, 5, "sack")).toBe(
      "2 of 5 sorted, then a present went in the wrong sack.",
    );
  });
});

describe("present sort task", () => {
  it("fails a swipe into the wrong sack", () => {
    const ctx = mockCtx(2);
    const task = createPresentSort(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let i = 0; i < 90 && ctx.probe.sortLive !== 1; i++) task.update(1 / 30);
    expect(ctx.probe.sortLive).toBe(1);
    const wrong = ctx.probe.sortKind === "nice" ? "right" : "left";
    task.onPointer(swipe(wrong));
    for (let i = 0; i < 40 && ctx.result === null; i++) task.update(1 / 30);
    expect(ctx.result).toBe("Missed!");
    expect(ctx.reason).toBe("A present went in the wrong sack.");
    task.dispose();
  });

  it("clears after sorting every present the right way", () => {
    const ctx = mockCtx(11);
    const task = createPresentSort(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let n = 0; n < 6 && ctx.result === null; n++) {
      let live = false;
      for (let i = 0; i < 180; i++) {
        task.update(1 / 30);
        if (ctx.probe.sortLive === 1) {
          live = true;
          break;
        }
      }
      expect(live).toBe(true);
      const dir = ctx.probe.sortKind === "nice" ? "left" : "right";
      task.onPointer(swipe(dir));
      for (let i = 0; i < 20 && ctx.result === null; i++) task.update(1 / 30);
    }
    expect(ctx.result).toBe("Sorted!");
    expect(ctx.reason).toBe("You sorted all 5 presents.");
    expect(ctx.probe.sortSorted).toBe(5);
    task.dispose();
  });

  it("keeps the present on the chute after a swipe until it lands in the bin", () => {
    const ctx = mockCtx(11);
    const task = createPresentSort(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let i = 0; i < 90 && ctx.probe.sortLive !== 1; i++) task.update(1 / 30);
    expect(ctx.probe.sortLive).toBe(1);
    const dir = ctx.probe.sortKind === "nice" ? "left" : "right";
    task.onPointer(swipe(dir));
    expect(ctx.probe.sortSorted).toBe(0);
    const halfway = Math.max(1, Math.floor((SORT_SEND_MS * 0.4) * 30));
    for (let i = 0; i < halfway; i++) task.update(1 / 30);
    expect(ctx.result).toBe(null);
    expect(ctx.probe.sortSorted).toBe(0);
    for (let i = 0; i < 20 && ctx.probe.sortSorted === 0; i++) task.update(1 / 30);
    expect(ctx.probe.sortSorted).toBe(1);
    expect(ctx.result).toBe(null);
    task.dispose();
  });

  it("lets the next present appear while the previous one is still sliding", () => {
    const ctx = mockCtx(11);
    const task = createPresentSort(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let i = 0; i < 90 && ctx.probe.sortLive !== 1; i++) task.update(1 / 30);
    expect(ctx.probe.sortLive).toBe(1);
    for (let i = 0; i < 100; i++) task.update(1 / 30);
    expect(ctx.probe.sortLive).toBe(1);
    const dir = ctx.probe.sortKind === "nice" ? "left" : "right";
    task.onPointer(swipe(dir));
    for (let i = 0; i < 4; i++) task.update(1 / 30);
    expect(ctx.probe.sortSorted).toBe(0);
    expect(ctx.probe.sortLive).toBe(1);
    expect(ctx.result).toBe(null);
    task.dispose();
  });
});
