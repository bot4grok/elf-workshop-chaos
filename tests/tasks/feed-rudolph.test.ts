import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import { createFeedRudolph } from "../../src/tasks/feed-rudolph";
import {
  FEED_MISS_LIMIT,
  FEED_NEEDED,
  carrotArrived,
  carrotLaunch,
  feedCleared,
  feedFailReason,
  feedJudge,
  feedMissLimit,
  feedNeeded,
  feedSmashed,
  feedWinReason,
  mouthClosedFor,
  mouthOpenFor,
  mouthRadius,
} from "../../src/tasks/feed-rudolph/rules";
import type { PlayProbe, TaskContext } from "../../src/tasks/types";
import type { PointerInput } from "../../src/input/pointer";

function flickUp(): PointerInput {
  return {
    type: "swipe",
    phase: "up",
    x: 195,
    y: 400,
    nx: 0,
    ny: -0.2,
    startX: 195,
    startY: 620,
    time: 140,
    duration: 140,
    vx: 0,
    vy: -1500,
    pointerId: 1,
    direction: "up",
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

describe("feed rudolph rules", () => {
  it("asks for several carrots and fails on the second miss", () => {
    expect(feedNeeded(1)).toBe(FEED_NEEDED);
    expect(feedMissLimit(1)).toBe(FEED_MISS_LIMIT);
    expect(FEED_NEEDED).toBeGreaterThanOrEqual(4);
    expect(mouthOpenFor(3)).toBeLessThan(mouthOpenFor(1));
    expect(mouthClosedFor(3)).toBeLessThan(mouthClosedFor(1));
    expect(mouthRadius(3)).toBeLessThan(mouthRadius(1));
  });

  it("an open mouth swallows a centered carrot; a nose or closed mouth is a miss", () => {
    expect(feedJudge(0, 1.5, true, 0.28)).toBe("mouth");
    expect(feedJudge(0, 1.68, false, 0.28)).toBe("nose");
    expect(feedJudge(0, 1.5, false, 0.28)).toBe("closed");
    expect(feedJudge(0.9, 1.5, true, 0.28)).toBe("wide");
    expect(carrotArrived(1.48)).toBe(true);
    expect(feedSmashed(1, 2)).toBe(false);
    expect(feedSmashed(2, 2)).toBe(true);
    expect(feedCleared(4, 4)).toBe(true);
  });

  it("turns an upward flick into a launch velocity", () => {
    const launch = carrotLaunch(-1400, 80);
    expect(launch.vy).toBeGreaterThan(3.5);
    expect(launch.vx).toBeGreaterThan(0);
  });

  it("reports why a feeding passed or failed", () => {
    expect(feedWinReason(4)).toBe("You fed Rudolph 4 carrots.");
    expect(feedFailReason(0, 4, "nose")).toBe("Two misses: a carrot bonked his nose.");
    expect(feedFailReason(2, 4, "closed")).toBe(
      "2 of 4 fed, then a carrot hit a closed mouth.",
    );
  });
});

describe("feed rudolph task", () => {
  it("fails after two flicks into a closed mouth", () => {
    const ctx = mockCtx(5);
    const task = createFeedRudolph(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let n = 0; n < 2 && ctx.result === null; n++) {
      for (let i = 0; i < 200 && !(ctx.probe.feedReady === 1 && ctx.probe.feedMouth === 0); i++) {
        task.update(1 / 30);
      }
      expect(ctx.probe.feedReady).toBe(1);
      expect(ctx.probe.feedMouth).toBe(0);
      task.onPointer(flickUp());
      for (let i = 0; i < 40 && ctx.result === null; i++) task.update(1 / 30);
    }
    expect(ctx.result).toBe("Missed!");
    expect(ctx.reason).toMatch(/miss/i);
    task.dispose();
  });

  it("clears after four carrots land in an open mouth", () => {
    const ctx = mockCtx(11);
    const task = createFeedRudolph(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let n = 0; n < 5 && ctx.result === null; n++) {
      for (let i = 0; i < 240 && !(ctx.probe.feedReady === 1 && ctx.probe.feedMouth === 1); i++) {
        task.update(1 / 30);
      }
      expect(ctx.probe.feedReady).toBe(1);
      expect(ctx.probe.feedMouth).toBe(1);
      task.onPointer(flickUp());
      for (let i = 0; i < 30 && ctx.result === null; i++) task.update(1 / 30);
    }
    expect(ctx.result).toBe("Fed!");
    expect(ctx.reason).toBe("You fed Rudolph 4 carrots.");
    expect(ctx.probe.feedFed).toBe(4);
    task.dispose();
  });
});
