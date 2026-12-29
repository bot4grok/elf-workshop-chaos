import { Scene, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { pickTask, tasks } from "../src/core/registry";
import type { TaskContext } from "../src/tasks/types";

function mockCtx(scene: Scene): TaskContext & { result: string | null } {
  const ctx = {
    scene,
    camera: new PerspectiveCamera(),
    result: null as string | null,
    succeed() {
      ctx.result = "success";
    },
    fail() {
      ctx.result = "fail";
    },
    playSfx() {},
  };
  return ctx;
}

describe("task registry", () => {
  it("holds at least one task factory so the shell can start a run", () => {
    expect(tasks.length).toBeGreaterThan(0);
  });

  it("lets a registered task be created without the shell knowing its type", () => {
    const scene = new Scene();
    const ctx = mockCtx(scene);
    const task = pickTask(0)(ctx);
    expect(task.id).toBeTruthy();
    expect(task.prompt).toBeTruthy();
    const before = scene.children.length;
    task.start(1);
    expect(scene.children.length).toBeGreaterThan(before);
    task.dispose();
    expect(scene.children.length).toBe(before);
  });

  it("reports success once when the stub is tapped", () => {
    const scene = new Scene();
    const ctx = mockCtx(scene);
    const task = pickTask(0)(ctx);
    task.start(1);
    task.onPointer({ phase: "down", x: 0, y: 0, nx: 0, ny: 0, pointerId: 1 });
    task.onPointer({ phase: "down", x: 0, y: 0, nx: 0, ny: 0, pointerId: 1 });
    expect(ctx.result).toBe("success");
    task.dispose();
  });
});
