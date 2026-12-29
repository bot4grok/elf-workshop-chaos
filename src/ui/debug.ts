import type { WebGLRenderer } from "three";
import type { PlayProbe } from "../tasks/types";
import type { GameState } from "../core/fsm";

export function mountDebugOverlay(
  renderer: WebGLRenderer,
  getDpr: () => number,
  getPlay?: () => PlayProbe & { state: GameState },
) {
  const el = document.createElement("div");
  el.id = "debug";
  document.body.append(el);

  let frames = 0;
  let fps = 0;
  let frameMs = 0;
  let last = performance.now();
  let fpsWindow = last;

  function paint() {
    const info = renderer.info;
    const play = getPlay?.();
    const stats = {
      fps,
      frameMs,
      dpr: getDpr(),
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      state: play?.state ?? null,
      taskId: play?.taskId ?? null,
      wrapColor: play?.wrapColor ?? null,
      wrapPlan: play?.wrapPlan ?? null,
      cookiePath: play?.cookiePath ?? null,
      cookieShape: play?.cookieShape ?? null,
      snowX: play?.snowX ?? 0,
      snowLimit: play?.snowLimit ?? 0,
      santaX: play?.santaX ?? 0,
      chimneyX: play?.chimneyX ?? 0,
      chimneyOpen: play?.chimneyOpen ?? 0,
      popNx: play?.popNx ?? 0,
      popNy: play?.popNy ?? 0,
      popPopped: play?.popPopped ?? 0,
      popHits: play?.popHits ?? 0,
      popLive: play?.popLive ?? 0,
      sortNx: play?.sortNx ?? 0,
      sortNy: play?.sortNy ?? 0,
      sortSorted: play?.sortSorted ?? 0,
      sortLive: play?.sortLive ?? 0,
      sortKind: play?.sortKind ?? null,
      feedNx: play?.feedNx ?? 0,
      feedNy: play?.feedNy ?? 0,
      feedFed: play?.feedFed ?? 0,
      feedMisses: play?.feedMisses ?? 0,
      feedMouth: play?.feedMouth ?? 0,
      feedReady: play?.feedReady ?? 0,
      hideHeld: play?.hideHeld ?? 0,
      hideLook: play?.hideLook ?? 0,
      hideWarn: play?.hideWarn ?? 0,
      hideElfX: play?.hideElfX ?? 0,
      hideJarX: play?.hideJarX ?? 0,
      hideNx: play?.hideNx ?? 0,
      hideNy: play?.hideNy ?? 0,
      untangleCross: play?.untangleCross ?? 0,
      untangleN: play?.untangleN ?? 0,
      untangleHeld: play?.untangleHeld ?? 0,
      untangleNx: play?.untangleNx ?? 0,
      untangleNy: play?.untangleNy ?? 0,
      untangleTx: play?.untangleTx ?? 0,
      untangleTy: play?.untangleTy ?? 0,
      seed: play?.seed ?? null,
    };
    window.__ELF_STATS__ = stats;
    el.textContent =
      `FPS ${stats.fps.toFixed(0)}\n` +
      `${stats.frameMs.toFixed(1)} ms\n` +
      `DPR ${stats.dpr.toFixed(2)}\n` +
      `draws ${stats.calls}\n` +
      `tris ${stats.triangles}\n` +
      `geo ${stats.geometries} tex ${stats.textures}\n` +
      `${stats.state ?? "-"} ${stats.taskId ?? ""}`;
  }

  return {
    onRendered() {
      const now = performance.now();
      frameMs = now - last;
      last = now;
      frames += 1;
      if (now - fpsWindow >= 500) {
        fps = (frames * 1000) / (now - fpsWindow);
        frames = 0;
        fpsWindow = now;
      }
      paint();
    },
    paint,
  };
}
