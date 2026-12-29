export const SNOW_COUNT = 3;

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
  return 1.55 + (difficulty - 1) * 0.28;
}

export function snowMaxOffset(difficulty: number): number {
  return Math.max(0.16, 0.4 - (difficulty - 1) * 0.045);
}
