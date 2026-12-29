import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import { createWindowPop } from "../../src/tasks/window-pop";
import {
  POP_HITS_ALLOWED,
  POP_NEEDED,
  popCleared,
  popFailReason,
  popGap,
  popHitsAllowed,
  popMaxOnscreen,
  popNeeded,
  popReachedWindow,
  popScale,
  popSmashed,
  popSpawn,
  popSpeed,
  popTapHits,
  popWinReason,
  shouldSpawnGolden,
  windowHitCounts,
} from "../../src/tasks/window-pop/rules";
import type { PlayProbe, TaskContext } from "../../src/tasks/types";
import type { PointerInput } from "../../src/input/pointer";

function tapAt(nx: number, ny: number): PointerInput {
  return {
    type: "tap",
    phase: "up",
    x: 0,
    y: 0,
    nx,
    ny,
    startX: 0,
    startY: 0,
    time: 16,
    duration: 16,
    vx: 0,
    vy: 0,
    pointerId: 1,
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

describe("window pop rules", () => {
  it("asks for 6 pops and allows 2 hits at level 1", () => {
    expect(popNeeded(1)).toBe(POP_NEEDED);
    expect(popHitsAllowed(1)).toBe(POP_HITS_ALLOWED);
    expect(POP_NEEDED).toBe(6);
    expect(popSpeed(3)).toBeGreaterThan(popSpeed(1));
    expect(popGap(3)).toBeLessThan(popGap(1));
    expect(popMaxOnscreen(1)).toBeLessThanOrEqual(6);
    expect(popMaxOnscreen(8)).toBe(6);
  });

  it("grows as a snowball approaches the glass", () => {
    expect(popScale(-0.6)).toBeLessThan(popScale(4.35));
    expect(popReachedWindow(4.35)).toBe(true);
    expect(popReachedWindow(1)).toBe(false);
  });

  it("a tap hits when it lands on the snowball", () => {
    expect(popTapHits(0.1, 0.1, 0.12, 0.08, 0.22)).toBe(true);
    expect(popTapHits(0.8, -0.8, 0, 0, 0.22)).toBe(false);
  });

  it("a golden snowball that reaches the window is not a hit", () => {
    expect(windowHitCounts("snow")).toBe(true);
    expect(windowHitCounts("golden")).toBe(false);
    expect(popSmashed(2, 2)).toBe(false);
    expect(popSmashed(3, 2)).toBe(true);
    expect(popCleared(6, 6)).toBe(true);
  });

  it("spawns golden balls occasionally after the first two, once per run", () => {
    const rng = createRng(9);
    expect(shouldSpawnGolden(0, false, rng)).toBe(false);
    expect(shouldSpawnGolden(4, true, rng)).toBe(false);
    const tries = Array.from({ length: 20 }, (_, i) =>
      shouldSpawnGolden(3, false, createRng(20 + i)),
    );
    expect(tries.some(Boolean)).toBe(true);
    expect(tries.some((v) => !v)).toBe(true);
  });

  it("varies spawn pose and speed from the run RNG", () => {
    const rng = createRng(8);
    const spawned = Array.from({ length: 5 }, () => popSpawn(1, "snow", rng));
    expect(new Set(spawned.map((s) => s.x.toFixed(4))).size).toBeGreaterThan(1);
    expect(new Set(spawned.map((s) => s.speed.toFixed(4))).size).toBeGreaterThan(1);
  });

  it("replays the same spawn for the same seed", () => {
    const once = (seed: number) => {
      const rng = createRng(seed);
      return [popSpawn(1, "snow", rng), popSpawn(1, "golden", rng)];
    };
    expect(once(3)).toEqual(once(3));
    expect(once(3)).not.toEqual(once(4));
  });

  it("reports why a volley passed or failed", () => {
    expect(popWinReason(6, 0)).toBe("You popped 6 snowballs.");
    expect(popWinReason(6, 1)).toBe("You popped 6 snowballs, including a golden one.");
    expect(popFailReason(0, 6)).toBe("A snowball smashed the window.");
    expect(popFailReason(2, 6)).toBe("2 of 6 popped, then a snowball smashed the window.");
  });
});

describe("window pop task", () => {
  it("fails after three snowballs hit the glass", () => {
    const ctx = mockCtx(4);
    const task = createWindowPop(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let i = 0; i < 400 && ctx.result === null; i++) task.update(1 / 30);
    expect(ctx.result).toBe("Splat!");
    expect(ctx.reason).toBe("A snowball smashed the window.");
    expect(ctx.probe.popHits).toBeGreaterThan(2);
    task.dispose();
  });

  it("clears after six taps on approaching snowballs", () => {
    const ctx = mockCtx(11);
    const task = createWindowPop(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let shot = 0; shot < 6 && ctx.result === null; shot++) {
      let live = false;
      for (let i = 0; i < 180; i++) {
        task.update(1 / 30);
        if (ctx.probe.popLive === 1) {
          live = true;
          break;
        }
      }
      expect(live).toBe(true);
      task.onPointer(tapAt(ctx.probe.popNx, ctx.probe.popNy));
    }
    expect(ctx.result).toBe("Popped!");
    expect(ctx.reason).toMatch(/You popped 6 snowballs/);
    expect(ctx.probe.popPopped).toBe(6);
    task.dispose();
  });
});
