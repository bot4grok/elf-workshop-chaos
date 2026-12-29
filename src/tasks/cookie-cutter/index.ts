import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Raycaster,
  SphereGeometry,
  Vector2,
  Vector3,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  CUT_RADIUS,
  cookieFailReason,
  cookieShapeCount,
  cookieWinReason,
  pickCookieShape,
  placeCookiePath,
  cutPasses,
  cutThreshold,
  pathCoverage,
  type CookieShape,
  type Point,
} from "./rules";

const DOUGH_Y = 1.22;
const ORIGIN_Z = 1.15;
const plane = new Plane(new Vector3(0, 1, 0), -DOUGH_Y);
const raycaster = new Raycaster();
const ndc = new Vector2();
const hit = new Vector3();
const proj = new Vector3();

const DOUGH = 0xe8c48a;
const DOUGH_TOP = 0xf3d7ae;
const GROOVE = 0xb88958;
const CUT = 0x5c3820;
const GOLDEN = 0xc47a28;
const GOLDEN_DARK = 0xa85e16;
const ICING = 0xfff6e8;
const CRUMB = 0xd4b07a;

type Bucket = BufferGeometry[];

function bake(
  bucket: Bucket,
  geo: BufferGeometry,
  x: number,
  y: number,
  z: number,
  hex: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
) {
  const baked = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const matrix = new Matrix4();
  matrix.compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(sx, sy, sz),
  );
  baked.applyMatrix4(matrix);
  const pos = baked.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const c = new Color(hex);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  baked.setAttribute("color", new BufferAttribute(colors, 3));
  bucket.push(baked);
}

function merge(bucket: Bucket): BufferGeometry {
  let count = 0;
  for (const g of bucket) count += g.getAttribute("position").count;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let offset = 0;
  for (const g of bucket) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const c = g.getAttribute("color");
    for (let i = 0; i < p.count; i++) {
      const o = (offset + i) * 3;
      positions[o] = p.getX(i);
      positions[o + 1] = p.getY(i);
      positions[o + 2] = p.getZ(i);
      if (n) {
        normals[o] = n.getX(i);
        normals[o + 1] = n.getY(i);
        normals[o + 2] = n.getZ(i);
      }
      if (c) {
        colors[o] = c.getX(i);
        colors[o + 1] = c.getY(i);
        colors[o + 2] = c.getZ(i);
      }
    }
    offset += p.count;
    g.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  return geo;
}

function meshOf(bucket: Bucket): Mesh {
  return new Mesh(merge(bucket), new MeshLambertMaterial({ vertexColors: true }));
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 4.6,
    pz: 5.1,
    tx: 0,
    ty: 1.18,
    tz: ORIGIN_Z,
    fov: 40,
    portraitFov: 50,
  });
}

function worldPoint(p: Point, y = DOUGH_Y): Vector3 {
  return new Vector3(p.x, y, p.y + ORIGIN_Z);
}

function addSegment(bucket: Bucket, a: Vector3, b: Vector3, hex: number, width: number, height: number) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.02) return;
  bake(
    bucket,
    new BoxGeometry(width, height, len),
    (a.x + b.x) * 0.5,
    (a.y + b.y) * 0.5,
    (a.z + b.z) * 0.5,
    hex,
    0,
    Math.atan2(dx, dz),
    0,
  );
}

function dashedGuide(points: Vector3[]): Mesh {
  const bucket: Bucket = [];
  for (let i = 0; i < points.length - 1; i += 2) {
    addSegment(bucket, points[i], points[i + 1], GROOVE, 0.07, 0.03);
  }
  return meshOf(bucket);
}

function cutRibbon(samples: Point[]): Mesh | null {
  if (samples.length < 2) return null;
  const bucket: Bucket = [];
  for (let i = 0; i < samples.length - 1; i++) {
    addSegment(
      bucket,
      worldPoint(samples[i], DOUGH_Y + 0.03),
      worldPoint(samples[i + 1], DOUGH_Y + 0.03),
      CUT,
      0.055,
      0.04,
    );
  }
  return bucket.length ? meshOf(bucket) : null;
}

function cookieSolid(path: Point[], y: number, hexTop: number, hexSide: number): Mesh {
  const n = path.length;
  const cx = path.reduce((s, p) => s + p.x, 0) / n;
  const cz = path.reduce((s, p) => s + p.y, 0) / n;
  const h = 0.1;
  const topY = y + h;
  const verts: number[] = [];
  const cols: number[] = [];
  const top = new Color(hexTop);
  const side = new Color(hexSide);
  function push(ax: number, ay: number, az: number, c: Color) {
    verts.push(ax, ay, az);
    cols.push(c.r, c.g, c.b);
  }
  function tri(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx_: number, cy: number, cz_: number,
    c: Color,
  ) {
    push(ax, ay, az, c);
    push(bx, by, bz, c);
    push(cx_, cy, cz_, c);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    tri(cx, topY, cz + ORIGIN_Z, a.x, topY, a.y + ORIGIN_Z, b.x, topY, b.y + ORIGIN_Z, top);
    tri(cx, y, cz + ORIGIN_Z, b.x, y, b.y + ORIGIN_Z, a.x, y, a.y + ORIGIN_Z, side);
    tri(a.x, topY, a.y + ORIGIN_Z, a.x, y, a.y + ORIGIN_Z, b.x, y, b.y + ORIGIN_Z, side);
    tri(a.x, topY, a.y + ORIGIN_Z, b.x, y, b.y + ORIGIN_Z, b.x, topY, b.y + ORIGIN_Z, side);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(verts), 3));
  geo.setAttribute("color", new BufferAttribute(new Float32Array(cols), 3));
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshLambertMaterial({ vertexColors: true }));
}

function sprinkles(path: Point[]): Mesh {
  const bucket: Bucket = [];
  const colors = [ICING, 0xb13228, 0x1f6b3a, 0xd4a017, ICING, 0xb13228];
  const n = path.length;
  for (let i = 0; i < colors.length; i++) {
    const p = path[Math.floor((i * (n - 1)) / colors.length)];
    bake(bucket, new SphereGeometry(0.06, 5, 4), p.x * 0.45, 0.14, p.y * 0.45 + ORIGIN_Z, colors[i]);
  }
  return meshOf(bucket);
}

function crumbs(samples: Point[]): Mesh {
  const bucket: Bucket = [];
  const pts = samples.length > 0 ? samples : [{ x: 0, y: 0 }];
  for (let i = 0; i < 8; i++) {
    const p = pts[i % pts.length];
    const ox = ((i * 17) % 9) * 0.04 - 0.16;
    const oz = ((i * 11) % 9) * 0.04 - 0.16;
    bake(
      bucket,
      new BoxGeometry(0.1 - (i % 3) * 0.02, 0.05, 0.08),
      p.x + ox,
      DOUGH_Y + 0.04,
      p.y + ORIGIN_Z + oz,
      CRUMB,
      0.2 * i,
      0.4 * i,
      0.1 * i,
    );
  }
  return meshOf(bucket);
}

function makeDough(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(2.2, 0.2, 2.2), 0, 0, 0, DOUGH);
  bake(bucket, new BoxGeometry(2.05, 0.05, 2.05), 0, 0.1, 0, DOUGH_TOP);
  bake(bucket, new CylinderGeometry(0.1, 0.1, 2.2, 8), 1.1, 0, 0, DOUGH, Math.PI / 2, 0, 0);
  bake(bucket, new CylinderGeometry(0.1, 0.1, 2.2, 8), -1.1, 0, 0, DOUGH, Math.PI / 2, 0, 0);
  bake(bucket, new CylinderGeometry(0.1, 0.1, 2.2, 8), 0, 0, 1.1, DOUGH, 0, 0, Math.PI / 2);
  bake(bucket, new CylinderGeometry(0.1, 0.1, 2.2, 8), 0, 0, -1.1, DOUGH, 0, 0, Math.PI / 2);
  bake(bucket, new SphereGeometry(0.1, 6, 5), 1.1, 0, 1.1, DOUGH);
  bake(bucket, new SphereGeometry(0.1, 6, 5), -1.1, 0, 1.1, DOUGH);
  bake(bucket, new SphereGeometry(0.1, 6, 5), 1.1, 0, -1.1, DOUGH);
  bake(bucket, new SphereGeometry(0.1, 6, 5), -1.1, 0, -1.1, DOUGH);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 1.12, ORIGIN_Z);
  return mesh;
}

function viewSize(): { w: number; h: number } {
  if (typeof document !== "undefined") {
    const canvas = document.querySelector("#game");
    if (canvas instanceof HTMLCanvasElement && canvas.clientWidth > 0) {
      return { w: canvas.clientWidth, h: canvas.clientHeight };
    }
  }
  if (typeof window !== "undefined") {
    return { w: window.innerWidth, h: window.innerHeight };
  }
  return { w: 390, h: 844 };
}

function toCss(camera: Camera, p: Vector3): Point {
  const cam = camera as PerspectiveCamera;
  cam.updateMatrixWorld();
  proj.copy(p).project(cam);
  const { w, h } = viewSize();
  return {
    x: (proj.x * 0.5 + 0.5) * w,
    y: (-proj.y * 0.5 + 0.5) * h,
  };
}

export const createCookieCutter: TaskFactory = (ctx) => {
  const group = new Group();
  const dough = makeDough();
  group.add(dough);

  let outline: Mesh | null = null;
  let trace: Mesh | null = null;
  let cookie: Group | null = null;
  let debris: Mesh | null = null;
  let path: Point[] = [];
  let world: Vector3[] = [];
  let samples: Point[] = [];
  let drawing = false;
  let outcome: boolean | null = null;
  let emitted = false;
  let feedbackT = 0;
  let threshold = cutThreshold(1);
  let needed = cookieShapeCount(1);
  let shapeIndex = 0;
  let shape: CookieShape = "star";
  let cutDone: CookieShape[] = [];

  function hitPlane(nx: number, ny: number): Point | null {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, ctx.camera as PerspectiveCamera);
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x, y: hit.z - ORIGIN_Z };
  }

  function publishPath() {
    ctx.probe.cookiePath = world.map((p) => toCss(ctx.camera, p));
  }

  function drop(mesh: Mesh | Group | null) {
    if (!mesh) return;
    group.remove(mesh);
    mesh.traverse((obj) => {
      const m = obj as Mesh;
      m.geometry?.dispose();
      const mat = m.material;
      if (mat && !Array.isArray(mat)) mat.dispose();
    });
  }

  function loadShape() {
    drop(outline);
    drop(trace);
    drop(cookie);
    drop(debris);
    outline = null;
    trace = null;
    cookie = null;
    debris = null;
    samples = [];
    drawing = false;
    shape = pickCookieShape(ctx.rng);
    path = placeCookiePath(shape, ctx.rng).path;
    ctx.probe.cookieShape = shape;
    world = path.map((p) => worldPoint(p, DOUGH_Y + 0.01));
    outline = dashedGuide(world);
    group.add(outline);
    publishPath();
  }

  function finish(ok: boolean) {
    if (outcome !== null) return;
    outcome = ok;
    drawing = false;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) {
      drop(trace);
      trace = null;
      cutDone.push(shape);
      const body = cookieSolid(path, DOUGH_Y - 0.08, GOLDEN, GOLDEN_DARK);
      const dots = sprinkles(path);
      cookie = new Group();
      cookie.add(body, dots);
      group.add(cookie);
    } else {
      debris = crumbs(samples);
      group.add(debris);
    }
  }

  function rebuildTrace() {
    drop(trace);
    trace = cutRibbon(samples);
    if (trace) group.add(trace);
  }

  return {
    id: createCookieCutter.id,
    prompt: "Cut!",
    start(level: number) {
      outcome = null;
      emitted = false;
      feedbackT = 0;
      drawing = false;
      samples = [];
      cutDone = [];
      shapeIndex = 0;
      needed = cookieShapeCount(level);
      threshold = cutThreshold(level);
      ctx.probe.taskId = createCookieCutter.id;
      loadShape();
      ctx.scene.add(group);
    },
    update(dt: number) {
      if (outcome === null || emitted) return;
      feedbackT += dt;
      if (outcome && cookie) {
        cookie.position.y = Math.min(0.46, feedbackT * 0.95);
        cookie.rotation.y = feedbackT * 0.35;
      } else if (debris) {
        debris.position.y = feedbackT * 0.4;
        debris.rotation.y = feedbackT * 0.8;
      }
      if (feedbackT < 0.5) return;
      if (!outcome) {
        emitted = true;
        ctx.fail("Missed!", cookieFailReason(cutDone, shape));
        return;
      }
      if (cutDone.length >= needed) {
        emitted = true;
        ctx.succeed("Cut!", cookieWinReason(cutDone));
        return;
      }
      outcome = null;
      feedbackT = 0;
      shapeIndex += 1;
      loadShape();
    },
    onPointer(e) {
      if (outcome !== null) return;
      if (e.phase === "down") drawing = true;
      if (e.phase === "cancel") drawing = false;
      if (e.phase === "up") {
        drawing = false;
        const coverage = pathCoverage(path, samples, CUT_RADIUS);
        finish(cutPasses(coverage, threshold));
        return;
      }
      if (!drawing || (e.phase !== "move" && e.phase !== "down")) return;
      const p = hitPlane(e.nx, e.ny);
      if (!p) return;
      const last = samples[samples.length - 1];
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < 0.06) return;
      if (samples.length < 90) samples.push(p);
      rebuildTrace();
      if (cutPasses(pathCoverage(path, samples, CUT_RADIUS), threshold)) finish(true);
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
      publishPath();
    },
    dispose() {
      ctx.scene.remove(group);
      drop(outline);
      drop(trace);
      drop(cookie);
      drop(debris);
      dough.geometry.dispose();
      (dough.material as MeshLambertMaterial).dispose();
      ctx.probe.cookiePath = null;
      ctx.probe.cookieShape = null;
    },
  };
};

createCookieCutter.id = "cookie-cutter";
createCookieCutter.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Hold and drag" : "Drag";
    return `${act} along the dashed outline in the dough. Cut both shapes, one after the other.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><rect x="18" y="14" width="124" height="48" rx="10" fill="#e8c48a"/><polygon points="80,20 88,36 106,38 92,48 96,64 80,54 64,64 68,48 54,38 72,36" fill="none" stroke="#b88958" stroke-width="3" stroke-dasharray="6 5" stroke-linejoin="round"/><path d="M70 36c16-6 32 8 24 22" fill="none" stroke="#5c3820" stroke-width="3" stroke-linecap="round"/></svg>`,
};
