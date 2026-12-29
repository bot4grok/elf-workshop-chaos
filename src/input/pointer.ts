export type PointerPhase = "down" | "move" | "up" | "cancel";

export type PointerInput = {
  phase: PointerPhase;
  x: number;
  y: number;
  nx: number;
  ny: number;
  pointerId: number;
};

function readPoint(el: HTMLElement, ev: PointerEvent, phase: PointerPhase): PointerInput {
  const r = el.getBoundingClientRect();
  const w = Math.max(r.width, 1);
  const h = Math.max(r.height, 1);
  const x = ev.clientX - r.left;
  const y = ev.clientY - r.top;
  return {
    phase,
    x,
    y,
    nx: (x / w) * 2 - 1,
    ny: -((y / h) * 2 - 1),
    pointerId: ev.pointerId,
  };
}

export function attachPointer(el: HTMLElement, emit: (e: PointerInput) => void): () => void {
  let activeId: number | null = null;

  function onDown(ev: PointerEvent) {
    if (activeId !== null) return;
    activeId = ev.pointerId;
    el.setPointerCapture(ev.pointerId);
    emit(readPoint(el, ev, "down"));
  }

  function onMove(ev: PointerEvent) {
    if (ev.pointerId !== activeId) return;
    emit(readPoint(el, ev, "move"));
  }

  function onUp(ev: PointerEvent) {
    if (ev.pointerId !== activeId) return;
    activeId = null;
    emit(readPoint(el, ev, "up"));
  }

  function onCancel(ev: PointerEvent) {
    if (ev.pointerId !== activeId) return;
    activeId = null;
    emit(readPoint(el, ev, "cancel"));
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
