import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import { createUntangleLights } from "../../src/tasks/untangle-lights";
import {
  UNTANGLE_GLOW,
  UNTANGLE_LIMIT,
  UNTANGLE_N_BASE,
  UNTANGLE_N_MAX,
  bulbCount,
  countCrossings,
  homeLayout,
  lightsClear,
  minCrossings,
  nearestBulb,
  scrambleLayout,
  segmentsCross,
  untangleFailReason,
  untangleTimeLimit,
  untangleWinReason,
} from "../../src/tasks/untangle-lights/rules";
import type { PlayProbe, TaskContext } from "../../src/tasks/types";
import type { PointerInput } from "../../src/input/pointer";

function pointer(type: PointerInput["type"], nx: number, ny: number): PointerInput {
  return {
    type,
    phase: type === "down" || type === "dragStart" ? "down" : type === "move" || type === "drag" ? "move" : "up",
    x: 195,
    y: 400,
    nx,
    ny,
    startX: 195,
    startY: 400,
    time: 40,
    duration: 40,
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

describe("untangle lights rules", () => {
  it("keeps five bulbs and a 12–22 s timer at level 1, then adds bulbs and crossings", () => {
    expect(bulbCount(1)).toBe(UNTANGLE_N_BASE);
    expect(bulbCount(3)).toBe(6);
    expect(bulbCount(5)).toBe(UNTANGLE_N_MAX);
    expect(untangleTimeLimit(1)).toBe(UNTANGLE_LIMIT);
    expect(UNTANGLE_LIMIT).toBeGreaterThanOrEqual(12);
    expect(UNTANGLE_LIMIT).toBeLessThanOrEqual(22);
    expect(minCrossings(3)).toBeGreaterThanOrEqual(minCrossings(1));
  });

  it("counts proper segment crossings and treats a regular loop as clear", () => {
    expect(segmentsCross({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 })).toBe(true);
    expect(segmentsCross({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })).toBe(false);
    const pentagon = homeLayout(5);
    expect(countCrossings(pentagon)).toBe(0);
    expect(lightsClear(0)).toBe(true);
    expect(nearestBulb(pentagon, pentagon[0].x, pentagon[0].y, 0.4)).toBe(0);
  });

  it("scrambles a solvable knotted layout that varies by seed", () => {
    const once = (seed: number) => scrambleLayout(5, createRng(seed), minCrossings(1));
    expect(once(4)).toEqual(once(4));
    expect(once(4)).not.toEqual(once(5));
    for (let seed = 1; seed <= 20; seed++) {
      const pts = scrambleLayout(5, createRng(seed), 3);
      expect(countCrossings(pts)).toBeGreaterThanOrEqual(1);
    }
  });

  it("reports why an untangle passed or failed", () => {
    expect(untangleWinReason(5)).toBe("You untangled all 5 lights.");
    expect(untangleFailReason(3)).toBe("Time ran out with 3 wires still crossed.");
    expect(untangleFailReason(1)).toBe("Time ran out with 1 wire still crossed.");
  });
});

describe("untangle lights task", () => {
  it("fails when the string is still knotted at the time limit", () => {
    const ctx = mockCtx(5);
    const task = createUntangleLights(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    expect(ctx.probe.untangleN).toBe(5);
    expect(ctx.probe.untangleCross).toBeGreaterThan(0);
    for (let i = 0; i < 700 && ctx.result === null; i++) task.update(1 / 30);
    expect(ctx.result).toBe("Tangled!");
    expect(ctx.reason).toMatch(/crossed/i);
    task.dispose();
  });

  function dragHome(task: ReturnType<typeof createUntangleLights>, ctx: ReturnType<typeof mockCtx>) {
    for (let n = 0; n < 12 && ctx.probe.untangleCross > 0; n++) {
      const fromX = ctx.probe.untangleNx;
      const fromY = ctx.probe.untangleNy;
      const toX = ctx.probe.untangleTx;
      const toY = ctx.probe.untangleTy;
      task.onPointer(pointer("down", fromX, fromY));
      for (let s = 1; s <= 6; s++) {
        const u = s / 6;
        task.onPointer(pointer("move", fromX + (toX - fromX) * u, fromY + (toY - fromY) * u));
      }
      task.onPointer(pointer("up", toX, toY));
    }
  }

  it("clears only after a short solved hold, not on the last drag", () => {
    const ctx = mockCtx(11);
    const task = createUntangleLights(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    expect(ctx.probe.untangleCross).toBeGreaterThan(0);
    dragHome(task, ctx);
    expect(ctx.probe.untangleCross).toBe(0);
    expect(ctx.result).toBe(null);
    const holdFrames = Math.floor(UNTANGLE_GLOW * 30) - 2;
    for (let i = 0; i < holdFrames && ctx.result === null; i++) task.update(1 / 30);
    expect(ctx.result).toBe(null);
    for (let i = 0; i < 12 && ctx.result === null; i++) task.update(1 / 30);
    expect(ctx.result).toBe("Untangled!");
    expect(ctx.reason).toBe("You untangled all 5 lights.");
    task.dispose();
  });

  it("does not time out during the solved hold", () => {
    const ctx = mockCtx(8);
    const task = createUntangleLights(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    for (let i = 0; i < Math.floor(UNTANGLE_LIMIT * 30) - 8; i++) task.update(1 / 30);
    expect(ctx.result).toBe(null);
    dragHome(task, ctx);
    expect(ctx.result).toBe(null);
    for (let i = 0; i < Math.ceil(UNTANGLE_GLOW * 30) + 4 && ctx.result === null; i++) {
      task.update(1 / 30);
    }
    expect(ctx.result).toBe("Untangled!");
    task.dispose();
  });
});
