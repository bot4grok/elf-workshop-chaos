const KEY = "elf-workshop-chaos-highscore";

export function loadHighScore(): number {
  const raw = localStorage.getItem(KEY);
  const n = raw === null ? 0 : Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function saveHighScore(score: number): number {
  const best = Math.max(loadHighScore(), Math.max(0, Math.floor(score)));
  localStorage.setItem(KEY, String(best));
  return best;
}
