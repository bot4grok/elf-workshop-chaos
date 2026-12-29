import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { createSfx } from "../audio/sfx";
import type { PointerInput } from "../input/pointer";
import { titleAim } from "../render/aim";
import { loadHighScore, saveHighScore } from "../save/highscore";
import type { PlayProbe, TaskModule } from "../tasks/types";
import type { createOverlay } from "../ui/overlay";
import type { createPerformance } from "../render/performance";
import { createTaskDealer, tasks } from "./registry";
import { createFsm } from "./fsm";
import { addClear } from "./scoring";
import { createTutorialLog, pointerVerb } from "./tutorials";

const INTRO_MS = 1100;

type Overlay = ReturnType<typeof createOverlay>;
type Performance = ReturnType<typeof createPerformance>;

export function createShell(opts: {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  overlay: Overlay;
  perf: Performance;
  onRendered?: () => void;
}) {
  const { renderer, scene, camera, overlay, perf } = opts;
  const fsm = createFsm();
  const sfx = createSfx();
  const dealer = createTaskDealer();
  const tutorials = createTutorialLog();
  const probe: PlayProbe = {
    taskId: null,
    wrapColor: null,
    cookiePath: null,
    snowX: 0,
    snowLimit: 0.4,
  };
  let task: TaskModule | null = null;
  let lives = 3;
  let speedLevel = 1;
  let score = 0;
  let completedInRound = 0;
  let ended = false;
  let lastTime = 0;
  let introTimer = 0;
  let aspect = 1;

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
    probe.taskId = null;
  }

  function applyFrame() {
    const state = fsm.getState();
    if (state === "title" || state === "gameOver") titleAim(camera, aspect);
    else task?.reframe?.(aspect);
  }

  function beginIntro() {
    ended = false;
    disposeTask();
    const factory = dealer.next();
    task = factory({
      scene,
      camera,
      succeed: () => endTask(true),
      fail: () => endTask(false),
      playSfx: (name) => sfx.play(name),
      controls: overlay.controls,
      probe,
    });
    task.start(speedLevel);
    applyFrame();
    render();
    if (tutorials.appearance(factory.id) === "tutorial") {
      fsm.send({ type: "SHOW_TUTORIAL" });
      overlay.showTutorial(
        task.prompt,
        factory.tutorial.body(pointerVerb()),
        factory.tutorial.illustration,
      );
      render();
      return;
    }
    overlay.showIntro(task.prompt);
    introTimer = window.setTimeout(() => {
      introTimer = 0;
      if (fsm.getState() !== "taskIntro") return;
      fsm.send({ type: "INTRO_DONE" });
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
    completedInRound += 1;
    if (completedInRound >= tasks.length) {
      speedLevel += 1;
      completedInRound = 0;
    }
    disposeTask();
    fsm.send({ type: "TASK_ENDED" });
    overlay.showResult(success, score);
    render();
  }

  function goTitle() {
    clearIntroTimer();
    disposeTask();
    titleAim(camera, aspect);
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
      completedInRound = 0;
      tutorials.reset();
      fsm.send({ type: "START" });
      beginIntro();
    },
    confirmTutorial() {
      if (fsm.getState() !== "tutorial") return;
      tutorials.dismiss();
      fsm.send({ type: "TUTORIAL_DONE" });
      overlay.showPlaying(lives, score);
      lastTime = 0;
      perf.startLoop();
    },
    pause() {
      if (fsm.getState() !== "playing") return;
      perf.stopLoop();
      fsm.send({ type: "PAUSE" });
      overlay.showPaused();
      render();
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
        sfx.play("over");
        fsm.send({ type: "GAME_OVER" });
        titleAim(camera, aspect);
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
    reframe(nextAspect: number) {
      aspect = nextAspect;
      applyFrame();
    },
    requestRender() {
      if (!perf.isLooping()) render();
    },
    getState() {
      return fsm.getState();
    },
    getProbe() {
      return probe;
    },
  };
}
