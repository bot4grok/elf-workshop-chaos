import type { WebGLRenderer } from "three";

const FRAME_MS = 1000 / 30;
const MAX_DPR = 1.5;
const MAX_PIXELS = 1_200_000;

export function createPerformance(renderer: WebGLRenderer) {
  let hidden = document.hidden;
  let looping = false;
  let raf = 0;
  let lastStamp = 0;
  let dpr = 1;
  let onFrame: ((now: number) => void) | null = null;
  let onHidden: (() => void) | null = null;
  let onVisible: (() => void) | null = null;

  function applySize(cssWidth: number, cssHeight: number) {
    const w = Math.max(1, cssWidth);
    const h = Math.max(1, cssHeight);
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    if (w * h * dpr * dpr > MAX_PIXELS) {
      dpr = Math.sqrt(MAX_PIXELS / (w * h));
    }
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    if (hidden) return;
    if (now - lastStamp < FRAME_MS - 0.5) return;
    lastStamp = now;
    onFrame?.(now);
  }

  function startLoop() {
    if (looping) return;
    looping = true;
    lastStamp = 0;
    raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    looping = false;
    if (raf !== 0) cancelAnimationFrame(raf);
    raf = 0;
  }

  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    if (hidden) {
      stopLoop();
      onHidden?.();
    } else {
      onVisible?.();
    }
  });

  return {
    applySize,
    startLoop,
    stopLoop,
    isHidden() {
      return hidden;
    },
    isLooping() {
      return looping;
    },
    getDpr() {
      return dpr;
    },
    setOnFrame(fn: (now: number) => void) {
      onFrame = fn;
    },
    setVisibilityHandlers(hiddenFn: () => void, visibleFn: () => void) {
      onHidden = hiddenFn;
      onVisible = visibleFn;
    },
  };
}
