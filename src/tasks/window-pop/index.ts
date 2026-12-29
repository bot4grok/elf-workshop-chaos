import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  OctahedronGeometry,
  PerspectiveCamera,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  POP_MAX_ONSCREEN,
  POP_SPAWN_Z,
  POP_TAP_RADIUS,
  popCleared,
  popFailReason,
  popGap,
  popHitsAllowed,
  popMaxOnscreen,
  popNeeded,
  popReachedWindow,
  popScale,
  popSmashed,
  popSpawn,
  popTapHits,
  popWinReason,
  shouldSpawnGolden,
  windowHitCounts,
  type PopKind,
} from "./rules";

const STAGE_Z = 4.4;
const WOOD = 0x5c3a28;
const WOOD_DARK = 0x3a2418;
const SNOW = 0xeef3f8;
const GOLD = 0xd4a017;
const SPLAT = 0xf4f7fb;
const HOLE = 0x1a1210;
const MITTEN = 0xb13228;
const SPLAT_MS = 0.7;

type Bucket = BufferGeometry[];

type Ball = {
  live: boolean;
  kind: PopKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  speed: number;
  slot: number;
};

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

function meshOf(bucket: Bucket, basic = false): Mesh {
  const mat = basic
    ? new MeshBasicMaterial({ vertexColors: true })
    : new MeshLambertMaterial({ vertexColors: true });
  return new Mesh(merge(bucket), mat);
}

function makeWindow(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(2.55, 0.16, 0.16), 0, 2.55, 0, WOOD);
  bake(bucket, new BoxGeometry(2.55, 0.22, 0.2), 0, 0.72, 0, WOOD_DARK);
  bake(bucket, new BoxGeometry(0.16, 1.9, 0.16), -1.2, 1.64, 0, WOOD);
  bake(bucket, new BoxGeometry(0.16, 1.9, 0.16), 1.2, 1.64, 0, WOOD);
  bake(bucket, new BoxGeometry(0.1, 1.7, 0.08), 0, 1.64, 0, WOOD);
  bake(bucket, new BoxGeometry(2.2, 0.08, 0.08), 0, 1.64, 0, WOOD);
  bake(bucket, new BoxGeometry(2.6, 0.08, 0.28), 0, 0.84, 0.06, SNOW);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0, STAGE_Z);
  return mesh;
}

function makeSplat(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(2.3, 1.85, 0.04), 0, 1.64, 0, SPLAT);
  bake(bucket, new SphereGeometry(0.55, 8, 6), -0.55, 1.9, 0.04, SNOW);
  bake(bucket, new SphereGeometry(0.4, 7, 5), 0.6, 1.35, 0.04, SNOW);
  bake(bucket, new SphereGeometry(0.28, 6, 5), 0.15, 2.15, 0.04, SNOW);
  const mesh = meshOf(bucket, true);
  mesh.position.set(0, 0, STAGE_Z + 0.12);
  mesh.visible = false;
  return mesh;
}

function makeHole(): Mesh {
  const geo = new SphereGeometry(1, 10, 8);
  const mat = new MeshBasicMaterial({ color: HOLE });
  const mesh = new Mesh(geo, mat);
  mesh.scale.set(0.08, 0.08, 0.04);
  mesh.position.set(0.1, 1.6, STAGE_Z + 0.18);
  mesh.visible = false;
  return mesh;
}

function makeMitten(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(0.28, 0.18, 0.12), 0, 0, 0, MITTEN);
  bake(bucket, new BoxGeometry(0.1, 0.14, 0.1), 0.16, 0.04, 0, MITTEN);
  const mesh = meshOf(bucket);
  mesh.position.set(-0.7, 1.35, STAGE_Z + 0.22);
  mesh.visible = false;
  return mesh;
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.85,
    pz: 11.3,
    tx: 0,
    ty: 1.55,
    tz: STAGE_Z,
    fov: 48,
    portraitFov: 58,
  });
}

const dummy = new Object3D();
const projected = new Vector3();

export const createWindowPop: TaskFactory = (ctx) => {
  const group = new Group();
  const windowFrame = makeWindow();
  const snowGeo = new SphereGeometry(1, 8, 6);
  const snowMat = new MeshLambertMaterial({ color: SNOW });
  const flakes = new InstancedMesh(snowGeo, snowMat, POP_MAX_ONSCREEN);
  flakes.frustumCulled = false;
  const goldGeo = new OctahedronGeometry(1, 0);
  const goldMat = new MeshLambertMaterial({ color: GOLD });
  const golden = new Mesh(goldGeo, goldMat);
  golden.visible = false;
  golden.frustumCulled = false;
  const splat = makeSplat();
  const hole = makeHole();
  const mitten = makeMitten();
  group.add(windowFrame, flakes, golden, splat, hole, mitten);

  const balls: Ball[] = Array.from({ length: POP_MAX_ONSCREEN }, (_, slot) => ({
    live: false,
    kind: "snow",
    x: 0,
    y: 0,
    z: POP_SPAWN_Z,
    vx: 0,
    speed: 0,
    slot,
  }));

  let spawnWait = 0;
  let spawnIndex = 0;
  let popped = 0;
  let hits = 0;
  let goldPopped = 0;
  let goldSpawned = false;
  let needed = popNeeded(1);
  let allowed = popHitsAllowed(1);
  let gap = popGap(1);
  let cap = popMaxOnscreen(1);
  let difficulty = 1;
  let reported = false;
  let wiping = false;
  let wipeT = 0;

  function hideSlot(slot: number) {
    dummy.position.set(0, -8, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    flakes.setMatrixAt(slot, dummy.matrix);
    flakes.instanceMatrix.needsUpdate = true;
  }

  function writeFlakes() {
    for (const ball of balls) {
      if (!ball.live || ball.kind === "golden") {
        hideSlot(ball.slot);
        continue;
      }
      dummy.position.set(ball.x, ball.y, ball.z);
      dummy.scale.setScalar(popScale(ball.z));
      dummy.updateMatrix();
      flakes.setMatrixAt(ball.slot, dummy.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;
  }

  function writeGolden() {
    const ball = balls.find((b) => b.live && b.kind === "golden");
    if (!ball) {
      golden.visible = false;
      return;
    }
    const s = popScale(ball.z) * 1.15;
    golden.visible = true;
    golden.position.set(ball.x, ball.y, ball.z);
    golden.scale.setScalar(s);
    golden.rotation.y += 0.04;
  }

  function projectBall(ball: Ball) {
    projected.set(ball.x, ball.y, ball.z).project(ctx.camera as PerspectiveCamera);
    return { nx: projected.x, ny: projected.y };
  }

  function probe() {
    ctx.probe.popPopped = popped;
    ctx.probe.popHits = hits;
    let best: Ball | null = null;
    for (const ball of balls) {
      if (!ball.live) continue;
      if (!best || ball.z > best.z) best = ball;
    }
    if (!best) {
      ctx.probe.popNx = 0;
      ctx.probe.popNy = 0;
      ctx.probe.popLive = 0;
      return;
    }
    const p = projectBall(best);
    ctx.probe.popNx = p.nx;
    ctx.probe.popNy = p.ny;
    ctx.probe.popLive = 1;
  }

  function liveCount() {
    let n = 0;
    for (const ball of balls) if (ball.live) n += 1;
    return n;
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Popped!", popWinReason(needed, goldPopped));
    else ctx.fail("Splat!", popFailReason(popped, needed));
  }

  function kill(ball: Ball) {
    ball.live = false;
    if (ball.kind === "golden") golden.visible = false;
    hideSlot(ball.slot);
  }

  function beginWipe() {
    wiping = true;
    wipeT = 0;
    splat.visible = true;
    hole.visible = true;
    mitten.visible = true;
    hole.scale.set(0.08, 0.08, 0.04);
    mitten.position.set(-0.7, 1.35, STAGE_Z + 0.22);
    ctx.playSfx("fail");
  }

  function spawn() {
    if (wiping || reported || liveCount() >= cap) return;
    const slot = balls.findIndex((b) => !b.live);
    if (slot < 0) return;
    const kind: PopKind = shouldSpawnGolden(spawnIndex, goldSpawned, ctx.rng) ? "golden" : "snow";
    if (kind === "golden") goldSpawned = true;
    const next = popSpawn(difficulty, kind, ctx.rng);
    const ball = balls[slot];
    ball.live = true;
    ball.kind = kind;
    ball.x = next.x;
    ball.y = next.y;
    ball.z = POP_SPAWN_Z;
    ball.vx = next.vx;
    ball.speed = next.speed;
    spawnIndex += 1;
    spawnWait = gap * (0.92 + ctx.rng.float(0, 0.16));
  }

  function popAt(nx: number, ny: number): boolean {
    let best: Ball | null = null;
    let bestD = POP_TAP_RADIUS;
    for (const ball of balls) {
      if (!ball.live) continue;
      const p = projectBall(ball);
      const d = Math.hypot(nx - p.nx, ny - p.ny);
      const radius = POP_TAP_RADIUS + popScale(ball.z) * 0.12;
      if (popTapHits(nx, ny, p.nx, p.ny, radius) && d <= bestD) {
        best = ball;
        bestD = d;
      }
    }
    if (!best) return false;
    ctx.playSfx("drop");
    if (best.kind === "golden") goldPopped += 1;
    popped += 1;
    kill(best);
    probe();
    if (popCleared(popped, needed)) finish(true);
    return true;
  }

  for (let i = 0; i < POP_MAX_ONSCREEN; i++) hideSlot(i);

  return {
    id: createWindowPop.id,
    prompt: "Pop!",
    start(level: number) {
      reported = false;
      wiping = false;
      wipeT = 0;
      difficulty = level;
      needed = popNeeded(level);
      allowed = popHitsAllowed(level);
      gap = popGap(level);
      cap = popMaxOnscreen(level);
      spawnWait = 0.35;
      spawnIndex = 0;
      popped = 0;
      hits = 0;
      goldPopped = 0;
      goldSpawned = false;
      splat.visible = false;
      hole.visible = false;
      mitten.visible = false;
      golden.visible = false;
      for (const ball of balls) {
        ball.live = false;
        hideSlot(ball.slot);
      }
      ctx.probe.taskId = createWindowPop.id;
      ctx.probe.popPopped = 0;
      ctx.probe.popHits = 0;
      ctx.probe.popLive = 0;
      ctx.scene.add(group);
      probe();
    },
    update(dt: number) {
      if (reported) return;
      if (wiping) {
        wipeT += dt;
        const t = Math.min(1, wipeT / SPLAT_MS);
        const r = 0.08 + t * 0.55;
        hole.scale.set(r, r, 0.05);
        mitten.position.x = -0.7 + t * 1.15;
        mitten.position.y = 1.35 + Math.sin(t * 6) * 0.12;
        if (wipeT >= SPLAT_MS) finish(false);
        return;
      }
      spawnWait -= dt;
      if (spawnWait <= 0) spawn();
      for (const ball of balls) {
        if (!ball.live) continue;
        ball.z += ball.speed * dt;
        ball.x += ball.vx * dt;
        if (popReachedWindow(ball.z)) {
          const kind = ball.kind;
          kill(ball);
          if (!windowHitCounts(kind)) continue;
          hits += 1;
          ctx.playSfx("fail");
          if (popSmashed(hits, allowed)) {
            beginWipe();
            probe();
            return;
          }
        }
      }
      writeFlakes();
      writeGolden();
      probe();
    },
    onPointer(e) {
      if (reported || wiping) return;
      if (e.type !== "tap" && e.type !== "down") return;
      popAt(e.nx, e.ny);
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      windowFrame.geometry.dispose();
      (windowFrame.material as MeshLambertMaterial).dispose();
      snowGeo.dispose();
      snowMat.dispose();
      goldGeo.dispose();
      goldMat.dispose();
      splat.geometry.dispose();
      (splat.material as MeshBasicMaterial).dispose();
      hole.geometry.dispose();
      (hole.material as MeshBasicMaterial).dispose();
      mitten.geometry.dispose();
      (mitten.material as MeshLambertMaterial).dispose();
      ctx.probe.popNx = 0;
      ctx.probe.popNy = 0;
      ctx.probe.popPopped = 0;
      ctx.probe.popHits = 0;
      ctx.probe.popLive = 0;
    },
  };
};

createWindowPop.id = "window-pop";
createWindowPop.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Tap" : "Click";
    return `${act} snowballs before they hit the window. Pop ${popNeeded(1)} to win; three hits smash the glass. A golden one is bonus, not a hit.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><rect x="44" y="10" width="72" height="52" fill="none" stroke="#fff6e8" stroke-width="4"/><rect x="78" y="10" width="4" height="52" fill="#fff6e8"/><rect x="44" y="34" width="72" height="4" fill="#fff6e8"/><circle cx="62" cy="28" r="8" fill="#eef3f8"/><polygon points="108,22 116,30 108,38 100,30" fill="#d4a017"/><circle cx="130" cy="48" r="4" fill="#fff6e8"/><path d="M130 54c2 8 7 11 10 6" fill="none" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/></svg>`,
};
