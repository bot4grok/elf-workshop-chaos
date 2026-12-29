import type { Rng } from "../../core/random";

export const SNOW_COUNT = 5;
export const SNOW_SPEED_BASE = 1.55;
export const SNOW_SPEED_RAMP = 0.28;
export const SNOW_OFFSET_BASE = 0.4;

export function snowCount(difficulty: number): number {
  void difficulty;
  return SNOW_COUNT;
}

export function swingX(time: number, amplitude: number, speed: number): number {
  return amplitude * Math.sin(time * speed);
}

export function dropStays(offset: number, maxOffset: number): boolean {
  return Math.abs(offset) <= maxOffset;
}

export function stackStraight(xs: number[], maxLean: number): boolean {
  if (xs.length === 0) return true;
  return Math.abs(xs[xs.length - 1] - xs[0]) <= maxLean;
}

export function snowAmplitude(): number {
  return 1.15;
}

export function snowSpeed(difficulty: number): number {
  return SNOW_SPEED_BASE + (difficulty - 1) * SNOW_SPEED_RAMP;
}

export type SnowSwing = {
  phase: number;
  direction: 1 | -1;
  speed: number;
};

export function snowSwingForBall(difficulty: number, rng: Rng): SnowSwing {
  return {
    phase: rng.float(0, Math.PI * 2),
    direction: rng.sign(),
    speed: snowSpeed(difficulty) * rng.float(0.9, 1.1),
  };
}

export function snowMaxOffset(difficulty: number): number {
  return Math.max(0.16, SNOW_OFFSET_BASE - (difficulty - 1) * 0.045);
}

export function snowRadius(index: number, count: number): number {
  const base = 0.5;
  const top = 0.2;
  if (count <= 1) return base;
  return base - ((base - top) * index) / (count - 1);
}

export function snowWinReason(needed: number): string {
  return `You stacked all ${needed} balls.`;
}

export function snowFailReason(
  stacked: number,
  needed: number,
  kind: "offset" | "lean",
): string {
  if (stacked === 0) return "The snowman toppled: ball landed too far off center.";
  if (kind === "lean") {
    return `${stacked} of ${needed} balls stacked, then the snowman leaned too far.`;
  }
  return `${stacked} of ${needed} balls stacked, then the next landed too far off center.`;
}
