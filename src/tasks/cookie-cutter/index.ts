import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Plane,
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
  cutPasses,
  cutThreshold,
  pathCoverage,
  starPath,
  treePath,
  type Point,
} from "./rules";

const DOUGH_Y = 1.08;
const plane = new Plane(new Vector3(0, 1, 0), -DOUGH_Y);
const raycaster = new Raycaster();
const ndc = new Vector2();
const hit = new Vector3();
const proj = new Vector3();

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 6.2,
    pz: 3.4,
    tx: 0,
    ty: 1.05,
    tz: 1.15,
    fov: 42,
    portraitFov: 50,
  });
}

function worldPath(path: Point[]): Vector3[] {
  return path.map((p) => new Vector3(p.x, DOUGH_Y + 0.04, p.y + 1.15));
}

function mergeSpheres(points: Vector3[], radius: number, hex: number): Mesh {
  const sphere = new SphereGeometry(radius, 6, 4);
  const src = sphere.index ? sphere.toNonIndexed() : sphere;
  const pos = src.getAttribute("position");
  const nrm = src.getAttribute("normal");
  const count = points.length * pos.count;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new Color(hex);
  let offset = 0;
  for (const p of points) {
    for (let i = 0; i < pos.count; i++) {
      const o = (offset + i) * 3;
      positions[o] = pos.getX(i) + p.x;
      positions[o + 1] = pos.getY(i) + p.y;
      positions[o + 2] = pos.getZ(i) + p.z;
      if (nrm) {
        normals[o] = nrm.getX(i);
        normals[o + 1] = nrm.getY(i);
        normals[o + 2] = nrm.getZ(i);
      }
      colors[o] = color.r;
      colors[o + 1] = color.g;
      colors[o + 2] = color.b;
    }
    offset += pos.count;
  }
  src.dispose();
  sphere.dispose();
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  return new Mesh(geo, new MeshBasicMaterial({ vertexColors: true }));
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
  const doughGeo = new BoxGeometry(3.2, 0.12, 3.2);
  const doughMat = new MeshLambertMaterial({ color: 0xe0b56a });
  const dough = new Mesh(doughGeo, doughMat);
  dough.position.set(0, 1.0, 1.15);
  group.add(dough);

  let outline: Mesh | null = null;
  let trace: Mesh | null = null;
  let path: Point[] = [];
  let world: Vector3[] = [];
  let samples: Point[] = [];
  let drawing = false;
  let reported = false;
  let threshold = cutThreshold(1);

  function hitPlane(nx: number, ny: number): Point | null {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, ctx.camera as PerspectiveCamera);
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x, y: hit.z - 1.15 };
  }

  function publishPath() {
    ctx.probe.cookiePath = world.map((p) => toCss(ctx.camera, p));
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed();
    else ctx.fail();
  }

  function rebuildTrace() {
    if (trace) {
      group.remove(trace);
      trace.geometry.dispose();
      (trace.material as MeshBasicMaterial).dispose();
    }
    if (samples.length === 0) {
      trace = null;
      return;
    }
    const pts = samples.map((s) => new Vector3(s.x, DOUGH_Y + 0.05, s.y + 1.15));
    trace = mergeSpheres(pts, 0.11, 0xc0392b);
    group.add(trace);
  }

  return {
    id: createCookieCutter.id,
    prompt: "Cut!",
    start(level: number) {
      reported = false;
      drawing = false;
      samples = [];
      threshold = cutThreshold(level);
      path = level % 2 === 0 ? treePath(0, 0) : starPath(0, 0);
      world = worldPath(path);
      const visual = world.filter((_, i) => i % 3 === 0 || i === world.length - 1);
      outline = mergeSpheres(visual, 0.16, 0xf4ead0);
      group.add(outline);
      ctx.scene.add(group);
      ctx.probe.taskId = createCookieCutter.id;
      publishPath();
    },
    update() {},
    onPointer(e) {
      if (reported) return;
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
      doughGeo.dispose();
      doughMat.dispose();
      outline?.geometry.dispose();
      (outline?.material as MeshBasicMaterial | undefined)?.dispose();
      trace?.geometry.dispose();
      (trace?.material as MeshBasicMaterial | undefined)?.dispose();
      ctx.probe.cookiePath = null;
    },
  };
};

createCookieCutter.id = "cookie-cutter";
