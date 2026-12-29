import type { Rng } from "../../core/random";

export const HIDE_LIMIT = 22;
export const HIDE_SPEED_BASE = 0.2;
export const HIDE_SPEED_RAMP = 0.028;
export const HIDE_AWAY_BASE = 2.05;
export const HIDE_AWAY_RAMP = 0.22;
export const HIDE_AWAY_MIN = 0.85;
export const HIDE_WARN_BASE = 0.58;
export const HIDE_WARN_RAMP = 0.07;
export const HIDE_WARN_MIN = 0.22;
export const HIDE_LOOK_BASE = 1.12;
export const HIDE_LOOK_RAMP = 0.08;
export const HIDE_LOOK_MIN = 0.65;
export const HIDE_REACH = 0.22;
export const HIDE_HOLD_NDC = 0.62;

export type SantaPhase = "away" | "warn" | "look";
export type HideFail = "caught" | "time";

export function hideTimeLimit(difficulty: number): number {
  void difficulty;
  return HIDE_LIMIT;
}

export function elfSpeed(difficulty: number): number {
  return HIDE_SPEED_BASE + (difficulty - 1) * HIDE_SPEED_RAMP;
}

function spread(difficulty: number): number {
  return 0.18 + (difficulty - 1) * 0.08;
}

function jitter(difficulty: number, rng: Rng): number {
  const s = spread(difficulty);
  return rng.float(1 - s, 1 + s);
}

export function santaAwayFor(difficulty: number, rng: Rng): number {
  const base = Math.max(HIDE_AWAY_MIN, HIDE_AWAY_BASE - (difficulty - 1) * HIDE_AWAY_RAMP);
  return base * jitter(difficulty, rng);
}

export function santaWarnFor(difficulty: number, rng: Rng): number {
  const base = Math.max(HIDE_WARN_MIN, HIDE_WARN_BASE - (difficulty - 1) * HIDE_WARN_RAMP);
  return base * jitter(difficulty, rng);
}

export function santaLookFor(difficulty: number, rng: Rng): number {
  const base = Math.max(HIDE_LOOK_MIN, HIDE_LOOK_BASE - (difficulty - 1) * HIDE_LOOK_RAMP);
  return base * jitter(difficulty, rng);
}

export function santaDuration(phase: SantaPhase, difficulty: number, rng: Rng): number {
  if (phase === "away") return santaAwayFor(difficulty, rng);
  if (phase === "warn") return santaWarnFor(difficulty, rng);
  return santaLookFor(difficulty, rng);
}

export function nextSantaPhase(phase: SantaPhase): SantaPhase {
  if (phase === "away") return "warn";
  if (phase === "warn") return "look";
  return "away";
}

export function santaLooking(phase: SantaPhase): boolean {
  return phase === "look";
}

export function hideLayout(rng: Rng): { elfX: number; jarX: number; santaX: number } {
  const elfX = rng.float(-1.38, -1.16);
  const jarX = rng.float(0.32, 0.55);
  const santaX = rng.float(1.08, 1.3);
  return { elfX, jarX, santaX };
}

export function jarOnSneakPath(elfStart: number, jarX: number, santaX: number): boolean {
  return elfStart < jarX && jarX < santaX;
}

export function reachedJar(elfX: number, jarX: number): boolean {
  return elfX >= jarX - HIDE_REACH;
}

export function caughtMoving(looking: boolean, held: boolean): boolean {
  return looking && !held;
}

export function hideTimedOut(elapsed: number, limit: number): boolean {
  return elapsed >= limit;
}

export function holdOnElf(nx: number, ny: number, elfNx: number, elfNy: number): boolean {
  return Math.hypot(nx - elfNx, ny - elfNy) <= HIDE_HOLD_NDC;
}

export function hideWinReason(): string {
  return "The elf reached the cookie jar.";
}

export function hideFailReason(why: HideFail): string {
  return why === "caught" ? "Santa caught the elf moving." : "Time ran out.";
}
