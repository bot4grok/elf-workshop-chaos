export type PointerVerb = "tap" | "click";

export type TaskTutorial = {
  body(verb: PointerVerb): string;
  illustration: string;
};

export function pointerVerb(): PointerVerb {
  if (typeof window === "undefined") return "click";
  try {
    return window.matchMedia("(pointer: coarse)").matches ? "tap" : "click";
  } catch {
    return "click";
  }
}

export function createTutorialLog() {
  const seen = new Set<string>();
  let holding = false;

  return {
    reset() {
      seen.clear();
      holding = false;
    },
    appearance(id: string): "tutorial" | "intro" {
      if (seen.has(id)) {
        holding = false;
        return "intro";
      }
      seen.add(id);
      holding = true;
      return "tutorial";
    },
    dismiss() {
      holding = false;
    },
    timerRuns() {
      return !holding;
    },
  };
}
