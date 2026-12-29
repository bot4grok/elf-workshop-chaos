export type PointerPhase = "down" | "move" | "up" | "cancel";

export type Gesture =
  | "tap"
  | "swipe"
  | "holdStart"
  | "holdEnd"
  | "dragStart"
  | "drag"
  | "dragEnd";

export type PointerType = PointerPhase | Gesture;

export type SwipeDirection = "left" | "right" | "up" | "down";

export type PointerInput = {
  type: PointerType;
  phase: PointerPhase;
  x: number;
  y: number;
  nx: number;
  ny: number;
  startX: number;
  startY: number;
  time: number;
  duration: number;
  vx: number;
  vy: number;
  pointerId: number;
  direction?: SwipeDirection;
  reason?: "release" | "cancel";
};

export const TAP_MAX_PX = 28;
export const SWIPE_MAX_MS = 480;

export function isTapMove(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) <= TAP_MAX_PX;
}

export function swipeDirection(dx: number, dy: number): SwipeDirection {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

export function isSwipe(dx: number, dy: number, duration: number): boolean {
  return !isTapMove(dx, dy) && duration <= SWIPE_MAX_MS;
}

type Stroke = {
  startX: number;
  startY: number;
  startT: number;
  lastX: number;
  lastY: number;
  lastT: number;
};

function pointOn(el: HTMLElement, ev: PointerEvent) {
  const r = el.getBoundingClientRect();
  const w = Math.max(r.width, 1);
  const h = Math.max(r.height, 1);
  const x = ev.clientX - r.left;
  const y = ev.clientY - r.top;
  return {
    x,
    y,
    nx: (x / w) * 2 - 1,
    ny: -((y / h) * 2 - 1),
  };
}

function readPoint(
  el: HTMLElement,
  ev: PointerEvent,
  phase: PointerPhase,
  type: PointerType,
  stroke: Stroke,
): PointerInput {
  const p = pointOn(el, ev);
  const time = ev.timeStamp;
  const dt = Math.max(time - stroke.lastT, 1);
  return {
    type,
    phase,
    x: p.x,
    y: p.y,
    nx: p.nx,
    ny: p.ny,
    startX: stroke.startX,
    startY: stroke.startY,
    time,
    duration: time - stroke.startT,
    vx: ((p.x - stroke.lastX) / dt) * 1000,
    vy: ((p.y - stroke.lastY) / dt) * 1000,
    pointerId: ev.pointerId,
  };
}

export function attachPointer(el: HTMLElement, emit: (e: PointerInput) => void): () => void {
  let activeId: number | null = null;
  let stroke: Stroke | null = null;
  let dragging = false;

  function onDown(ev: PointerEvent) {
    if (activeId !== null) return;
    activeId = ev.pointerId;
    dragging = false;
    const p = pointOn(el, ev);
    stroke = {
      startX: p.x,
      startY: p.y,
      startT: ev.timeStamp,
      lastX: p.x,
      lastY: p.y,
      lastT: ev.timeStamp,
    };
    el.setPointerCapture(ev.pointerId);
    emit(readPoint(el, ev, "down", "down", stroke));
    emit(readPoint(el, ev, "down", "holdStart", stroke));
  }

  function onMove(ev: PointerEvent) {
    if (ev.pointerId !== activeId || !stroke) return;
    const event = readPoint(el, ev, "move", "move", stroke);
    stroke.lastX = event.x;
    stroke.lastY = event.y;
    stroke.lastT = event.time;
    emit(event);
    const dx = event.x - stroke.startX;
    const dy = event.y - stroke.startY;
    if (!dragging && !isTapMove(dx, dy)) {
      dragging = true;
      emit({ ...event, type: "dragStart" });
    } else if (dragging) {
      emit({ ...event, type: "drag" });
    }
  }

  function onUp(ev: PointerEvent) {
    if (ev.pointerId !== activeId || !stroke) return;
    const up = readPoint(el, ev, "up", "up", stroke);
    emit(up);
    const dx = up.x - stroke.startX;
    const dy = up.y - stroke.startY;
    if (isTapMove(dx, dy)) {
      emit({ ...up, type: "tap" });
    } else if (isSwipe(dx, dy, up.duration)) {
      emit({ ...up, type: "swipe", direction: swipeDirection(dx, dy) });
    }
    if (dragging) emit({ ...up, type: "dragEnd", reason: "release" });
    emit({ ...up, type: "holdEnd", reason: "release" });
    activeId = null;
    stroke = null;
    dragging = false;
  }

  function onCancel(ev: PointerEvent) {
    if (ev.pointerId !== activeId || !stroke) return;
    const cancel = {
      ...readPoint(el, ev, "cancel", "cancel", stroke),
      reason: "cancel" as const,
    };
    emit(cancel);
    if (dragging) emit({ ...cancel, type: "dragEnd" });
    emit({ ...cancel, type: "holdEnd" });
    activeId = null;
    stroke = null;
    dragging = false;
  }

  function block(ev: Event) {
    ev.preventDefault();
  }

  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onCancel);
  el.addEventListener("contextmenu", block);
  document.addEventListener("gesturestart", block);

  return () => {
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onCancel);
    el.removeEventListener("contextmenu", block);
    document.removeEventListener("gesturestart", block);
  };
}
