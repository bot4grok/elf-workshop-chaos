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
  caughtMoving,
  elfSpeed,
  hideFailReason,
  hideLayout,
  hideTimedOut,
  hideTimeLimit,
  hideWinReason,
  holdOnElf,
  nextSantaPhase,
  reachedJar,
  santaDuration,
  santaLooking,
  type HideFail,
  type SantaPhase,
} from "./rules";

const STAGE_Z = 4.45;
const ELF_Y = 0.02;
const ELF_Z = STAGE_Z + 0.18;
const SANTA_Y = 0.42;
const SANTA_Z = STAGE_Z - 0.55;
const AWAY_YAW = 0.95;
const LOOK_YAW = -0.95;
const FAIL_MS = 0.72;
const SUIT = 0xb13228;
const SKIN = 0xf3d7ae;
const BOOT = 0x1a1614;
const BELT = 0x1a1614;
const FUR = 0xfff6e8;
const HAT = 0xb13228;
const ELF_GREEN = 0x1f6b3a;
const CREAM = 0xfff4dc;
const WOOD = 0x8a5a32;
const WOOD_DARK = 0x5a381c;
const JAR = 0xc36b2a;
const LID = 0x7a3b32;
const COOKIE = 0xe0a050;
const BROOM = 0xc9a66b;
const STRAW = 0xd4a017;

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

function makeElf(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.13, 0.17, 0.36, 7), 0, 0.22, 0, ELF_GREEN);
  bake(bucket, new SphereGeometry(0.11, 7, 5), 0, 0.46, 0, SKIN);
  bake(bucket, new ConeGeometry(0.13, 0.26, 7), 0, 0.66, 0, HAT);
  bake(bucket, new SphereGeometry(0.04, 5, 4), 0, 0.8, 0, CREAM);
  bake(bucket, new CylinderGeometry(0.04, 0.045, 0.2, 5), 0.16, 0.18, 0.04, ELF_GREEN, 0, 0, Math.PI / 2);
  bake(bucket, new CylinderGeometry(0.04, 0.045, 0.2, 5), -0.16, 0.18, 0.04, ELF_GREEN, 0, 0, Math.PI / 2);
  return meshOf(bucket);
}

function makeSantaBody(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.16, 0.2, 0.42, 8), 0, 0.08, 0, SUIT);
  bake(bucket, new BoxGeometry(0.34, 0.06, 0.22), 0, 0.02, 0, BELT);
  bake(bucket, new SphereGeometry(0.16, 8, 6), 0, 0.38, 0, SKIN);
  bake(bucket, new SphereGeometry(0.1, 6, 5), 0, 0.28, 0.12, FUR);
  bake(bucket, new ConeGeometry(0.16, 0.28, 8), 0, 0.6, 0, HAT);
  bake(bucket, new SphereGeometry(0.055, 6, 4), 0, 0.76, 0, FUR);
  bake(bucket, new CylinderGeometry(0.045, 0.045, 0.22, 6), -0.22, 0.12, 0, SUIT, 0, 0, Math.PI / 2);
  bake(bucket, new SphereGeometry(0.035, 5, 4), 0.05, 0.42, 0.13, BOOT);
  bake(bucket, new SphereGeometry(0.035, 5, 4), -0.05, 0.42, 0.13, BOOT);
  bake(bucket, new CylinderGeometry(0.07, 0.08, 0.28, 6), 0.08, -0.24, 0, SUIT);
  bake(bucket, new CylinderGeometry(0.07, 0.08, 0.28, 6), -0.08, -0.24, 0, SUIT);
  bake(bucket, new BoxGeometry(0.12, 0.1, 0.16), 0.08, -0.4, 0.02, BOOT);
  bake(bucket, new BoxGeometry(0.12, 0.1, 0.16), -0.08, -0.4, 0.02, BOOT);
  return meshOf(bucket);
}

function makeSantaArm(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.045, 0.045, 0.26, 6), 0, -0.1, 0, SUIT);
  bake(bucket, new SphereGeometry(0.05, 5, 4), 0, -0.24, 0, SKIN);
  const mesh = meshOf(bucket);
  mesh.position.set(0.22, 0.16, 0);
  return mesh;
}

function makeCrate(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(0.42, 0.28, 0.42), 0, 0.14, 0, WOOD);
  bake(bucket, new BoxGeometry(0.46, 0.04, 0.46), 0, 0.28, 0, WOOD_DARK);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0, STAGE_Z);
  return mesh;
}

function makeJar(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.13, 0.15, 0.32, 8), 0, 0.16, 0, JAR);
  bake(bucket, new CylinderGeometry(0.16, 0.16, 0.05, 8), 0, 0.34, 0, LID);
  bake(bucket, new SphereGeometry(0.035, 5, 4), 0, 0.4, 0, LID);
  bake(bucket, new SphereGeometry(0.04, 5, 4), 0.04, 0.12, 0.1, COOKIE);
  bake(bucket, new SphereGeometry(0.035, 5, 4), -0.03, 0.14, 0.09, COOKIE);
  return meshOf(bucket);
}

function makeBroom(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.018, 0.022, 0.55, 5), 0, 0.2, 0, BROOM);
  bake(bucket, new ConeGeometry(0.08, 0.2, 6), 0, -0.12, 0, STRAW);
  const mesh = meshOf(bucket);
  mesh.visible = false;
  return mesh;
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.85,
    pz: 11.2,
    tx: 0,
    ty: 0.7,
    tz: STAGE_Z,
    fov: 46,
    portraitFov: 58,
  });
}

const projected = new Vector3();

export const createHideElf: TaskFactory = (ctx) => {
  const group = new Group();
  const elf = makeElf();
  const santa = new Group();
  const santaBody = makeSantaBody();
  const santaArm = makeSantaArm();
  santa.add(santaBody, santaArm);
  const crate = makeCrate();
  const jar = makeJar();
  const broom = makeBroom();
  group.add(elf, santa, crate, jar, broom);

  let held = false;
  let elfX = -1.15;
  let jarX = 1.18;
  let santaX = 0.35;
  let walkT = 0;
  let elapsed = 0;
  let limit = hideTimeLimit(1);
  let speed = elfSpeed(1);
  let difficulty = 1;
  let phase: SantaPhase = "away";
  let phaseT = 0;
  let phaseDur = 1;
  let reported = false;
  let failing = false;
  let failT = 0;
  let failWhy: HideFail = "caught";
  let jarHomeX = 1.18;
  let jarHomeY = 0.32;

  function place() {
    elf.position.set(elfX, ELF_Y, ELF_Z);
    elf.rotation.y = 0.15;
    santa.position.set(santaX, SANTA_Y, SANTA_Z);
    santa.rotation.y = AWAY_YAW;
    crate.position.x = jarX;
    jar.position.set(jarX, jarHomeY, STAGE_Z);
    broom.position.set(elfX + 0.16, ELF_Y + 0.18, ELF_Z + 0.04);
    broom.rotation.z = 0.35;
    broom.visible = false;
  }

  function probe() {
    ctx.probe.hideHeld = held ? 1 : 0;
    ctx.probe.hideLook = santaLooking(phase) ? 1 : 0;
    ctx.probe.hideWarn = phase === "warn" ? 1 : 0;
    ctx.probe.hideElfX = elfX;
    ctx.probe.hideJarX = jarX;
    projected.set(elfX, ELF_Y + 0.4, ELF_Z).project(ctx.camera as PerspectiveCamera);
    ctx.probe.hideNx = projected.x;
    ctx.probe.hideNy = projected.y;
  }

  function setPhase(next: SantaPhase) {
    phase = next;
    phaseT = 0;
    phaseDur = santaDuration(phase, difficulty, ctx.rng);
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Hidden!", hideWinReason());
    else ctx.fail(failWhy === "caught" ? "Caught!" : "Too slow!", hideFailReason(failWhy));
  }

  function beginFail(why: HideFail) {
    if (failing || reported) return;
    failWhy = why;
    failing = true;
    failT = 0;
    held = false;
    broom.visible = true;
    ctx.playSfx("fail");
    probe();
  }

  return {
    id: createHideElf.id,
    prompt: "Hide!",
    start(level: number) {
      reported = false;
      failing = false;
      failT = 0;
      failWhy = "caught";
      held = false;
      walkT = 0;
      elapsed = 0;
      difficulty = level;
      limit = hideTimeLimit(level);
      speed = elfSpeed(level);
      const layout = hideLayout(ctx.rng);
      elfX = layout.elfX;
      jarX = layout.jarX;
      santaX = layout.santaX;
      jarHomeX = jarX;
      jarHomeY = 0.32;
      setPhase("away");
      place();
      ctx.probe.taskId = createHideElf.id;
      ctx.scene.add(group);
      probe();
    },
    update(dt: number) {
      if (reported) return;
      if (failing) {
        failT += dt;
        santa.rotation.y += (LOOK_YAW - santa.rotation.y) * Math.min(1, dt * 8);
        santaArm.rotation.z = Math.sin(failT * 16) * 0.7;
        const steal = Math.min(1, failT / 0.45);
        jar.position.x = jarHomeX + (santaX + 0.18 - jarHomeX) * steal;
        jar.position.y = jarHomeY + (SANTA_Y + 0.22 - jarHomeY) * steal;
        broom.position.set(elfX + 0.18, ELF_Y + 0.16, ELF_Z + 0.05);
        broom.rotation.z = 0.4 + Math.sin(failT * 10) * 0.08;
        elf.rotation.y = -0.4;
        if (failT >= FAIL_MS) finish(false);
        return;
      }
      elapsed += dt;
      phaseT += dt;
      if (phaseT >= phaseDur) setPhase(nextSantaPhase(phase));
      const yaw = santaLooking(phase) || phase === "warn" ? LOOK_YAW : AWAY_YAW;
      santa.rotation.y += (yaw - santa.rotation.y) * Math.min(1, dt * 5.5);
      if (held) {
        elf.scale.y = 0.82;
        elf.position.y = ELF_Y - 0.04;
      } else {
        elf.scale.y = 1;
        walkT += dt;
        elfX += speed * dt;
        elf.position.y = ELF_Y + Math.abs(Math.sin(walkT * 9)) * 0.05;
        elf.rotation.z = Math.sin(walkT * 9) * 0.08;
      }
      elf.position.x = elfX;
      broom.position.x = elfX + 0.18;
      if (reachedJar(elfX, jarX)) {
        probe();
        finish(true);
        return;
      }
      if (caughtMoving(santaLooking(phase), held)) {
        beginFail("caught");
        return;
      }
      if (hideTimedOut(elapsed, limit)) {
        beginFail("time");
        return;
      }
      probe();
    },
    onPointer(e) {
      if (reported || failing) return;
      if (e.type === "holdStart") {
        projected.set(elfX, ELF_Y + 0.4, ELF_Z).project(ctx.camera as PerspectiveCamera);
        if (holdOnElf(e.nx, e.ny, projected.x, projected.y)) held = true;
        probe();
        return;
      }
      if (e.type === "holdEnd" || e.type === "cancel") {
        held = false;
        probe();
      }
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      for (const mesh of [elf, santaBody, santaArm, crate, jar, broom]) {
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
      }
      ctx.probe.hideHeld = 0;
      ctx.probe.hideLook = 0;
      ctx.probe.hideWarn = 0;
      ctx.probe.hideElfX = 0;
      ctx.probe.hideJarX = 0;
      ctx.probe.hideNx = 0;
      ctx.probe.hideNy = 0;
    },
  };
};

createHideElf.id = "hide-elf";
createHideElf.tutorial = {
  body() {
    return "Hold on the elf while Santa looks; release when he turns away so the elf can sneak to the cookie jar.";
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><circle cx="28" cy="40" r="10" fill="#1f6b3a"/><polygon points="20,30 28,18 36,30" fill="#b13228"/><rect x="68" y="34" width="16" height="20" rx="6" fill="#c36b2a"/><rect x="66" y="30" width="20" height="6" fill="#7a3b32"/><circle cx="128" cy="28" r="12" fill="#b13228"/><circle cx="124" cy="26" r="6" fill="#f3d7ae"/><path d="M18 56h20M112 22l-16 6" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/></svg>`,
};
