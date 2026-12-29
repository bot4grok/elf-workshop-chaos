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
  FEED_GRAVITY,
  FEED_MOUTH_Y,
  FEED_NOSE_Y,
  FEED_START_Y,
  carrotArrived,
  carrotLaunch,
  feedCleared,
  feedFailReason,
  feedJudge,
  feedMissLimit,
  feedNeeded,
  feedSmashed,
  feedWinReason,
  mouthRadius,
  mouthWindow,
  type FeedHit,
} from "./rules";

const STAGE_Z = 4.4;
const BROWN = 0x7a4a28;
const BROWN_DARK = 0x4a2c18;
const CREAM = 0xf3d7ae;
const NOSE = 0xb13228;
const NOSE_FLASH = 0xff4a3a;
const CARROT = 0xe07020;
const LEAF = 0x1f6b3a;
const MOUTH = 0x1a1210;
const SNOW = 0xeef3f8;
const FLASH_MS = 0.45;
const BOUNCE_MS = 0.62;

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

function makeRudolph(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.32, 0.38, 0.7, 8), 0, 0.95, 0, BROWN);
  bake(bucket, new SphereGeometry(0.36, 8, 6), 0, 1.52, 0.08, BROWN);
  bake(bucket, new SphereGeometry(0.1, 6, 5), -0.22, 1.58, 0.28, CREAM);
  bake(bucket, new SphereGeometry(0.1, 6, 5), 0.22, 1.58, 0.28, CREAM);
  bake(bucket, new CylinderGeometry(0.04, 0.05, 0.55, 5), -0.22, 2.05, 0.02, BROWN_DARK, 0, 0, 0.45);
  bake(bucket, new CylinderGeometry(0.04, 0.05, 0.55, 5), 0.22, 2.05, 0.02, BROWN_DARK, 0, 0, -0.45);
  bake(bucket, new CylinderGeometry(0.03, 0.03, 0.28, 5), -0.38, 2.22, 0.02, BROWN_DARK, 0, 0, 1.1);
  bake(bucket, new CylinderGeometry(0.03, 0.03, 0.28, 5), 0.38, 2.22, 0.02, BROWN_DARK, 0, 0, -1.1);
  bake(bucket, new BoxGeometry(0.7, 0.08, 0.55), 0, 0.58, 0, SNOW);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0, STAGE_Z);
  return mesh;
}

function makeMouth(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(0.42, 0.22, 0.12), 0, 0, 0, MOUTH);
  const mesh = meshOf(bucket);
  mesh.position.set(0, FEED_MOUTH_Y, STAGE_Z + 0.28);
  return mesh;
}

function makeNose(): Mesh {
  const geo = new SphereGeometry(0.12, 8, 6);
  const mat = new MeshLambertMaterial({ color: NOSE });
  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, FEED_NOSE_Y, STAGE_Z + 0.38);
  return mesh;
}

function makeCarrot(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new ConeGeometry(0.09, 0.42, 7), 0, 0.08, 0, CARROT);
  bake(bucket, new ConeGeometry(0.07, 0.16, 5), 0, 0.32, 0, LEAF);
  bake(bucket, new ConeGeometry(0.05, 0.14, 5), 0.05, 0.3, 0, LEAF, 0, 0, 0.5);
  const mesh = meshOf(bucket);
  mesh.position.set(0, FEED_START_Y, STAGE_Z + 0.2);
  return mesh;
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.9,
    pz: 11.4,
    tx: 0,
    ty: 1.35,
    tz: STAGE_Z,
    fov: 48,
    portraitFov: 58,
  });
}

const projected = new Vector3();

export const createFeedRudolph: TaskFactory = (ctx) => {
  const group = new Group();
  const body = makeRudolph();
  const mouth = makeMouth();
  const nose = makeNose();
  const carrot = makeCarrot();
  const noseMat = nose.material as MeshLambertMaterial;
  group.add(body, mouth, nose, carrot);

  let open = true;
  let mouthT = 0;
  let mouthDur = 1;
  let flying = false;
  let ready = true;
  let cx = 0;
  let cy = FEED_START_Y;
  let vx = 0;
  let vy = 0;
  let fed = 0;
  let misses = 0;
  let needed = feedNeeded(1);
  let missLimit = feedMissLimit(1);
  let radius = mouthRadius(1);
  let difficulty = 1;
  let reported = false;
  let flashing = 0;
  let bouncing = false;
  let bounceT = 0;
  let lastHit: FeedHit = "closed";
  let spawnWait = 0;

  function setMouth(next: boolean) {
    open = next;
    mouthDur = mouthWindow(difficulty, ctx.rng, open);
    mouthT = 0;
    mouth.scale.set(open ? 1 : 0.55, open ? 1 : 0.18, 1);
  }

  function parkCarrot() {
    flying = false;
    ready = true;
    cx = ctx.rng.float(-0.16, 0.16);
    cy = FEED_START_Y;
    vx = 0;
    vy = 0;
    carrot.visible = true;
    carrot.rotation.z = 0.35;
    carrot.position.set(cx, cy, STAGE_Z + 0.2);
  }

  function probe() {
    ctx.probe.feedFed = fed;
    ctx.probe.feedMisses = misses;
    ctx.probe.feedMouth = open ? 1 : 0;
    ctx.probe.feedReady = ready && !flying ? 1 : 0;
    projected.set(cx, cy, STAGE_Z + 0.2).project(ctx.camera as PerspectiveCamera);
    ctx.probe.feedNx = projected.x;
    ctx.probe.feedNy = projected.y;
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Fed!", feedWinReason(needed));
    else ctx.fail("Missed!", feedFailReason(fed, needed, lastHit));
  }

  function miss(hit: FeedHit) {
    lastHit = hit;
    misses += 1;
    flashing = FLASH_MS;
    noseMat.color.setHex(NOSE_FLASH);
    ctx.playSfx("fail");
    flying = false;
    ready = false;
    carrot.visible = false;
    if (feedSmashed(misses, missLimit)) {
      bouncing = true;
      bounceT = 0;
      carrot.visible = true;
      return;
    }
    spawnWait = 0.35;
  }

  function landMouth() {
    ctx.playSfx("ok");
    fed += 1;
    flying = false;
    ready = false;
    carrot.visible = false;
    ctx.probe.feedFed = fed;
    if (feedCleared(fed, needed)) {
      finish(true);
      return;
    }
    spawnWait = 0.28;
  }

  return {
    id: createFeedRudolph.id,
    prompt: "Feed!",
    start(level: number) {
      reported = false;
      bouncing = false;
      bounceT = 0;
      flashing = 0;
      difficulty = level;
      needed = feedNeeded(level);
      missLimit = feedMissLimit(level);
      radius = mouthRadius(level);
      fed = 0;
      misses = 0;
      spawnWait = 0;
      lastHit = "closed";
      noseMat.color.setHex(NOSE);
      setMouth(true);
      parkCarrot();
      ctx.probe.taskId = createFeedRudolph.id;
      ctx.scene.add(group);
      probe();
    },
    update(dt: number) {
      if (reported) return;
      if (flashing > 0) {
        flashing -= dt;
        if (flashing <= 0) noseMat.color.setHex(NOSE);
      }
      if (bouncing) {
        bounceT += dt;
        carrot.position.y = FEED_NOSE_Y - bounceT * 1.4;
        carrot.position.x = Math.sin(bounceT * 18) * 0.35;
        carrot.rotation.z += dt * 8;
        if (bounceT >= BOUNCE_MS) finish(false);
        return;
      }
      mouthT += dt;
      if (mouthT >= mouthDur) setMouth(!open);
      if (spawnWait > 0) {
        spawnWait -= dt;
        if (spawnWait <= 0) parkCarrot();
      }
      if (flying) {
        vy -= FEED_GRAVITY * dt;
        cx += vx * dt;
        cy += vy * dt;
        carrot.position.set(cx, cy, STAGE_Z + 0.2);
        carrot.rotation.z = Math.atan2(vx, vy) - 0.2;
        if (carrotArrived(cy)) {
          const hit = feedJudge(cx, cy, open, radius);
          if (hit === "mouth") landMouth();
          else miss(hit);
        } else if (cy < 0.1) {
          miss("wide");
        }
      }
      probe();
    },
    onPointer(e) {
      if (reported || bouncing || flying || !ready) return;
      if (e.type !== "swipe" || e.direction !== "up") return;
      const avgVy = e.duration > 1 ? ((e.y - e.startY) / e.duration) * 1000 : e.vy;
      const avgVx = e.duration > 1 ? ((e.x - e.startX) / e.duration) * 1000 : e.vx;
      const launch = carrotLaunch(avgVy, avgVx);
      vx = launch.vx;
      vy = launch.vy;
      flying = true;
      ready = false;
      ctx.playSfx("drop");
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      for (const mesh of [body, mouth, carrot]) {
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
      }
      nose.geometry.dispose();
      noseMat.dispose();
      ctx.probe.feedNx = 0;
      ctx.probe.feedNy = 0;
      ctx.probe.feedFed = 0;
      ctx.probe.feedMisses = 0;
      ctx.probe.feedMouth = 0;
      ctx.probe.feedReady = 0;
    },
  };
};

createFeedRudolph.id = "feed-rudolph";
createFeedRudolph.tutorial = {
  body() {
    return `Flick a carrot up into Rudolph's mouth while it is open. Feed him ${feedNeeded(1)} carrots; two misses fail. A closed mouth or his nose is a miss.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><circle cx="80" cy="22" r="14" fill="#7a4a28"/><circle cx="80" cy="28" r="5" fill="#b13228"/><rect x="72" y="32" width="16" height="8" fill="#1a1210"/><polygon points="78,62 82,62 80,48" fill="#e07020"/><path d="M80 46v-8" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/><path d="M74 18l-10-10M86 18l10-10" stroke="#4a2c18" stroke-width="3" stroke-linecap="round"/></svg>`,
};
