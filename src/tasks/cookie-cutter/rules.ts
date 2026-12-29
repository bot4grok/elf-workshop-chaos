import type { Rng } from "../../core/random";

export const CUT_THRESHOLD = 0.7;
export const CUT_RADIUS = 0.28;
export const COOKIE_SHAPE_COUNT = 2;
export const COOKIE_SHAPES = ["star", "tree"] as const;
export const DOUGH_HALF = 1.08;

export type Point = { x: number; y: number };
export type CookieShape = (typeof COOKIE_SHAPES)[number];

export function dist(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function resample(points: Point[], spacing: number): Point[] {
  if (points.length === 0) return [];
  const out: Point[] = [{ ...points[0] }];
  let px = points[0].x;
  let py = points[0].y;
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const bx = points[i].x;
    const by = points[i].y;
    let dx = bx - px;
    let dy = by - py;
    let seg = Math.hypot(dx, dy);
    if (seg === 0) continue;
    while (carry + seg >= spacing) {
      const t = (spacing - carry) / seg;
      px += dx * t;
      py += dy * t;
      out.push({ x: px, y: py });
      dx = bx - px;
      dy = by - py;
      seg = Math.hypot(dx, dy);
      carry = 0;
    }
    carry += seg;
    px = bx;
    py = by;
  }
  return out;
}

export function starPath(cx: number, cy: number, outer = 1.05, inner = 0.42, spikes = 5): Point[] {
  const pts: Point[] = [];
  const steps = spikes * 2;
  for (let i = 0; i <= steps; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / spikes;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return resample(pts, 0.08);
}

export function treePath(cx: number, cy: number): Point[] {
  const pts: Point[] = [
    { x: cx, y: cy + 1.15 },
    { x: cx + 0.85, y: cy + 0.2 },
    { x: cx + 0.28, y: cy + 0.2 },
    { x: cx + 0.28, y: cy - 0.7 },
    { x: cx - 0.28, y: cy - 0.7 },
    { x: cx - 0.28, y: cy + 0.2 },
    { x: cx - 0.85, y: cy + 0.2 },
    { x: cx, y: cy + 1.15 },
  ];
  return resample(pts, 0.08);
}

export function pathCoverage(path: Point[], samples: Point[], radius = CUT_RADIUS): number {
  if (path.length === 0) return 0;
  let hit = 0;
  for (const p of path) {
    let ok = false;
    for (const s of samples) {
      if (dist(p, s) <= radius) {
        ok = true;
        break;
      }
    }
    if (ok) hit += 1;
  }
  return hit / path.length;
}

export function cutPasses(coverage: number, threshold = CUT_THRESHOLD): boolean {
  return coverage >= threshold;
}

export function cutThreshold(difficulty: number): number {
  return Math.min(0.88, CUT_THRESHOLD + (difficulty - 1) * 0.05);
}

export function cookieShapeCount(difficulty: number): number {
  void difficulty;
  return COOKIE_SHAPE_COUNT;
}

export function pickCookieShape(rng: Rng): CookieShape {
  return rng.pick(COOKIE_SHAPES);
}

export function cookiePathFor(shape: CookieShape): Point[] {
  return shape === "tree" ? treePath(0, 0) : starPath(0, 0);
}

export function rotatePoint(p: Point, angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export function pathBounds(path: Point[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of path) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

export function pathFitsDough(path: Point[], half = DOUGH_HALF): boolean {
  return path.every((p) => Math.abs(p.x) <= half && Math.abs(p.y) <= half);
}

export function placeCookiePath(
  shape: CookieShape,
  rng: Rng,
  half = DOUGH_HALF,
): { path: Point[]; rotation: number; offset: Point } {
  const rotation = rng.float(-Math.PI, Math.PI);
  const rotated = cookiePathFor(shape).map((p) => rotatePoint(p, rotation));
  const box = pathBounds(rotated);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const centered = rotated.map((p) => ({ x: p.x - cx, y: p.y - cy }));
  const fitted = pathBounds(centered);
  const extX = Math.max(Math.abs(fitted.minX), Math.abs(fitted.maxX), 0.001);
  const extY = Math.max(Math.abs(fitted.minY), Math.abs(fitted.maxY), 0.001);
  const scale = Math.min(1, (half - 0.04) / extX, (half - 0.04) / extY);
  const sized = centered.map((p) => ({ x: p.x * scale, y: p.y * scale }));
  const room = pathBounds(sized);
  const slackX = Math.max(0, half - Math.max(Math.abs(room.minX), Math.abs(room.maxX)));
  const slackY = Math.max(0, half - Math.max(Math.abs(room.minY), Math.abs(room.maxY)));
  const offset = {
    x: slackX > 0.02 ? rng.float(-slackX, slackX) : 0,
    y: slackY > 0.02 ? rng.float(-slackY, slackY) : 0,
  };
  const path = sized.map((p) => ({ x: p.x + offset.x, y: p.y + offset.y }));
  return { path, rotation, offset };
}

export function cookieWinReason(cut: CookieShape[]): string {
  if (cut.length === 1) return `You cut the ${cut[0]}.`;
  if (cut.length === 2) return `You cut the ${cut[0]} and the ${cut[1]}.`;
  return `You cut all ${cut.length} outlines.`;
}

export function cookieFailReason(cut: CookieShape[], failed: CookieShape): string {
  if (cut.length === 0) return `Your cut strayed too far from the ${failed}.`;
  if (cut.length === 1) {
    return `You cut the ${cut[0]}, then your cut strayed too far from the ${failed}.`;
  }
  return `You cut ${cut.length} outlines, then your cut strayed too far from the ${failed}.`;
}
