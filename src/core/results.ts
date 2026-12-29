export const RESULT_HOLD_MS = 1800;

export type TaskVerdict = {
  ok: boolean;
  headline: string;
  reason: string;
};

export type ResultView = {
  headline: string;
  reason: string;
  scoreDelta: number;
  lives: number;
  speedLevel: number;
  speedUp: boolean;
};

export type RunSummary = {
  score: number;
  best: number;
  newBest: boolean;
  tasksCleared: number;
  peakSpeed: number;
};

export const SPEED_UP_HINT = "Speed up! The next round is faster.";

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function buildResultView(opts: {
  verdict: TaskVerdict;
  playedSpeed: number;
  lives: number;
  displaySpeed: number;
  speedUp: boolean;
}): ResultView {
  return {
    headline: opts.verdict.headline,
    reason: opts.verdict.reason,
    scoreDelta: opts.verdict.ok ? opts.playedSpeed : 0,
    lives: opts.lives,
    speedLevel: opts.displaySpeed,
    speedUp: opts.speedUp,
  };
}

export function formatScoreDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : "+0";
}

export function formatLives(lives: number): string {
  return `Lives ${lives}`;
}

export function formatSpeed(level: number): string {
  return `Speed ${level}`;
}

export function speedHint(speedUp: boolean): string {
  return speedUp ? SPEED_UP_HINT : "";
}

export function isNewBest(score: number, previousBest: number): boolean {
  return score > previousBest;
}

export function formatScore(score: number): string {
  return `Score ${score}`;
}

export function formatBest(best: number, newBest: boolean): string {
  return newBest ? `Best ${best} · New best!` : `Best ${best}`;
}

export function formatCleared(count: number): string {
  return count === 1 ? "Cleared 1 task" : `Cleared ${count} tasks`;
}

export function formatPeakSpeed(level: number): string {
  return `Highest speed ${level}`;
}
