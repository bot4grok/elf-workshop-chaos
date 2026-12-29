import type { Rng } from "../../core/random";
import { ordinal } from "../../core/results";

export const WRAP_COLORS = ["red", "green", "gold"] as const;
export type WrapColor = (typeof WRAP_COLORS)[number];

export const WRAP_NEEDED = 8;
export const WRAP_COUNT_JITTER = 1;
export const WRAP_END_X = 1.65;
export const WRAP_START_X = -1.6;
export const WRAP_BELT_BASE = 1.7;
export const WRAP_BELT_RAMP = 0.42;
export const WRAP_SPEED_JITTER = 0.06;

export const WRAP_HEX: Record<WrapColor, number> = {
  red: 0xb13228,
  green: 0x1f6b3a,
  gold: 0xd4a017,
};

export function wrapNeeded(difficulty: number): number {
  void difficulty;
  return WRAP_NEEDED;
}

export function wrapCount(difficulty: number, rng: Rng): number {
  const base = wrapNeeded(difficulty);
  return rng.int(base - WRAP_COUNT_JITTER, base + WRAP_COUNT_JITTER);
}

export function beltSpeed(difficulty: number): number {
  return WRAP_BELT_BASE + (difficulty - 1) * WRAP_BELT_RAMP;
}

export function beltPlaySpeed(difficulty: number, rng: Rng): number {
  return beltSpeed(difficulty) * rng.float(1 - WRAP_SPEED_JITTER, 1 + WRAP_SPEED_JITTER);
}

export function wrapStartX(rng: Rng): number {
  return WRAP_START_X + rng.float(0, 0.22);
}

export function wrapSpawnPause(rng: Rng): number {
  return rng.float(0, 0.16);
}

export function wrapColorSequence(count: number, rng: Rng): WrapColor[] {
  const out: WrapColor[] = [];
  const bag: WrapColor[] = [];

  function refill() {
    const next: WrapColor[] = [];
    for (const color of WRAP_COLORS) {
      next.push(color, color);
    }
    for (let i = next.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [next[i], next[j]] = [next[j], next[i]];
    }
    bag.push(...next);
  }

  while (out.length < count) {
    if (bag.length === 0) refill();
    let index = 0;
    if (out.length >= 2 && out[out.length - 1] === out[out.length - 2]) {
      const banned = out[out.length - 1];
      index = bag.findIndex((color) => color !== banned);
      if (index < 0) {
        refill();
        index = bag.findIndex((color) => color !== banned);
      }
      if (index < 0) index = 0;
    }
    const drawn = bag.splice(index, 1)[0] ?? WRAP_COLORS[0];
    out.push(drawn);
  }
  return out;
}

export function presentFellOff(x: number, endX = WRAP_END_X): boolean {
  return x >= endX;
}

export function wrapTap(present: WrapColor, tapped: WrapColor): "wrap" | "fail" {
  return present === tapped ? "wrap" : "fail";
}

export function wrapWinReason(needed: number): string {
  return `You wrapped all ${needed} presents.`;
}

export function wrapFailReason(
  wrapped: number,
  needed: number,
  kind: "fell" | "color",
): string {
  if (wrapped === 0) {
    return kind === "fell" ? "The present fell off the belt." : "Wrong ribbon color.";
  }
  if (kind === "fell") {
    return `${wrapped} of ${needed} presents wrapped, the ${ordinal(wrapped + 1)} fell off the belt.`;
  }
  return `${wrapped} of ${needed} presents wrapped. Wrong ribbon color.`;
}
