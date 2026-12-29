import type { Rng } from "../../core/random";

export const UNTANGLE_LIMIT = 20;
export const UNTANGLE_GLOW = 0.7;
export const UNTANGLE_N_BASE = 5;
export const UNTANGLE_N_MID = 6;
export const UNTANGLE_N_MAX = 7;
export const UNTANGLE_MIN_SEP = 0.28;
export const UNTANGLE_PICK_R = 0.34;
export const BOARD_MIN_X = -1.28;
export const BOARD_MAX_X = 1.28;
export const BOARD_MIN_Y = 0.42;
export const BOARD_MAX_Y = 2.48;

export type Point = { x: number; y: number };

export function bulbCount(difficulty: number): number {
  if (difficulty >= 5) return UNTANGLE_N_MAX;
  if (difficulty >= 3) return UNTANGLE_N_MID;
  return UNTANGLE_N_BASE;
}

export function minCrossings(difficulty: number): number {
  const n = bulbCount(difficulty);
  const extra = difficulty >= 4 ? 2 : difficulty >= 2 ? 1 : 0;
  return Math.min(maxCrossPairs(n), 3 + extra);
}

export function untangleTimeLimit(difficulty: number): number {
  void difficulty;
  return UNTANGLE_LIMIT;
}

export function maxCrossPairs(n: number): number {
  return (n * (n - 3)) / 2;
}

export function homeLayout(n: number): Point[] {
  const cx = 0;
  const cy = 1.42;
  const r = n >= 7 ? 1.05 : 0.95;
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
}

function orient(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

export function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = Math.sign(orient(a, b, c));
  const o2 = Math.sign(orient(a, b, d));
  const o3 = Math.sign(orient(c, d, a));
  const o4 = Math.sign(orient(c, d, b));
  return o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0 && o1 !== o2 && o3 !== o4;
}

function edgesAdjacent(i: number, j: number, n: number): boolean {
  const d = Math.abs(i - j);
  return d === 1 || d === n - 1;
}

export function countCrossings(pts: Point[]): number {
  const n = pts.length;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (edgesAdjacent(i, j, n)) continue;
      if (segmentsCross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) count += 1;
    }
  }
  return count;
}

export function minSeparation(pts: Point[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      best = Math.min(best, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
    }
  }
  return best;
}

function permute<T>(items: T[], rng: Rng): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function scrambleLayout(n: number, rng: Rng, minCross: number): Point[] {
  const home = homeLayout(n);
  for (let attempt = 0; attempt < 48; attempt++) {
    const slots = permute(home, rng).map((p) => ({
      x: p.x + rng.float(-0.06, 0.06),
      y: p.y + rng.float(-0.06, 0.06),
    }));
    if (countCrossings(slots) >= minCross && minSeparation(slots) >= UNTANGLE_MIN_SEP) {
      return slots;
    }
  }
  const fallback = home.map((p) => ({ x: p.x, y: p.y }));
  if (n >= 5) {
    const swap = fallback[0];
    fallback[0] = fallback[2];
    fallback[2] = swap;
    const swap2 = fallback[1];
    fallback[1] = fallback[Math.min(3, n - 1)];
    fallback[Math.min(3, n - 1)] = swap2;
  }
  return fallback;
}

export function clampToBoard(x: number, y: number): Point {
  return {
    x: Math.max(BOARD_MIN_X, Math.min(BOARD_MAX_X, x)),
    y: Math.max(BOARD_MIN_Y, Math.min(BOARD_MAX_Y, y)),
  };
}

export function nearestBulb(pts: Point[], x: number, y: number, radius: number): number {
  let best = -1;
  let bestD = radius;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - x, pts[i].y - y);
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function farthestFromHome(pts: Point[], home: Point[]): number {
  let best = 0;
  let bestD = -1;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - home[i].x, pts[i].y - home[i].y);
    if (d > bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function lightsClear(crossings: number): boolean {
  return crossings === 0;
}

export function untangleWinReason(n: number): string {
  return n === 1 ? "You untangled the light." : `You untangled all ${n} lights.`;
}

export function untangleFailReason(crossings: number): string {
  const n = crossings === 1 ? "1 wire still crossed." : `${crossings} wires still crossed.`;
  return `Time ran out with ${n}`;
}
