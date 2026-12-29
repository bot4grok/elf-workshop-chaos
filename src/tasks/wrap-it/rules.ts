import { ordinal } from "../../core/results";

export const WRAP_COLORS = ["red", "green", "gold"] as const;
export type WrapColor = (typeof WRAP_COLORS)[number];

export const WRAP_NEEDED = 8;
export const WRAP_END_X = 1.65;
export const WRAP_START_X = -1.6;
export const WRAP_BELT_BASE = 1.7;
export const WRAP_BELT_RAMP = 0.42;

export const WRAP_HEX: Record<WrapColor, number> = {
  red: 0xb13228,
  green: 0x1f6b3a,
  gold: 0xd4a017,
};

export function wrapNeeded(difficulty: number): number {
  void difficulty;
  return WRAP_NEEDED;
}

export function beltSpeed(difficulty: number): number {
  return WRAP_BELT_BASE + (difficulty - 1) * WRAP_BELT_RAMP;
}

export function presentFellOff(x: number, endX = WRAP_END_X): boolean {
  return x >= endX;
}

export function wrapTap(present: WrapColor, tapped: WrapColor): "wrap" | "fail" {
  return present === tapped ? "wrap" : "fail";
}

export function nextColor(index: number): WrapColor {
  return WRAP_COLORS[index % WRAP_COLORS.length];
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
