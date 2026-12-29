import { Scene } from "three";
import { parseSeedParam } from "./core/random";
import { createShell } from "./core/shell";
import { attachPointer } from "./input/pointer";
import { createPerformance } from "./render/performance";
import { createRenderer } from "./render/renderer";
import { createWorkshop } from "./render/workshop";
import { createOverlay } from "./ui/overlay";

const canvas = document.querySelector("#game") as HTMLCanvasElement;
const overlayRoot = document.querySelector("#overlay") as HTMLElement;
const query = new URLSearchParams(location.search);
const debugOn = query.has("debug");
const seed = parseSeedParam(location.search);

const renderer = createRenderer(canvas);
const scene = new Scene();
const { camera } = createWorkshop(scene);
const perf = createPerformance(renderer);

let onRendered: (() => void) | undefined;
let paintDebug: (() => void) | undefined;

let shell: ReturnType<typeof createShell>;
const overlay = createOverlay(overlayRoot, {
  onStart: () => shell.start(),
  onGo: () => shell.confirmTutorial(),
  onPause: () => shell.pause(),
  onResume: () => shell.resume(),
  onContinue: () => shell.continueResult(),
  onRestart: () => shell.restart(),
});

shell = createShell({
  renderer,
  scene,
  camera,
  overlay,
  perf,
  seed,
  onRendered: () => onRendered?.(),
});

function layout() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  perf.applySize(w, h);
  const aspect = w / Math.max(h, 1);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  shell.reframe(aspect);
  shell.requestRender();
  paintDebug?.();
}

attachPointer(canvas, (e) => shell.onPointer(e));
window.addEventListener("resize", layout);
window.visualViewport?.addEventListener("resize", layout);

layout();
shell.boot();

if (debugOn) {
  void import("./ui/debug").then(({ mountDebugOverlay }) => {
    const debug = mountDebugOverlay(renderer, () => perf.getDpr(), () => ({
      state: shell.getState(),
      ...shell.getProbe(),
    }));
    onRendered = () => debug.onRendered();
    paintDebug = () => debug.paint();
    debug.paint();
  });
}
