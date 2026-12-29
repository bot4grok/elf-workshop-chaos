import type { Rng } from "../../core/random";

export const SORT_NEEDED = 5;
export const SORT_NEEDED_MAX = 6;
export const SORT_SPEED_BASE = 0.48;
export const SORT_SPEED_RAMP = 0.08;
export const SORT_GAP_BASE = 2.7;
export const SORT_GAP_RAMP = 0.28;
export const SORT_GAP_MIN = 1.15;
export const SORT_START_Y = 2.58;
export const SORT_END_Y = 0.62;
export const SORT_SPEED_JITTER = 0.08;
export const SORT_SEND_MS = 0.5;

export type SortKind = "nice" | "naughty";
export type SortColor = "red" | "green" | "gold";

export const SORT_HEX: Record<SortColor, number> = {
  red: 0xb13228,
  green: 0x1f6b3a,
  gold: 0xd4a017,
};

export type SortSpawn = {
  kind: SortKind;
  color: SortColor;
  speed: number;
};

export function sortNeeded(difficulty: number): number {
  return Math.min(SORT_NEEDED_MAX, SORT_NEEDED + (difficulty >= 3 ? 1 : 0));
}

export function sortSpeed(difficulty: number): number {
  return SORT_SPEED_BASE + (difficulty - 1) * SORT_SPEED_RAMP;
}

export function sortGap(difficulty: number): number {
  return Math.max(SORT_GAP_MIN, SORT_GAP_BASE - (difficulty - 1) * SORT_GAP_RAMP);
}

export function sortFellOff(y: number): boolean {
  return y <= SORT_END_Y;
}

export function sortSwipe(
  kind: SortKind,
  direction: "left" | "right" | "up" | "down" | undefined,
): "ok" | "fail" | "ignore" {
  if (direction !== "left" && direction !== "right") return "ignore";
  if (kind === "nice") return direction === "left" ? "ok" : "fail";
  return direction === "right" ? "ok" : "fail";
}

export function sortPlan(needed: number, rng: Rng): SortKind[] {
  const naughty = rng.int(1, Math.max(1, needed - 1));
  const plan: SortKind[] = [];
  for (let i = 0; i < needed; i++) plan.push(i < naughty ? "naughty" : "nice");
  for (let i = plan.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [plan[i], plan[j]] = [plan[j], plan[i]];
  }
  return plan;
}

export function sortSpawn(kind: SortKind, difficulty: number, rng: Rng): SortSpawn {
  return {
    kind,
    color: rng.pick(["red", "green", "gold"] as const),
    speed: sortSpeed(difficulty) * rng.float(1 - SORT_SPEED_JITTER, 1 + SORT_SPEED_JITTER),
  };
}

export function sortWinReason(needed: number): string {
  return `You sorted all ${needed} presents.`;
}

export function sortFailReason(
  sorted: number,
  needed: number,
  kind: "sack" | "fell",
): string {
  if (sorted === 0 && kind === "fell") return "A present slid off the chute.";
  if (sorted === 0) return "A present went in the wrong sack.";
  if (kind === "fell") {
    return `${sorted} of ${needed} sorted, then a present slid off the chute.`;
  }
  return `${sorted} of ${needed} sorted, then a present went in the wrong sack.`;
}
