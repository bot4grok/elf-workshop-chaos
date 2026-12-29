export const WRAP_COLORS = ["red", "green", "gold"] as const;
export type WrapColor = (typeof WRAP_COLORS)[number];

export const WRAP_NEEDED = 3;
export const WRAP_END_X = 1.65;
export const WRAP_START_X = -1.6;

export const WRAP_HEX: Record<WrapColor, number> = {
  red: 0xb13228,
  green: 0x1f6b3a,
  gold: 0xd4a017,
};

export function beltSpeed(difficulty: number): number {
  return 1.7 + (difficulty - 1) * 0.42;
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
