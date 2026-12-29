import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  CHIMNEY_SANTA_AMP,
  CHIMNEY_SLIDE_AMP,
  chimneyFailReason,
  chimneyMotion,
  chimneyNeeded,
  chimneyOpening,
  chimneySlideSpeed,
  chimneySwingSpeed,
  chimneyWinReason,
  dropHits,
  swingX,
  type ChimneyMotion,
} from "./rules";

const STAGE_Z = 4.55;
const HOUSE_H = 0.42;
const ROOF_Y = HOUSE_H + 0.05;
const CHIMNEY_H = 0.7;
const CHIMNEY_TOP = ROOF_Y + 0.08 + CHIMNEY_H;
const HANG_Y = 2.05;
const GRAVITY = 18;
const SINK_MS = 0.38;
const STUCK_MS = 0.62;

const BRICK = 0xa63d32;
const BRICK_DARK = 0x7a2a24;
const OPENING = 0x1a1210;
const ROOF = 0x5c3a28;
const SNOW = 0xeef3f8;
const SUIT = 0xb13228;
const SKIN = 0xf3d7ae;
const BOOT = 0x1a1614;
const BELT = 0x1a1614;
const FUR = 0xfff6e8;
const HAT = 0xb13228;
const ROPE = 0xc9a66b;

type Bucket = BufferGeometry[];
type Mode = "swing" | "drop" | "sink" | "stuck";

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

function makeHouse(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(1.35, HOUSE_H, 0.85), 0, HOUSE_H * 0.5, 0, BRICK);
  bake(bucket, new BoxGeometry(0.22, 0.22, 0.04), -0.28, 0.22, 0.44, 0x24365c);
  bake(bucket, new BoxGeometry(0.18, 0.2, 0.04), 0.32, 0.2, 0.44, OPENING);
  bake(bucket, new BoxGeometry(1.85, 0.12, 1.05), 0, ROOF_Y, 0, ROOF);
  bake(bucket, new BoxGeometry(1.95, 0.06, 1.12), 0, ROOF_Y + 0.08, 0, SNOW);
  bake(bucket, new SphereGeometry(0.09, 6, 4), -0.7, 0.04, 0.2, SNOW);
  bake(bucket, new SphereGeometry(0.07, 6, 4), 0.62, 0.03, -0.15, SNOW);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0, STAGE_Z);
  return mesh;
}

function makeChimney(opening: number): Mesh {
  const w = Math.max(opening + 0.18, 0.42);
  const d = 0.4;
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(w, CHIMNEY_H, d), 0, CHIMNEY_H * 0.5, 0, BRICK);
  bake(bucket, new BoxGeometry(w + 0.08, 0.08, d + 0.08), 0, CHIMNEY_H + 0.02, 0, BRICK_DARK);
  bake(bucket, new BoxGeometry(opening * 0.72, 0.07, opening * 0.55), 0, CHIMNEY_H + 0.07, 0, OPENING);
  bake(bucket, new BoxGeometry(0.08, CHIMNEY_H * 0.35, 0.03), -w * 0.22, CHIMNEY_H * 0.5, d * 0.52, BRICK_DARK);
  const mesh = meshOf(bucket);
  mesh.position.y = ROOF_Y + 0.06;
  mesh.position.z = STAGE_Z;
  return mesh;
}

function makeSantaBody(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.16, 0.2, 0.42, 8), 0, 0.08, 0, SUIT);
  bake(bucket, new BoxGeometry(0.34, 0.06, 0.22), 0, 0.02, 0, BELT);
  bake(bucket, new SphereGeometry(0.16, 8, 6), 0, 0.38, 0, SKIN);
  bake(bucket, new SphereGeometry(0.1, 6, 5), 0, 0.28, 0.12, FUR);
  bake(bucket, new ConeGeometry(0.16, 0.28, 8), 0, 0.6, 0, HAT);
  bake(bucket, new SphereGeometry(0.055, 6, 4), 0, 0.76, 0, FUR);
  bake(bucket, new CylinderGeometry(0.045, 0.045, 0.22, 6), 0.22, 0.12, 0, SUIT, 0, 0, Math.PI / 2);
  bake(bucket, new CylinderGeometry(0.045, 0.045, 0.22, 6), -0.22, 0.12, 0, SUIT, 0, 0, Math.PI / 2);
  return meshOf(bucket);
}

function makeSantaLegs(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.07, 0.08, 0.28, 6), 0.08, -0.24, 0, SUIT);
  bake(bucket, new CylinderGeometry(0.07, 0.08, 0.28, 6), -0.08, -0.24, 0, SUIT);
  bake(bucket, new BoxGeometry(0.12, 0.1, 0.16), 0.08, -0.4, 0.02, BOOT);
  bake(bucket, new BoxGeometry(0.12, 0.1, 0.16), -0.08, -0.4, 0.02, BOOT);
  return meshOf(bucket);
}

function makeRope(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.018, 0.018, 0.85, 5), 0, 0.52, 0, ROPE);
  return meshOf(bucket);
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.7,
    pz: 11.6,
    tx: 0,
    ty: 1.05,
    tz: STAGE_Z,
    fov: 48,
    portraitFov: 58,
  });
}

export const createChimneyDrop: TaskFactory = (ctx) => {
  const group = new Group();
  const roof = makeHouse();
  const santa = new Group();
  const body = makeSantaBody();
  const legs = makeSantaLegs();
  const rope = makeRope();
  santa.add(rope, body, legs);
  santa.position.z = STAGE_Z;
  group.add(roof, santa);

  let chimney: Mesh | null = null;
  let t = 0;
  let mode: Mode = "swing";
  let dropX = 0;
  let dropY = 0;
  let dropV = 0;
  let chimneyAtDrop = 0;
  let animT = 0;
  let landed = 0;
  let needed = chimneyNeeded(1);
  let opening = chimneyOpening(1);
  let reported = false;
  let santaMove: ChimneyMotion = { phase: 0, direction: 1, speed: chimneySwingSpeed(1) };
  let slideMove: ChimneyMotion = { phase: 1, direction: -1, speed: chimneySlideSpeed(1) };
  let difficulty = 1;

  function probe() {
    ctx.probe.santaX = santa.position.x;
    ctx.probe.chimneyX = chimney?.position.x ?? 0;
    ctx.probe.chimneyOpen = opening;
  }

  function placeSanta() {
    santaMove = chimneyMotion(chimneySwingSpeed(difficulty), ctx.rng);
    t = 0;
    mode = "swing";
    dropV = 0;
    body.visible = true;
    rope.visible = true;
    legs.rotation.z = 0;
    santa.position.y = HANG_Y;
    santa.position.x = santaMove.direction * swingX(santaMove.phase, CHIMNEY_SANTA_AMP, santaMove.speed);
    probe();
  }

  function rebuildChimney() {
    if (chimney) {
      group.remove(chimney);
      chimney.geometry.dispose();
      (chimney.material as MeshLambertMaterial).dispose();
    }
    chimney = makeChimney(opening);
    slideMove = chimneyMotion(chimneySlideSpeed(difficulty), ctx.rng);
    chimney.position.x = slideMove.direction * swingX(slideMove.phase, CHIMNEY_SLIDE_AMP, slideMove.speed);
    group.add(chimney);
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Dropped!", chimneyWinReason(needed));
    else ctx.fail("Missed!", chimneyFailReason(landed, needed));
  }

  function land(hit: boolean) {
    if (hit) {
      ctx.playSfx("ok");
      landed += 1;
      mode = "sink";
      animT = 0;
      dropX = chimney?.position.x ?? dropX;
      return;
    }
    ctx.playSfx("fail");
    mode = "stuck";
    animT = 0;
    body.visible = false;
    rope.visible = false;
    santa.position.x = chimney?.position.x ?? dropX;
    santa.position.y = CHIMNEY_TOP + 0.12;
  }

  return {
    id: createChimneyDrop.id,
    prompt: "Chimney!",
    start(level: number) {
      reported = false;
      difficulty = level;
      needed = chimneyNeeded(level);
      opening = chimneyOpening(level);
      landed = 0;
      rebuildChimney();
      placeSanta();
      ctx.probe.taskId = createChimneyDrop.id;
      ctx.scene.add(group);
    },
    update(dt: number) {
      if (reported) return;
      if (mode === "swing") {
        t += dt;
        santa.position.x =
          santaMove.direction * swingX(t + santaMove.phase, CHIMNEY_SANTA_AMP, santaMove.speed);
        santa.position.y = HANG_Y;
        if (chimney) {
          chimney.position.x =
            slideMove.direction * swingX(t + slideMove.phase, CHIMNEY_SLIDE_AMP, slideMove.speed);
        }
        probe();
        return;
      }
      if (mode === "drop") {
        dropV -= GRAVITY * dt;
        dropY += dropV * dt;
        santa.position.x = dropX;
        santa.position.y = dropY;
        probe();
        if (dropY <= CHIMNEY_TOP + 0.05) {
          land(dropHits(dropX, chimneyAtDrop, opening));
        }
        return;
      }
      if (mode === "sink") {
        animT += dt;
        santa.position.y = CHIMNEY_TOP + 0.2 - animT * 1.1;
        santa.position.x = chimney?.position.x ?? dropX;
        if (animT >= SINK_MS) {
          if (landed >= needed) {
            finish(true);
            return;
          }
          placeSanta();
        }
        return;
      }
      animT += dt;
      legs.rotation.z = Math.sin(animT * 16) * 0.55;
      santa.position.x = chimney?.position.x ?? dropX;
      if (animT >= STUCK_MS) finish(false);
    },
    onPointer(e) {
      if (reported || mode !== "swing") return;
      if (e.type !== "tap" && e.type !== "down") return;
      ctx.playSfx("drop");
      mode = "drop";
      dropX = santa.position.x;
      chimneyAtDrop = chimney?.position.x ?? 0;
      dropY = santa.position.y;
      dropV = 0.2;
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      if (chimney) {
        group.remove(chimney);
        chimney.geometry.dispose();
        (chimney.material as MeshLambertMaterial).dispose();
        chimney = null;
      }
      for (const mesh of [roof, body, legs, rope]) {
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
      }
      ctx.probe.santaX = 0;
      ctx.probe.chimneyX = 0;
      ctx.probe.chimneyOpen = 0;
    },
  };
};

createChimneyDrop.id = "chimney-drop";
createChimneyDrop.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Tap" : "Click";
    return `${act} when Santa is over the chimney. ${chimneyNeeded(1)} lined-up drops win; a miss beside the opening fails.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><rect x="18" y="52" width="124" height="10" rx="2" fill="#5c3a28"/><rect x="18" y="48" width="124" height="5" fill="#eef3f8"/><rect x="68" y="28" width="24" height="24" fill="#a63d32"/><rect x="74" y="26" width="12" height="6" fill="#1a1210"/><circle cx="80" cy="12" r="6" fill="#f3d7ae"/><path d="M74 12h12v14h-12z" fill="#b13228"/><path d="M80 18v16" stroke="#c9a66b" stroke-width="2"/><circle cx="118" cy="42" r="4" fill="#fff6e8"/><path d="M118 48c2 8 7 11 10 6" fill="none" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/></svg>`,
};
