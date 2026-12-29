export function pointsForClear(speedLevel: number): number {
  return speedLevel;
}

export function addClear(score: number, speedLevel: number): number {
  return score + pointsForClear(speedLevel);
}
