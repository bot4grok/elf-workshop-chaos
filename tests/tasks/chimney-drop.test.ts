import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import { createChimneyDrop } from "../../src/tasks/chimney-drop";
import {
  CHIMNEY_NEEDED,
  CHIMNEY_OPEN_MIN,
  chimneyFailReason,
  chimneyMotion,
  chimneyNeeded,
  chimneyOpening,
  chimneySlideSpeed,
  chimneySwingSpeed,
  chimneyWinReason,
  dropHits,
  swingX,
} from "../../src/tasks/chimney-drop/rules";
import type { PlayProbe, TaskContext } from "../../src/tasks/types";
import type { PointerInput } from "../../src/input/pointer";

function tap(): PointerInput {
  return {
    type: "tap",
    phase: "up",
    x: 10,
    y: 10,
    nx: 0,
    ny: 0,
    startX: 10,
    startY: 10,
    time: 16,
    duration: 16,
    vx: 0,
    vy: 0,
    pointerId: 1,
  };
}

function mockCtx() {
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
    seed: 1,
  };
  const ctx = {
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    rng: createRng(3),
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

describe("chimney drop rules", () => {
  it("asks for several lined-up drops at level 1", () => {
    expect(chimneyNeeded(1)).toBe(CHIMNEY_NEEDED);
    expect(CHIMNEY_NEEDED).toBeGreaterThanOrEqual(4);
    expect(chimneySwingSpeed(3)).toBeGreaterThan(chimneySwingSpeed(1));
    expect(chimneySlideSpeed(3)).toBeGreaterThan(chimneySlideSpeed(1));
    expect(chimneyOpening(3)).toBeLessThan(chimneyOpening(1));
    expect(chimneyOpening(12)).toBe(CHIMNEY_OPEN_MIN);
  });

  it("hits the opening when Santa is over the chimney", () => {
    expect(dropHits(0.1, 0, 0.5)).toBe(true);
    expect(dropHits(0.4, 0, 0.5)).toBe(false);
    expect(dropHits(0, 0.2, 0.4)).toBe(true);
  });

  it("swings Santa and the chimney on a sine curve", () => {
    expect(swingX(0, 1.2, 1)).toBeCloseTo(0);
    expect(swingX(Math.PI / 2, 1.2, 1)).toBeCloseTo(1.2);
  });

  it("varies phase, direction, and speed from the run RNG", () => {
    const rng = createRng(8);
    const motions = Array.from({ length: 6 }, () => chimneyMotion(chimneySwingSpeed(1), rng));
    expect(new Set(motions.map((m) => m.phase.toFixed(4))).size).toBeGreaterThan(1);
    expect(new Set(motions.map((m) => m.speed.toFixed(4))).size).toBeGreaterThan(1);
    expect(motions.some((m) => m.direction === 1)).toBe(true);
    expect(motions.some((m) => m.direction === -1)).toBe(true);
  });

  it("replays the same motion for the same seed", () => {
    const once = (seed: number) => {
      const rng = createRng(seed);
      return [chimneyMotion(1.5, rng), chimneyMotion(0.8, rng)];
    };
    expect(once(3)).toEqual(once(3));
    expect(once(3)).not.toEqual(once(4));
  });

  it("reports why a drop passed or failed, including partial progress", () => {
    expect(chimneyWinReason(4)).toBe("You dropped Santa in 4 times.");
    expect(chimneyFailReason(0, 4)).toBe("Santa landed beside the chimney.");
    expect(chimneyFailReason(2, 4)).toBe("2 of 4 drops went in, then Santa missed the opening.");
  });
});

describe("chimney drop task", () => {
  it("fails a tap when Santa is beside the opening", () => {
    const ctx = mockCtx();
    const task = createChimneyDrop(ctx);
    task.start(1);
    task.update(0);
    for (let i = 0; i < 40 && dropHits(ctx.probe.santaX, ctx.probe.chimneyX, ctx.probe.chimneyOpen); i++) {
      task.update(0.05);
    }
    expect(dropHits(ctx.probe.santaX, ctx.probe.chimneyX, ctx.probe.chimneyOpen)).toBe(false);
    task.onPointer(tap());
    for (let i = 0; i < 80 && ctx.result === null; i++) task.update(0.05);
    expect(ctx.result).toBe("Missed!");
    expect(ctx.reason).toBe("Santa landed beside the chimney.");
    task.dispose();
  });

  it("clears after four lined-up drops", () => {
    const ctx = mockCtx();
    const task = createChimneyDrop(ctx);
    task.start(1);
    for (let drop = 0; drop < 4 && ctx.result === null; drop++) {
      let lined = false;
      for (let i = 0; i < 240; i++) {
        task.update(1 / 30);
        if (dropHits(ctx.probe.santaX, ctx.probe.chimneyX, ctx.probe.chimneyOpen * 0.7)) {
          lined = true;
          break;
        }
      }
      expect(lined).toBe(true);
      task.onPointer(tap());
      for (let i = 0; i < 40 && ctx.result === null; i++) task.update(1 / 30);
    }
    expect(ctx.result).toBe("Dropped!");
    expect(ctx.reason).toBe("You dropped Santa in 4 times.");
    task.dispose();
  });
});
