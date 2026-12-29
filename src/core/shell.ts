import type { Camera, Scene, WebGLRenderer } from "three";
import { createSfx } from "../audio/sfx";
import type { PointerInput } from "../input/pointer";
import type { TaskModule } from "../tasks/types";
import { pickTask } from "./registry";
import { createFsm } from "./fsm";
import { addClear } from "./scoring";
import { loadHighScore, saveHighScore } from "../save/highscore";
import type { createOverlay } from "../ui/overlay";
import type { createPerformance } from "../render/performance";

const INTRO_MS = 1100;

type Overlay = ReturnType<typeof createOverlay>;
type Performance = ReturnType<typeof createPerformance>;

export function createShell(opts: {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: Camera;
  overlay: Overlay;
  perf: Performance;
  onRendered?: () => void;
}) {
  const { renderer, scene, camera, overlay, perf } = opts;
  const fsm = createFsm();
  const sfx = createSfx();
  let task: TaskModule | null = null;
  let lives = 3;
  let speedLevel = 1;
  let score = 0;
  let ended = false;
  let lastTime = 0;
  let introTimer = 0;

  function render() {
    renderer.render(scene, camera);
    opts.onRendered?.();
  }

  function clearIntroTimer() {
    if (introTimer !== 0) {
      window.clearTimeout(introTimer);
      introTimer = 0;
    }
  }

  function disposeTask() {
    task?.dispose();
    task = null;
  }

  function beginIntro() {
    ended = false;
    disposeTask();
    const factory = pickTask(0);
    task = factory({
      scene,
      camera,
      succeed: () => endTask(true),
      fail: () => endTask(false),
      playSfx: (name) => sfx.play(name),
    });
    overlay.showIntro(task.prompt);
    render();
    introTimer = window.setTimeout(() => {
      introTimer = 0;
      if (fsm.getState() !== "taskIntro") return;
      fsm.send({ type: "INTRO_DONE" });
      task?.start(speedLevel);
      overlay.showPlaying(lives, score);
      lastTime = 0;
      perf.startLoop();
    }, INTRO_MS);
  }

  function endTask(success: boolean) {
    if (ended || fsm.getState() !== "playing") return;
    ended = true;
    perf.stopLoop();
    if (success) score = addClear(score, speedLevel);
    else lives -= 1;
    disposeTask();
    fsm.send({ type: "TASK_ENDED" });
    overlay.showResult(success, score);
    render();
  }

  function goTitle() {
    clearIntroTimer();
    disposeTask();
    overlay.showTitle(loadHighScore());
    render();
  }

  perf.setOnFrame((now) => {
    const dt = lastTime === 0 ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (fsm.getState() === "playing") task?.update(dt);
    render();
  });

  perf.setVisibilityHandlers(
    () => {
      sfx.suspend();
      if (fsm.getState() === "playing") {
        fsm.send({ type: "PAUSE" });
        overlay.showPaused();
        render();
      }
    },
    () => {},
  );

  return {
    boot() {
      goTitle();
    },
    start() {
      if (fsm.getState() !== "title") return;
      sfx.unlock();
      lives = 3;
      speedLevel = 1;
      score = 0;
      fsm.send({ type: "START" });
      beginIntro();
    },
    resume() {
      if (fsm.getState() !== "paused") return;
      sfx.unlock();
      fsm.send({ type: "RESUME" });
      overlay.showPlaying(lives, score);
      lastTime = 0;
      perf.startLoop();
    },
    continueResult() {
      if (fsm.getState() !== "result") return;
      if (lives <= 0) {
        const best = saveHighScore(score);
        fsm.send({ type: "GAME_OVER" });
        overlay.showGameOver(score, best);
        render();
        return;
      }
      fsm.send({ type: "NEXT" });
      beginIntro();
    },
    restart() {
      if (fsm.getState() !== "gameOver") return;
      fsm.send({ type: "RESTART" });
      goTitle();
    },
    onPointer(e: PointerInput) {
      if (fsm.getState() === "playing") task?.onPointer(e);
    },
    requestRender() {
      if (!perf.isLooping()) render();
    },
    getState() {
      return fsm.getState();
    },
  };
}
