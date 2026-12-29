import type { Camera, Scene } from "three";
import type { Rng } from "../core/random";
import type { TaskTutorial } from "../core/tutorials";
import type { PointerInput } from "../input/pointer";

export type SfxName = "ok" | "fail" | "drop" | "over";

export type PlayProbe = {
  taskId: string | null;
  wrapColor: string | null;
  wrapPlan: string[] | null;
  cookiePath: { x: number; y: number }[] | null;
  cookieShape: string | null;
  snowX: number;
  snowLimit: number;
  santaX: number;
  chimneyX: number;
  chimneyOpen: number;
  popNx: number;
  popNy: number;
  popPopped: number;
  popHits: number;
  popLive: number;
  sortNx: number;
  sortNy: number;
  sortSorted: number;
  sortLive: number;
  sortKind: string | null;
  feedNx: number;
  feedNy: number;
  feedFed: number;
  feedMisses: number;
  feedMouth: number;
  feedReady: number;
  hideHeld: number;
  hideLook: number;
  hideWarn: number;
  hideElfX: number;
  hideJarX: number;
  hideNx: number;
  hideNy: number;
  untangleCross: number;
  untangleN: number;
  untangleHeld: number;
  untangleNx: number;
  untangleNy: number;
  untangleTx: number;
  untangleTy: number;
  seed: number | null;
};

export interface TaskModule {
  readonly id: string;
  readonly prompt: string;
  start(difficulty: number): void;
  update(dt: number): void;
  onPointer(e: PointerInput): void;
  reframe?(aspect: number): void;
  dispose(): void;
}

export interface TaskContext {
  scene: Scene;
  camera: Camera;
  rng: Rng;
  succeed(headline: string, reason: string): void;
  fail(headline: string, reason: string): void;
  playSfx(name: SfxName): void;
  controls: HTMLElement | null;
  probe: PlayProbe;
}

export type TaskFactory = ((ctx: TaskContext) => TaskModule) & {
  id: string;
  tutorial: TaskTutorial;
};
