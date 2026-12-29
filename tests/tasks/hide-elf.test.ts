import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../../src/core/random";
import { createHideElf } from "../../src/tasks/hide-elf";
import {
  HIDE_LIMIT,
  caughtMoving,
  elfSpeed,
  hideFailReason,
  hideLayout,
  hideTimedOut,
  hideTimeLimit,
  hideWinReason,
  jarOnSneakPath,
  holdOnElf,
  nextSantaPhase,
  reachedJar,
  santaAwayFor,
  santaLooking,
  santaLookFor,
  santaWarnFor,
} from "../../src/tasks/hide-elf/rules";
import type { PlayProbe, TaskContext } from "../../src/tasks/types";
import type { PointerInput } from "../../src/input/pointer";

function hold(type: "holdStart" | "holdEnd", nx = 0, ny = 0): PointerInput {
  return {
    type,
    phase: type === "holdStart" ? "down" : "up",
    x: 195,
    y: 500,
    nx,
    ny,
    startX: 195,
    startY: 500,
    time: 40,
    duration: type === "holdStart" ? 0 : 400,
    vx: 0,
    vy: 0,
    pointerId: 1,
    reason: type === "holdEnd" ? "release" : undefined,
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

function play(ctx: ReturnType<typeof mockCtx>, freezeOnLook: boolean, seconds: number) {
  const task = createHideElf(ctx);
  task.reframe?.(390 / 844);
  task.start(1);
  let t = 0;
  const dt = 1 / 30;
  while (ctx.result === null && t < seconds) {
    if (freezeOnLook) {
      const danger = ctx.probe.hideLook === 1 || ctx.probe.hideWarn === 1;
      if (danger && ctx.probe.hideHeld === 0) {
        task.onPointer(hold("holdStart", ctx.probe.hideNx, ctx.probe.hideNy));
      }
      if (!danger && ctx.probe.hideHeld === 1) {
        task.onPointer(hold("holdEnd", ctx.probe.hideNx, ctx.probe.hideNy));
      }
    }
    task.update(dt);
    t += dt;
  }
  return { task, t };
}

describe("hide elf rules", () => {
  it("keeps a 12–22 s window at level 1 and speeds the elf later", () => {
    expect(hideTimeLimit(1)).toBe(HIDE_LIMIT);
    expect(HIDE_LIMIT).toBeGreaterThanOrEqual(12);
    expect(HIDE_LIMIT).toBeLessThanOrEqual(22);
    expect(elfSpeed(3)).toBeGreaterThan(elfSpeed(1));
    const rng = createRng(4);
    expect(santaWarnFor(3, rng)).toBeLessThan(santaWarnFor(1, createRng(4)));
    expect(santaLookFor(3, createRng(4))).toBeLessThan(santaLookFor(1, createRng(4)));
    expect(santaAwayFor(3, createRng(4))).toBeLessThan(santaAwayFor(1, createRng(4)));
  });

  it("varies Santa's patrol from run to run and replays a seed", () => {
    const once = (seed: number) => {
      const rng = createRng(seed);
      return [santaAwayFor(1, rng), santaWarnFor(1, rng), santaLookFor(1, rng)];
    };
    expect(once(9)).toEqual(once(9));
    expect(once(9)).not.toEqual(once(10));
    const times = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) times.add(once(seed).map((n) => n.toFixed(3)).join(","));
    expect(times.size).toBeGreaterThan(8);
  });

  it("catches a moving elf only while Santa is looking", () => {
    expect(santaLooking("look")).toBe(true);
    expect(santaLooking("away")).toBe(false);
    expect(caughtMoving(true, false)).toBe(true);
    expect(caughtMoving(true, true)).toBe(false);
    expect(caughtMoving(false, false)).toBe(false);
    expect(jarOnSneakPath(-1.2, 0.4, 1.1)).toBe(true);
    expect(jarOnSneakPath(-1.2, 1.2, 0.4)).toBe(false);
    expect(reachedJar(0.3, 0.4)).toBe(true);
    expect(reachedJar(0.0, 0.4)).toBe(false);
    expect(hideTimedOut(22, 22)).toBe(true);
    expect(nextSantaPhase("away")).toBe("warn");
    expect(nextSantaPhase("warn")).toBe("look");
    expect(nextSantaPhase("look")).toBe("away");
    expect(holdOnElf(0, 0, 0, 0)).toBe(true);
    expect(holdOnElf(2, 2, 0, 0)).toBe(false);
  });

  it("puts the jar on the sneak path before Santa every run", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const layout = hideLayout(createRng(seed));
      expect(jarOnSneakPath(layout.elfX, layout.jarX, layout.santaX)).toBe(true);
      expect(layout.elfX).toBeLessThan(layout.jarX);
      expect(layout.jarX).toBeLessThan(layout.santaX);
    }
  });

  it("reports why a sneak passed or failed", () => {
    expect(hideWinReason()).toBe("The elf reached the cookie jar.");
    expect(hideFailReason("caught")).toBe("Santa caught the elf moving.");
    expect(hideFailReason("time")).toBe("Time ran out.");
  });
});

describe("hide elf task", () => {
  it("fails when the elf keeps walking while Santa looks", () => {
    const ctx = mockCtx(5);
    const { task } = play(ctx, false, 8);
    expect(ctx.result).toBe("Caught!");
    expect(ctx.reason).toBe("Santa caught the elf moving.");
    task.dispose();
  });

  it("fails when the elf stays frozen until time runs out", () => {
    const ctx = mockCtx(7);
    const task = createHideElf(ctx);
    task.reframe?.(390 / 844);
    task.start(1);
    task.onPointer(hold("holdStart", ctx.probe.hideNx, ctx.probe.hideNy));
    for (let i = 0; i < 800 && ctx.result === null; i++) task.update(1 / 30);
    expect(ctx.result).toBe("Too slow!");
    expect(ctx.reason).toBe("Time ran out.");
    task.dispose();
  });

  it("clears when the elf is frozen on looks and walks to the jar", () => {
    const ctx = mockCtx(11);
    const layout = hideLayout(createRng(11));
    const { task, t } = play(ctx, true, 24);
    expect(ctx.probe.hideJarX).toBeCloseTo(layout.jarX);
    expect(ctx.probe.hideJarX).toBeGreaterThan(layout.elfX);
    expect(ctx.probe.hideJarX).toBeLessThan(layout.santaX);
    expect(ctx.result).toBe("Hidden!");
    expect(ctx.reason).toBe("The elf reached the cookie jar.");
    expect(t).toBeGreaterThanOrEqual(12);
    expect(t).toBeLessThanOrEqual(22);
    task.dispose();
  });
});
