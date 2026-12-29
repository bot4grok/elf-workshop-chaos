import type { Camera, Scene } from "three";
import type { PointerInput } from "../input/pointer";

export type SfxName = "ok" | "fail" | "drop";

export interface TaskModule {
  readonly id: string;
  readonly prompt: string;
  start(difficulty: number): void;
  update(dt: number): void;
  onPointer(e: PointerInput): void;
  dispose(): void;
}

export interface TaskContext {
  scene: Scene;
  camera: Camera;
  succeed(): void;
  fail(): void;
  playSfx(name: SfxName): void;
}

export type TaskFactory = (ctx: TaskContext) => TaskModule;
