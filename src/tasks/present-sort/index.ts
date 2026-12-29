import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  SORT_END_Y,
  SORT_HEX,
  SORT_NEEDED_MAX,
  SORT_SEND_MS,
  SORT_START_Y,
  sortFailReason,
  sortFellOff,
  sortGap,
  sortNeeded,
  sortPlan,
  sortSpawn,
  sortSwipe,
  sortWinReason,
  type SortColor,
  type SortKind,
} from "./rules";

const STAGE_Z = 4.35;
const CHUTE_TILT = 0.62;
const CHUTE_LEN = 2.35;
const CHUTE_THICK = 0.08;
const CHUTE_CY = 1.55;
const CHUTE_CZ = -0.28;
const PRESENT_LIFT = 0.22;
const BIN_X = 0.95;
const BIN_Y = 0.38;
const BIN_Z = STAGE_Z + 0.98;
const BURST_MS = 0.7;
const WOOD = 0x6a4328;
const WOOD_DARK = 0x3a2418;
const SACK_NICE = 0x1f6b3a;
const SACK_NAUGHTY = 0x2a2422;
const COAL = 0x1a1614;
const ELF_GREEN = 0x1f6b3a;
const SKIN = 0xf3d7ae;
const HAT = 0xb13228;
const CREAM = 0xfff6e8;
const CHUTE_SIN = Math.sin(CHUTE_TILT);
const CHUTE_COS = Math.cos(CHUTE_TILT);

type Bucket = BufferGeometry[];
type Mode = "slide" | "send";

type Slot = {
  live: boolean;
  kind: SortKind;
  color: SortColor;
  y: number;
  x: number;
  speed: number;
  mode: Mode;
  sendT: number;
  fromX: number;
  fromY: number;
  side: 1 | -1;
  group: Group;
  coal: Mesh;
};

function chuteSurface(u: number): { y: number; z: number } {
  const s = u * 2 - 1;
  const lz = s * (CHUTE_LEN / 2);
  const ly = CHUTE_THICK / 2;
  return {
    y: CHUTE_CY + ly * CHUTE_COS - lz * CHUTE_SIN,
    z: STAGE_Z + CHUTE_CZ + ly * CHUTE_SIN + lz * CHUTE_COS,
  };
}

function chuteU(y: number): number {
  return (SORT_START_Y - y) / (SORT_START_Y - SORT_END_Y);
}

function onChute(y: number, x: number): { x: number; y: number; z: number } {
  const surf = chuteSurface(chuteU(y));
  return {
    x,
    y: surf.y + PRESENT_LIFT * CHUTE_COS,
    z: surf.z + PRESENT_LIFT * CHUTE_SIN,
  };
}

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

function makeChute(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(0.92, CHUTE_THICK, CHUTE_LEN), 0, CHUTE_CY, CHUTE_CZ, WOOD, CHUTE_TILT, 0, 0);
  bake(bucket, new BoxGeometry(0.08, 0.16, 2.28), -0.46, CHUTE_CY + 0.03, CHUTE_CZ, WOOD_DARK, CHUTE_TILT, 0, 0);
  bake(bucket, new BoxGeometry(0.08, 0.16, 2.28), 0.46, CHUTE_CY + 0.03, CHUTE_CZ, WOOD_DARK, CHUTE_TILT, 0, 0);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0, STAGE_Z);
  return mesh;
}

function makeBins(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(0.7, 0.12, 0.55), -BIN_X, 0.06, 0, WOOD_DARK);
  bake(bucket, new CylinderGeometry(0.28, 0.34, 0.42, 8), -BIN_X, 0.22, -0.04, SACK_NICE);
  bake(bucket, new SphereGeometry(0.1, 6, 5), -BIN_X, 0.46, 0.06, 0xd4a017);
  bake(bucket, new BoxGeometry(0.7, 0.12, 0.55), BIN_X, 0.06, 0, WOOD_DARK);
  bake(bucket, new CylinderGeometry(0.28, 0.34, 0.42, 8), BIN_X, 0.22, -0.04, SACK_NAUGHTY);
  bake(bucket, new SphereGeometry(0.09, 5, 4), BIN_X, 0.44, 0.05, COAL);
  const mesh = meshOf(bucket);
  mesh.position.set(0, BIN_Y, BIN_Z);
  return mesh;
}

function makeElf(): Mesh {
  const bucket: Bucket = [];
  bake(bucket, new CylinderGeometry(0.14, 0.18, 0.38, 7), 0, 0.22, 0, ELF_GREEN);
  bake(bucket, new SphereGeometry(0.12, 7, 5), 0, 0.48, 0, SKIN);
  bake(bucket, new ConeGeometry(0.14, 0.28, 7), 0, 0.68, 0, HAT);
  bake(bucket, new SphereGeometry(0.04, 5, 4), 0, 0.84, 0, CREAM);
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0.02, STAGE_Z + 0.15);
  return mesh;
}

function makeBurst(): Mesh {
  const bucket: Bucket = [];
  const cols = [SACK_NICE, SACK_NAUGHTY, 0xb13228, 0xd4a017, 0x1f6b3a, COAL];
  for (let i = 0; i < 8; i++) {
    const x = ((i % 4) - 1.5) * 0.55;
    const y = 0.15 + (i % 3) * 0.12;
    bake(bucket, new BoxGeometry(0.28, 0.2, 0.24), x, y, 0.1, cols[i % cols.length], 0.2 * i, 0.4 * i, 0.1 * i);
  }
  const mesh = meshOf(bucket);
  mesh.position.set(0, 0.35, STAGE_Z);
  mesh.visible = false;
  return mesh;
}

function makePresent(color: SortColor): { group: Group; coal: Mesh; body: Mesh } {
  const bucket: Bucket = [];
  bake(bucket, new BoxGeometry(0.52, 0.38, 0.44), 0, 0, 0, SORT_HEX[color]);
  bake(bucket, new BoxGeometry(0.56, 0.08, 0.46), 0, 0.06, 0, CREAM);
  bake(bucket, new BoxGeometry(0.08, 0.4, 0.46), 0, 0, 0, CREAM);
  const body = meshOf(bucket);
  const coalGeo = new SphereGeometry(0.12, 6, 5);
  const coalMat = new MeshLambertMaterial({ color: COAL });
  const coal = new Mesh(coalGeo, coalMat);
  coal.position.set(0.06, 0.28, 0.08);
  coal.visible = false;
  const group = new Group();
  group.add(body, coal);
  group.visible = false;
  return { group, coal, body };
}

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.85,
    pz: 11.4,
    tx: 0,
    ty: 1.25,
    tz: STAGE_Z,
    fov: 48,
    portraitFov: 58,
  });
}

const projected = new Vector3();
const dummy = new Object3D();
const pileColor = new Color();

export const createPresentSort: TaskFactory = (ctx) => {
  const group = new Group();
  const chute = makeChute();
  const bins = makeBins();
  const elf = makeElf();
  const burst = makeBurst();
  const pileGeo = new BoxGeometry(0.42, 0.3, 0.36);
  const pileMat = new MeshLambertMaterial({ color: 0xffffff });
  const pile = new InstancedMesh(pileGeo, pileMat, SORT_NEEDED_MAX);
  pile.frustumCulled = false;
  pile.count = 0;
  group.add(chute, bins, elf, burst, pile);

  const pool: Slot[] = (["red", "green", "gold"] as SortColor[]).map((color) => {
    const made = makePresent(color);
    group.add(made.group);
    return {
      live: false,
      kind: "nice" as SortKind,
      color,
      y: SORT_START_Y,
      x: 0,
      speed: 0,
      mode: "slide" as Mode,
      sendT: 0,
      fromX: 0,
      fromY: SORT_START_Y,
      side: -1 as const,
      group: made.group,
      coal: made.coal,
    };
  });

  let spawnWait = 0;
  let spawnIndex = 0;
  let sorted = 0;
  let piled = 0;
  let needed = sortNeeded(1);
  let gap = sortGap(1);
  let plan: SortKind[] = [];
  let difficulty = 1;
  let reported = false;
  let bursting = false;
  let burstT = 0;
  let failKind: "sack" | "fell" = "fell";

  function frontSlot(): Slot | null {
    let best: Slot | null = null;
    for (const slot of pool) {
      if (!slot.live || slot.mode !== "slide") continue;
      if (!best || slot.y < best.y) best = slot;
    }
    return best;
  }

  function paintSlot(slot: Slot, tilt = CHUTE_TILT) {
    const p = onChute(slot.y, slot.x);
    slot.group.position.set(p.x, p.y, p.z);
    slot.group.rotation.x = tilt;
  }

  function probe() {
    ctx.probe.sortSorted = sorted;
    const front = frontSlot();
    if (!front) {
      ctx.probe.sortLive = 0;
      ctx.probe.sortKind = null;
      ctx.probe.sortNx = 0;
      ctx.probe.sortNy = 0;
      return;
    }
    const p = onChute(front.y, front.x);
    projected.set(p.x, p.y, p.z).project(ctx.camera as PerspectiveCamera);
    ctx.probe.sortLive = 1;
    ctx.probe.sortKind = front.kind;
    ctx.probe.sortNx = projected.x;
    ctx.probe.sortNy = projected.y;
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Sorted!", sortWinReason(needed));
    else ctx.fail("Missed!", sortFailReason(sorted, needed, failKind));
  }

  function beginBurst() {
    bursting = true;
    burstT = 0;
    bins.visible = false;
    pile.visible = false;
    burst.visible = true;
    for (const slot of pool) {
      if (!slot.live) continue;
      slot.live = false;
      slot.group.visible = false;
    }
    ctx.playSfx("fail");
  }

  function hide(slot: Slot) {
    slot.live = false;
    slot.group.visible = false;
  }

  function land(slot: Slot) {
    const n = piled;
    dummy.position.set(
      slot.side * BIN_X + ((n % 2) * 2 - 1) * 0.12,
      BIN_Y + 0.58 + (n % 3) * 0.18,
      BIN_Z + 0.14 + (n % 2) * 0.1,
    );
    dummy.rotation.set(0.18 * n, 0.55 * n, 0.1 * n);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    pile.setMatrixAt(n, dummy.matrix);
    pileColor.setHex(SORT_HEX[slot.color]);
    pile.setColorAt(n, pileColor);
    piled += 1;
    pile.count = piled;
    pile.instanceMatrix.needsUpdate = true;
    if (pile.instanceColor) pile.instanceColor.needsUpdate = true;
    hide(slot);
    sorted += 1;
    ctx.probe.sortSorted = sorted;
    if (sorted >= needed) finish(true);
  }

  function spawn() {
    if (bursting || reported || spawnIndex >= needed) return;
    const free = pool.filter((s) => !s.live);
    if (free.length === 0) return;
    const slot = ctx.rng.pick(free);
    const next = sortSpawn(plan[spawnIndex] ?? "nice", difficulty, ctx.rng);
    slot.live = true;
    slot.kind = next.kind;
    slot.y = SORT_START_Y;
    slot.x = 0;
    slot.speed = next.speed;
    slot.mode = "slide";
    slot.sendT = 0;
    slot.coal.visible = next.kind === "naughty";
    slot.group.visible = true;
    paintSlot(slot);
    spawnIndex += 1;
    spawnWait = gap * (0.92 + ctx.rng.float(0, 0.16));
  }

  function applySwipe(direction: "left" | "right" | "up" | "down" | undefined) {
    const slot = frontSlot();
    if (!slot) return;
    const result = sortSwipe(slot.kind, direction);
    if (result === "ignore") return;
    if (result === "fail") {
      failKind = "sack";
      beginBurst();
      return;
    }
    ctx.playSfx("drop");
    slot.mode = "send";
    slot.sendT = 0;
    slot.fromX = slot.x;
    slot.fromY = slot.y;
    slot.side = slot.kind === "nice" ? -1 : 1;
  }

  function tickSend(slot: Slot, dt: number) {
    slot.sendT += dt;
    const t = Math.min(1, slot.sendT / SORT_SEND_MS);
    if (t < 0.68) {
      const u = t / 0.68;
      slot.x = slot.fromX + (slot.side * 0.34 - slot.fromX) * u;
      slot.y = slot.fromY + (SORT_END_Y - slot.fromY) * u;
      paintSlot(slot, CHUTE_TILT);
      return;
    }
    const u = (t - 0.68) / 0.32;
    const start = onChute(SORT_END_Y, slot.side * 0.34);
    const destX = slot.side * BIN_X;
    const destY = BIN_Y + 0.34;
    const destZ = BIN_Z + 0.06;
    const hop = Math.sin(u * Math.PI) * 0.18;
    slot.group.position.set(
      start.x + (destX - start.x) * u,
      start.y + (destY - start.y) * u + hop,
      start.z + (destZ - start.z) * u,
    );
    slot.group.rotation.x = CHUTE_TILT * (1 - u);
    if (t >= 1) land(slot);
  }

  return {
    id: createPresentSort.id,
    prompt: "Sort!",
    start(level: number) {
      reported = false;
      bursting = false;
      burstT = 0;
      difficulty = level;
      needed = sortNeeded(level);
      gap = sortGap(level);
      plan = sortPlan(needed, ctx.rng);
      spawnIndex = 0;
      sorted = 0;
      piled = 0;
      pile.count = 0;
      spawnWait = 0.3;
      failKind = "fell";
      bins.visible = true;
      pile.visible = true;
      burst.visible = false;
      for (const slot of pool) hide(slot);
      ctx.probe.taskId = createPresentSort.id;
      ctx.probe.sortSorted = 0;
      ctx.probe.sortLive = 0;
      ctx.probe.sortKind = null;
      ctx.scene.add(group);
      probe();
    },
    update(dt: number) {
      if (reported) return;
      if (bursting) {
        burstT += dt;
        burst.rotation.y += dt * 0.8;
        elf.position.y = 0.02 - Math.min(burstT, 0.25) * 0.4;
        if (burstT >= BURST_MS) finish(false);
        return;
      }
      spawnWait -= dt;
      if (spawnWait <= 0) spawn();
      for (const slot of pool) {
        if (!slot.live) continue;
        if (slot.mode === "send") {
          tickSend(slot, dt);
          continue;
        }
        slot.y -= slot.speed * dt;
        paintSlot(slot);
        if (sortFellOff(slot.y)) {
          failKind = "fell";
          beginBurst();
          probe();
          return;
        }
      }
      probe();
    },
    onPointer(e) {
      if (reported || bursting) return;
      if (e.type !== "swipe") return;
      applySwipe(e.direction);
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      for (const mesh of [chute, bins, elf, burst]) {
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
      }
      pileGeo.dispose();
      pileMat.dispose();
      for (const slot of pool) {
        const body = slot.group.children[0] as Mesh;
        body.geometry.dispose();
        (body.material as MeshLambertMaterial).dispose();
        slot.coal.geometry.dispose();
        (slot.coal.material as MeshLambertMaterial).dispose();
      }
      ctx.probe.sortNx = 0;
      ctx.probe.sortNy = 0;
      ctx.probe.sortSorted = 0;
      ctx.probe.sortLive = 0;
      ctx.probe.sortKind = null;
    },
  };
};

createPresentSort.id = "present-sort";
createPresentSort.tutorial = {
  body() {
    return `Swipe nice presents left and naughty ones (coal on top) right. Sort ${sortNeeded(1)} to win; a wrong sack or a drop off the chute fails.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><rect x="72" y="8" width="16" height="36" rx="2" fill="#b13228"/><rect x="72" y="18" width="16" height="6" fill="#fff6e8"/><ellipse cx="40" cy="58" rx="16" ry="10" fill="#1f6b3a"/><ellipse cx="120" cy="58" rx="16" ry="10" fill="#2a2422"/><circle cx="124" cy="50" r="5" fill="#1a1614"/><path d="M68 28l-18 8" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/><path d="M92 28l18 8" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/></svg>`,
};
