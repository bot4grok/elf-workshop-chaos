import type { Rng } from "../../core/random";

export const POP_NEEDED = 6;
export const POP_HITS_ALLOWED = 2;
export const POP_MAX_ONSCREEN = 6;
export const POP_SPEED_BASE = 1.42;
export const POP_SPEED_RAMP = 0.26;
export const POP_GAP_BASE = 2.35;
export const POP_GAP_RAMP = 0.22;
export const POP_GAP_MIN = 0.7;
export const POP_GOLDEN_CHANCE = 0.22;
export const POP_SPAWN_Z = -0.6;
export const POP_HIT_Z = 4.35;
export const POP_SCALE_MIN = 0.14;
export const POP_SCALE_MAX = 0.4;
export const POP_TAP_RADIUS = 0.22;
export const POP_SPEED_JITTER = 0.08;

export type PopKind = "snow" | "golden";

export type PopSpawn = {
  x: number;
  y: number;
  vx: number;
  speed: number;
  kind: PopKind;
};

export function popNeeded(difficulty: number): number {
  void difficulty;
  return POP_NEEDED;
}

export function popHitsAllowed(difficulty: number): number {
  void difficulty;
  return POP_HITS_ALLOWED;
}

export function popSpeed(difficulty: number): number {
  return POP_SPEED_BASE + (difficulty - 1) * POP_SPEED_RAMP;
}

export function popGap(difficulty: number): number {
  return Math.max(POP_GAP_MIN, POP_GAP_BASE - (difficulty - 1) * POP_GAP_RAMP);
}

export function popMaxOnscreen(difficulty: number): number {
  return Math.min(POP_MAX_ONSCREEN, 3 + Math.min(3, difficulty - 1));
}

export function popProgress(z: number): number {
  const span = POP_HIT_Z - POP_SPAWN_Z;
  return Math.min(1, Math.max(0, (z - POP_SPAWN_Z) / span));
}

export function popScale(z: number): number {
  const t = popProgress(z);
  return POP_SCALE_MIN + (POP_SCALE_MAX - POP_SCALE_MIN) * t;
}

export function popReachedWindow(z: number): boolean {
  return z >= POP_HIT_Z;
}

export function windowHitCounts(kind: PopKind): boolean {
  return kind !== "golden";
}

export function popTapHits(
  pointerNx: number,
  pointerNy: number,
  ballNx: number,
  ballNy: number,
  radius = POP_TAP_RADIUS,
): boolean {
  return Math.hypot(pointerNx - ballNx, pointerNy - ballNy) <= radius;
}

export function popCleared(popped: number, needed: number): boolean {
  return popped >= needed;
}

export function popSmashed(hits: number, allowed: number): boolean {
  return hits > allowed;
}

export function shouldSpawnGolden(
  spawnIndex: number,
  alreadySpawned: boolean,
  rng: Rng,
): boolean {
  if (alreadySpawned || spawnIndex < 2) return false;
  return rng.next() < POP_GOLDEN_CHANCE;
}

export function popSpawn(difficulty: number, kind: PopKind, rng: Rng): PopSpawn {
  return {
    x: rng.float(-1.05, 1.05),
    y: rng.float(1.05, 2.2),
    vx: rng.float(-0.14, 0.14),
    speed: popSpeed(difficulty) * rng.float(1 - POP_SPEED_JITTER, 1 + POP_SPEED_JITTER),
    kind,
  };
}

export function popWinReason(needed: number, goldPopped: number): string {
  if (goldPopped > 0) {
    return `You popped ${needed} snowballs, including a golden one.`;
  }
  return `You popped ${needed} snowballs.`;
}

export function popFailReason(popped: number, needed: number): string {
  if (popped === 0) return "A snowball smashed the window.";
  return `${popped} of ${needed} popped, then a snowball smashed the window.`;
}
