import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/random";
import { tasks } from "../src/core/registry";
import { createStubTask } from "../src/tasks/stub";
import type { PlayProbe, TaskContext } from "../src/tasks/types";

function mockCtx(scene: Scene): TaskContext & { result: string | null } {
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
    scene,
    camera: new PerspectiveCamera(),
    rng: createRng(1),
    result: null as string | null,
    succeed() {
      ctx.result = "success";
    },
    fail() {
      ctx.result = "fail";
    },
    playSfx() {},
    controls: null,
    probe,
  };
  return ctx;
}

describe("task registry", () => {
  it("registers the live tasks including Chimney!, Pop!, Sort!, Feed!, Hide!, and Untangle!", () => {
    expect(tasks.map((t) => t.id).sort()).toEqual([
      "chimney-drop",
      "cookie-cutter",
      "feed-rudolph",
      "hide-elf",
      "present-sort",
      "snowman-stacker",
      "untangle-lights",
      "window-pop",
      "wrap-it",
    ]);
  });

  it("requires each factory to carry its own tutorial", () => {
    for (const factory of [...tasks, createStubTask]) {
      expect(factory.tutorial.body("click")).toBeTruthy();
      expect(factory.tutorial.illustration).toContain("<svg");
    }
  });

  it("lets a registered task be created without the shell knowing its type", () => {
    const scene = new Scene();
    const ctx = mockCtx(scene);
    const task = tasks[0](ctx);
    expect(task.id).toBeTruthy();
    expect(task.prompt).toBeTruthy();
    const before = scene.children.length;
    task.start(1);
    expect(scene.children.length).toBeGreaterThan(before);
    task.dispose();
    expect(scene.children.length).toBe(before);
  });

  it("keeps a stub only as a fourth-task proof, not in the live list", () => {
    expect(tasks.some((t) => t.id === "stub")).toBe(false);
    const extra = [...tasks, createStubTask];
    const scene = new Scene();
    const ctx = mockCtx(scene);
    const task = extra[extra.length - 1](ctx);
    expect(task.id).toBe("stub");
    task.start(1);
    task.onPointer({
      type: "down",
      phase: "down",
      x: 0,
      y: 0,
      nx: 0,
      ny: 0,
      startX: 0,
      startY: 0,
      time: 0,
      duration: 0,
      vx: 0,
      vy: 0,
      pointerId: 1,
    });
    expect(ctx.result).toBe("success");
    task.dispose();
  });
});
