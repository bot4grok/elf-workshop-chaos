import type { Rng } from "../../core/random";

export const FEED_NEEDED = 4;
export const FEED_MISS_LIMIT = 2;
export const FEED_GRAVITY = 9.2;
export const FEED_MOUTH_Y = 1.48;
export const FEED_NOSE_Y = 1.68;
export const FEED_START_Y = 0.52;
export const FEED_OPEN_BASE = 1.2;
export const FEED_OPEN_RAMP = 0.12;
export const FEED_CLOSED_BASE = 1.85;
export const FEED_CLOSED_RAMP = 0.16;
export const FEED_MOUTH_R_BASE = 0.28;
export const FEED_MOUTH_R_RAMP = 0.025;
export const FEED_MOUTH_R_MIN = 0.16;
export const FEED_NOSE_R = 0.18;

export type FeedHit = "mouth" | "nose" | "closed" | "wide";

export function feedNeeded(difficulty: number): number {
  void difficulty;
  return FEED_NEEDED;
}

export function feedMissLimit(difficulty: number): number {
  void difficulty;
  return FEED_MISS_LIMIT;
}

export function mouthOpenFor(difficulty: number): number {
  return Math.max(0.55, FEED_OPEN_BASE - (difficulty - 1) * FEED_OPEN_RAMP);
}

export function mouthClosedFor(difficulty: number): number {
  return Math.max(0.7, FEED_CLOSED_BASE - (difficulty - 1) * FEED_CLOSED_RAMP);
}

export function mouthRadius(difficulty: number): number {
  return Math.max(FEED_MOUTH_R_MIN, FEED_MOUTH_R_BASE - (difficulty - 1) * FEED_MOUTH_R_RAMP);
}

export function mouthWindow(difficulty: number, rng: Rng, open: boolean): number {
  const base = open ? mouthOpenFor(difficulty) : mouthClosedFor(difficulty);
  return base * rng.float(0.82, 1.22);
}

export function carrotLaunch(vyPx: number, vxPx: number): { vx: number; vy: number } {
  const up = Math.max(0, -vyPx);
  return {
    vx: Math.max(-1.4, Math.min(1.4, vxPx * 0.0022)),
    vy: Math.min(7.4, Math.max(3.6, up * 0.011)),
  };
}

export function carrotArrived(y: number): boolean {
  return y >= FEED_MOUTH_Y;
}

export function feedJudge(
  x: number,
  y: number,
  open: boolean,
  radius: number,
): FeedHit {
  const inMouth = Math.abs(x) <= radius && y >= FEED_MOUTH_Y - 0.08 && y <= FEED_MOUTH_Y + 0.28;
  if (open && inMouth) return "mouth";
  const inNose =
    Math.abs(x) <= FEED_NOSE_R && y >= FEED_NOSE_Y - 0.16 && y <= FEED_NOSE_Y + 0.18;
  if (inNose) return "nose";
  if (!open && inMouth) return "closed";
  return "wide";
}

export function feedSmashed(misses: number, limit: number): boolean {
  return misses >= limit;
}

export function feedCleared(fed: number, needed: number): boolean {
  return fed >= needed;
}

export function feedWinReason(needed: number): string {
  return needed === 1 ? "Rudolph ate the carrot." : `You fed Rudolph ${needed} carrots.`;
}

export function feedFailReason(fed: number, needed: number, hit: FeedHit): string {
  const how =
    hit === "nose"
      ? "a carrot bonked his nose."
      : hit === "closed"
        ? "a carrot hit a closed mouth."
        : "a carrot missed his mouth.";
  if (fed === 0) return `Two misses: ${how}`;
  return `${fed} of ${needed} fed, then ${how}`;
}
