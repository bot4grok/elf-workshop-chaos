export const CUT_THRESHOLD = 0.7;
export const CUT_RADIUS = 0.28;
export const COOKIE_SHAPE_COUNT = 2;

export type Point = { x: number; y: number };
export type CookieShape = "star" | "tree";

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

export function cookieShapeAt(index: number): CookieShape {
  return index % 2 === 0 ? "star" : "tree";
}

export function cookiePathFor(shape: CookieShape): Point[] {
  return shape === "tree" ? treePath(0, 0) : starPath(0, 0);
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
