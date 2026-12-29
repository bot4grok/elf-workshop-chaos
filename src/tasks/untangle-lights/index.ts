import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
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
  UNTANGLE_GLOW,
  UNTANGLE_N_MAX,
  UNTANGLE_PICK_R,
  bulbCount,
  clampToBoard,
  countCrossings,
  farthestFromHome,
  homeLayout,
  lightsClear,
  minCrossings,
  nearestBulb,
  scrambleLayout,
  untangleFailReason,
  untangleTimeLimit,
  untangleWinReason,
  type Point,
} from "./rules";

const STAGE_Z = 4.5;
const WIRE_W = 0.045;
const WIRE_Z = STAGE_Z + 0.03;
const GLOW_MS = UNTANGLE_GLOW;
const FAIL_MS = 0.72;
const BOARD = 0x3a2418;
const BOARD_DARK = 0x2a1810;
const WIRE_OFF = 0x4ecf6a;
const WIRE_ON = 0xffe27a;
const BULB_OFF = 0xb13228;
const BULB_ON = 0xffe27a;
const SPARK = 0xfff4dc;
const ELF_GREEN = 0x1f6b3a;
const SKIN = 0xf3d7ae;
const HAT = 0xb13228;
const CREAM = 0xfff4dc;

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
) {
  const baked = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const matrix = new Matrix4();
  matrix.compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(1, 1, 1),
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

function makeBoard(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(2.85, 2.35, 0.08), 0, 1.45, 0, BOARD);
  bake(bucket, new BoxGeometry(2.95, 0.08, 0.12), 0, 2.58, 0, BOARD_DARK);
  bake(bucket, new BoxGeometry(2.95, 0.08, 0.12), 0, 0.32, 0, BOARD_DARK);
  bake(bucket, new BoxGeometry(0.08, 2.35, 0.12), -1.42, 1.45, 0, BOARD_DARK);
  bake(bucket, new BoxGeometry(0.08, 2.35, 0.12), 1.42, 1.45, 0, BOARD_DARK);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0, STAGE_Z - 0.08);
  return mesh;
}

function makeElf(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.12, 0.16, 0.32, 7), 0, 0.2, 0, ELF_GREEN);
  bake(bucket, new SphereGeometry(0.1, 7, 5), 0, 0.42, 0, SKIN);
  bake(bucket, new ConeGeometry(0.12, 0.24, 7), 0, 0.6, 0, HAT);
  bake(bucket, new SphereGeometry(0.035, 5, 4), 0, 0.74, 0, CREAM);
  const mesh = meshOf(bucket);
  mesh.position.set(-1.55, 0.08, STAGE_Z + 0.12);
  return mesh;
}

function makeHair(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new ConeGeometry(0.035, 0.22, 5), -0.08, 0.18, 0.04, SKIN, 0, 0, 0.35);
  bake(bucket, new ConeGeometry(0.035, 0.24, 5), 0.08, 0.2, 0.04, SKIN, 0, 0, -0.35);
  bake(bucket, new ConeGeometry(0.03, 0.2, 5), 0, 0.22, 0.06, SKIN);
  const mesh = meshOf(bucket);
  mesh.position.set(-1.55, 0.5, STAGE_Z + 0.16);
  mesh.visible = false;
  mesh.scale.set(1, 0.2, 1);
  return mesh;
}

function makeWireGeo(): BufferGeometry {
  const geo = new BufferGeometry();
  const verts = UNTANGLE_N_MAX * 6;
  geo.setAttribute("position", new BufferAttribute(new Float32Array(verts * 3), 3));
  geo.setDrawRange(0, 0);
  return geo;
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.85,
    pz: 11.1,
    tx: 0,
    ty: 1.25,
    tz: STAGE_Z,
    fov: 46,
    portraitFov: 58,
  });
}

const dummy = new Object3D();
const projected = new Vector3();
const ndc = new Vector2();
const raycaster = new Raycaster();
const plane = new Plane(new Vector3(0, 0, 1), -STAGE_Z);
const hit = new Vector3();
const offColor = new Color(BULB_OFF);
const onColor = new Color(BULB_ON);
const darkColor = new Color(0x2a1810);

export const createUntangleLights: TaskFactory = (ctx) => {
  const group = new Group();
  const board = makeBoard();
  const elf = makeElf();
  const hair = makeHair();
  const wireGeo = makeWireGeo();
  const wireMat = new MeshBasicMaterial({ color: WIRE_OFF, side: DoubleSide });
  const wires = new Mesh(wireGeo, wireMat);
  const bulbGeo = new SphereGeometry(0.11, 8, 6);
  const bulbMat = new MeshLambertMaterial({ color: BULB_OFF });
  const bulbs = new InstancedMesh(bulbGeo, bulbMat, UNTANGLE_N_MAX);
  bulbs.frustumCulled = false;
  const sparkGeo = new SphereGeometry(0.04, 5, 4);
  const sparkMat = new MeshBasicMaterial({ color: SPARK });
  const sparks = new InstancedMesh(sparkGeo, sparkMat, 8);
  sparks.frustumCulled = false;
  sparks.visible = false;
  group.add(board, elf, hair, wires, bulbs, sparks);

  let pts: Point[] = [];
  let home: Point[] = [];
  let n = 5;
  let held = -1;
  let elapsed = 0;
  let limit = untangleTimeLimit(1);
  let reported = false;
  let glowing = false;
  let glowT = 0;
  let failing = false;
  let failT = 0;
  let lastCross = 1;

  function hitPlane(nx: number, ny: number): Point | null {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, ctx.camera as PerspectiveCamera);
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x, y: hit.y };
  }

  function writeBulbs() {
    bulbs.count = n;
    for (let i = 0; i < UNTANGLE_N_MAX; i++) {
      if (i >= n) {
        dummy.position.set(0, -8, 0);
        dummy.scale.setScalar(0.001);
      } else {
        dummy.position.set(pts[i].x, pts[i].y, STAGE_Z + 0.08);
        dummy.scale.setScalar(held === i ? 1.18 : 1);
      }
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
      const color = failing ? darkColor : glowing ? onColor : offColor;
      bulbs.setColorAt(i, color);
    }
    bulbs.instanceMatrix.needsUpdate = true;
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  }

  function writeWires() {
    const pos = wireGeo.getAttribute("position") as BufferAttribute;
    let o = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = (-dy / len) * WIRE_W;
      const py = (dx / len) * WIRE_W;
      const z = WIRE_Z;
      const quad = [
        a.x - px, a.y - py, z,
        a.x + px, a.y + py, z,
        b.x + px, b.y + py, z,
        a.x - px, a.y - py, z,
        b.x + px, b.y + py, z,
        b.x - px, b.y - py, z,
      ];
      for (const v of quad) {
        pos.array[o] = v;
        o += 1;
      }
    }
    pos.needsUpdate = true;
    wireGeo.setDrawRange(0, n * 6);
    wireGeo.computeBoundingSphere();
  }

  function writeSparks() {
    for (let i = 0; i < 8; i++) {
      const edge = i % n;
      const a = pts[edge];
      const b = pts[(edge + 1) % n];
      const u = 0.15 + (i % 4) * 0.22;
      dummy.position.set(
        a.x + (b.x - a.x) * u,
        a.y + (b.y - a.y) * u,
        STAGE_Z + 0.08,
      );
      dummy.scale.setScalar(failing ? 0.8 + Math.sin(failT * 28 + i) * 0.5 : 0.001);
      dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }

  function project(p: Point) {
    projected.set(p.x, p.y, STAGE_Z + 0.08).project(ctx.camera as PerspectiveCamera);
    return { nx: projected.x, ny: projected.y };
  }

  function probe() {
    lastCross = countCrossings(pts);
    ctx.probe.untangleCross = lastCross;
    ctx.probe.untangleN = n;
    ctx.probe.untangleHeld = held >= 0 ? 1 : 0;
    const i = held >= 0 ? held : farthestFromHome(pts, home);
    const cur = project(pts[i] ?? { x: 0, y: 1.4 });
    const goal = project(home[i] ?? { x: 0, y: 1.4 });
    ctx.probe.untangleNx = cur.nx;
    ctx.probe.untangleNy = cur.ny;
    ctx.probe.untangleTx = goal.nx;
    ctx.probe.untangleTy = goal.ny;
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    if (!glowing && !failing) ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Untangled!", untangleWinReason(n));
    else ctx.fail("Tangled!", untangleFailReason(lastCross));
  }

  function beginGlow() {
    if (glowing || failing || reported) return;
    glowing = true;
    glowT = 0;
    held = -1;
    wireMat.color.setHex(WIRE_ON);
    writeBulbs();
    ctx.playSfx("ok");
    probe();
  }

  function beginFail() {
    if (failing || glowing || reported) return;
    failing = true;
    failT = 0;
    held = -1;
    hair.visible = true;
    sparks.visible = true;
    wireMat.color.setHex(0x1a1210);
    ctx.playSfx("fail");
    probe();
  }

  function place(p: Point | null) {
    if (held < 0 || !p) return;
    pts[held] = clampToBoard(p.x, p.y);
    writeBulbs();
    writeWires();
    probe();
  }

  return {
    id: createUntangleLights.id,
    prompt: "Untangle!",
    start(level: number) {
      reported = false;
      glowing = false;
      failing = false;
      glowT = 0;
      failT = 0;
      held = -1;
      elapsed = 0;
      n = bulbCount(level);
      limit = untangleTimeLimit(level);
      home = homeLayout(n);
      pts = scrambleLayout(n, ctx.rng, minCrossings(level));
      hair.visible = false;
      hair.scale.set(1, 0.2, 1);
      sparks.visible = false;
      wireMat.color.setHex(WIRE_OFF);
      writeBulbs();
      writeWires();
      writeSparks();
      ctx.probe.taskId = createUntangleLights.id;
      ctx.scene.add(group);
      probe();
    },
    update(dt: number) {
      if (reported) return;
      if (glowing) {
        glowT += dt;
        const pulse = 1 + Math.sin(glowT * 18) * 0.08;
        for (let i = 0; i < n; i++) {
          dummy.position.set(pts[i].x, pts[i].y, STAGE_Z + 0.08);
          dummy.scale.setScalar(pulse);
          dummy.updateMatrix();
          bulbs.setMatrixAt(i, dummy.matrix);
          bulbs.setColorAt(i, onColor);
        }
        bulbs.instanceMatrix.needsUpdate = true;
        if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
        if (glowT >= GLOW_MS) finish(true);
        return;
      }
      if (failing) {
        failT += dt;
        hair.scale.y = 0.2 + Math.min(1, failT / 0.25) * 0.9;
        hair.rotation.z = Math.sin(failT * 14) * 0.12;
        writeSparks();
        writeBulbs();
        if (failT >= FAIL_MS) finish(false);
        return;
      }
      elapsed += dt;
      if (elapsed >= limit) {
        lastCross = countCrossings(pts);
        if (lightsClear(lastCross)) beginGlow();
        else beginFail();
        return;
      }
      probe();
    },
    onPointer(e) {
      if (reported || glowing || failing) return;
      if (e.type === "down") {
        const p = hitPlane(e.nx, e.ny);
        if (!p) return;
        held = nearestBulb(pts, p.x, p.y, UNTANGLE_PICK_R);
        writeBulbs();
        probe();
        return;
      }
      if (e.type === "move" || e.type === "drag" || e.type === "dragStart") {
        place(hitPlane(e.nx, e.ny));
        return;
      }
      if (e.type === "up" || e.type === "dragEnd" || e.type === "holdEnd" || e.type === "cancel") {
        held = -1;
        writeBulbs();
        probe();
        if (lightsClear(countCrossings(pts))) beginGlow();
      }
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      board.geometry.dispose();
      (board.material as MeshLambertMaterial).dispose();
      elf.geometry.dispose();
      (elf.material as MeshLambertMaterial).dispose();
      hair.geometry.dispose();
      (hair.material as MeshLambertMaterial).dispose();
      wireGeo.dispose();
      wireMat.dispose();
      bulbGeo.dispose();
      bulbMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      ctx.probe.untangleCross = 0;
      ctx.probe.untangleN = 0;
      ctx.probe.untangleHeld = 0;
      ctx.probe.untangleNx = 0;
      ctx.probe.untangleNy = 0;
      ctx.probe.untangleTx = 0;
      ctx.probe.untangleTy = 0;
    },
  };
};

createUntangleLights.id = "untangle-lights";
createUntangleLights.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Drag" : "Drag";
    return `${act} the bulbs until no wires cross. The lights switch on when the string is clear; time runs out if it stays knotted.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><path d="M28 36 L80 16 L132 36 L80 56 Z" fill="none" stroke="#1f6b3a" stroke-width="3"/><circle cx="28" cy="36" r="7" fill="#b13228"/><circle cx="80" cy="16" r="7" fill="#d4a017"/><circle cx="132" cy="36" r="7" fill="#b13228"/><circle cx="80" cy="56" r="7" fill="#d4a017"/><path d="M40 50h20" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/></svg>`,
};
