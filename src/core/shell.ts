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
import { createRng, freshSeed, type Rng } from "./random";
import {
  RESULT_HOLD_MS,
  buildResultView,
  isNewBest,
  type TaskVerdict,
} from "./results";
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
  seed?: number | null;
  onRendered?: () => void;
}) {
  const { renderer, scene, camera, overlay, perf } = opts;
  const fsm = createFsm();
  const sfx = createSfx();
  let rng: Rng = createRng(1);
  let dealer = createTaskDealer(() => rng.next());
  const tutorials = createTutorialLog();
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
    seed: null,
  };
  let task: TaskModule | null = null;
  let lives = 3;
  let speedLevel = 1;
  let score = 0;
  let completedInRound = 0;
  let tasksCleared = 0;
  let peakSpeed = 1;
  let ended = false;
  let lastTime = 0;
  let introTimer = 0;
  let resultTimer = 0;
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

  function clearResultTimer() {
    if (resultTimer !== 0) {
      window.clearTimeout(resultTimer);
      resultTimer = 0;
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
      rng,
      succeed: (headline, reason) => endTask({ ok: true, headline, reason }),
      fail: (headline, reason) => endTask({ ok: false, headline, reason }),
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

  function endTask(verdict: TaskVerdict) {
    if (ended || fsm.getState() !== "playing") return;
    ended = true;
    perf.stopLoop();
    const playedSpeed = speedLevel;
    if (verdict.ok) {
      score = addClear(score, playedSpeed);
      tasksCleared += 1;
    } else {
      lives -= 1;
    }
    completedInRound += 1;
    let speedUp = false;
    if (completedInRound >= tasks.length) {
      speedLevel += 1;
      completedInRound = 0;
      speedUp = true;
    }
    peakSpeed = Math.max(peakSpeed, playedSpeed, speedLevel);
    disposeTask();
    fsm.send({ type: "TASK_ENDED" });
    overlay.showResult(
      buildResultView({
        verdict,
        playedSpeed,
        lives,
        displaySpeed: speedLevel,
        speedUp,
      }),
    );
    render();
    resultTimer = window.setTimeout(() => {
      resultTimer = 0;
      continueFromResult();
    }, RESULT_HOLD_MS);
  }

  function continueFromResult() {
    if (fsm.getState() !== "result") return;
    clearResultTimer();
    if (lives <= 0) {
      const previous = loadHighScore();
      const best = saveHighScore(score);
      sfx.play("over");
      fsm.send({ type: "GAME_OVER" });
      titleAim(camera, aspect);
      overlay.showGameOver({
        score,
        best,
        newBest: isNewBest(score, previous),
        tasksCleared,
        peakSpeed,
      });
      render();
      return;
    }
    fsm.send({ type: "NEXT" });
    beginIntro();
  }

  function goTitle() {
    clearIntroTimer();
    clearResultTimer();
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
      tasksCleared = 0;
      peakSpeed = 1;
      rng = createRng(opts.seed ?? freshSeed());
      dealer = createTaskDealer(() => rng.next());
      probe.seed = rng.seed;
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
      continueFromResult();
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
