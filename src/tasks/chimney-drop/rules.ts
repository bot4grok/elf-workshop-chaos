import type { Rng } from "../../core/random";
import { dropStays, swingX } from "../swing";

export { dropStays, swingX };

export const CHIMNEY_NEEDED = 4;
export const CHIMNEY_SWING_BASE = 1.58;
export const CHIMNEY_SWING_RAMP = 0.3;
export const CHIMNEY_SLIDE_BASE = 0.82;
export const CHIMNEY_SLIDE_RAMP = 0.18;
export const CHIMNEY_OPEN_BASE = 0.5;
export const CHIMNEY_OPEN_MIN = 0.32;
export const CHIMNEY_OPEN_RAMP = 0.05;
export const CHIMNEY_SANTA_AMP = 0.86;
export const CHIMNEY_SLIDE_AMP = 0.62;
export const CHIMNEY_SPEED_JITTER = 0.1;

export type ChimneyMotion = {
  phase: number;
  direction: 1 | -1;
  speed: number;
};

export function chimneyNeeded(difficulty: number): number {
  void difficulty;
  return CHIMNEY_NEEDED;
}

export function chimneySwingSpeed(difficulty: number): number {
  return CHIMNEY_SWING_BASE + (difficulty - 1) * CHIMNEY_SWING_RAMP;
}

export function chimneySlideSpeed(difficulty: number): number {
  return CHIMNEY_SLIDE_BASE + (difficulty - 1) * CHIMNEY_SLIDE_RAMP;
}

export function chimneyOpening(difficulty: number): number {
  return Math.max(CHIMNEY_OPEN_MIN, CHIMNEY_OPEN_BASE - (difficulty - 1) * CHIMNEY_OPEN_RAMP);
}

export function chimneyMotion(baseSpeed: number, rng: Rng): ChimneyMotion {
  return {
    phase: rng.float(0, Math.PI * 2),
    direction: rng.sign(),
    speed: baseSpeed * rng.float(1 - CHIMNEY_SPEED_JITTER, 1 + CHIMNEY_SPEED_JITTER),
  };
}

export function dropHits(santaX: number, chimneyX: number, opening: number): boolean {
  return dropStays(santaX - chimneyX, opening * 0.5);
}

export function chimneyWinReason(needed: number): string {
  return needed === 1 ? "Santa landed in the chimney." : `You dropped Santa in ${needed} times.`;
}

export function chimneyFailReason(landed: number, needed: number): string {
  if (landed === 0) return "Santa landed beside the chimney.";
  return `${landed} of ${needed} drops went in, then Santa missed the opening.`;
}
