import {
  Group,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  SphereGeometry,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  dropStays,
  snowAmplitude,
  snowCount,
  snowFailReason,
  snowMaxOffset,
  snowRadius,
  snowSwingForBall,
  snowWinReason,
  stackStraight,
  swingX,
} from "./rules";

const STAGE_Z = 4.2;

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 1.7,
    pz: 11.6,
    tx: 0,
    ty: 1.0,
    tz: STAGE_Z,
    fov: 48,
    portraitFov: 58,
  });
}

function radiusFor(index: number, count: number): number {
  return snowRadius(index, count);
}

function yFor(index: number, count: number): number {
  let y = radiusFor(0, count);
  for (let i = 1; i <= index; i++) y += radiusFor(i - 1, count) + radiusFor(i, count);
  return y;
}

export const createSnowmanStacker: TaskFactory = (ctx) => {
  const group = new Group();
  const geo = new SphereGeometry(1, 10, 8);
  const snowMat = new MeshLambertMaterial({ color: 0xeef3f8 });
  const hangMat = new MeshLambertMaterial({ color: 0xf7fbff });
  const stacked: Mesh[] = [];
  const stackedX: number[] = [];
  const hanging = new Mesh(geo, hangMat);
  const patchMat = new MeshLambertMaterial({ color: 0xe8eef6 });
  const patch = new Mesh(geo, patchMat);
  patch.scale.set(1.35, 0.07, 0.72);
  patch.position.set(0, 0.05, STAGE_Z);
  hanging.position.z = STAGE_Z;
  group.add(hanging, patch);

  let t = 0;
  let dropping = false;
  let dropX = 0;
  let dropY = 0;
  let dropV = 0;
  let nextIndex = 0;
  let needed = snowCount(1);
  let reported = false;
  let failKind: "offset" | "lean" = "offset";
  let amp = snowAmplitude();
  let speed = 1.55;
  let phase = 0;
  let direction: 1 | -1 = 1;
  let limit = snowMaxOffset(1);
  let difficulty = 1;

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Stacked!", snowWinReason(needed));
    else ctx.fail("Missed!", snowFailReason(stackedX.length, needed, failKind));
  }

  function placeHang() {
    const swing = snowSwingForBall(difficulty, ctx.rng);
    phase = swing.phase;
    direction = swing.direction;
    speed = swing.speed;
    t = 0;
    const r = radiusFor(nextIndex, needed);
    hanging.scale.setScalar(r);
    hanging.position.y = yFor(nextIndex, needed) + 0.22;
    hanging.position.x = direction * swingX(phase, amp, speed);
    hanging.visible = true;
    ctx.probe.snowX = hanging.position.x;
  }

  function land() {
    const r = radiusFor(nextIndex, needed);
    const y = yFor(nextIndex, needed);
    const offset = nextIndex === 0 ? dropX : dropX - stackedX[stackedX.length - 1];
    if (nextIndex > 0 && !dropStays(offset, limit)) {
      hanging.position.set(dropX, y, STAGE_Z);
      failKind = "offset";
      finish(false);
      return;
    }
    const mesh = new Mesh(geo, snowMat);
    mesh.scale.setScalar(r);
    mesh.position.set(dropX, y, STAGE_Z);
    group.add(mesh);
    stacked.push(mesh);
    stackedX.push(dropX);
    nextIndex += 1;
    dropping = false;
    if (nextIndex >= needed) {
      const straight = stackStraight(stackedX, limit * 1.15);
      failKind = "lean";
      finish(straight);
      hanging.visible = false;
      return;
    }
    placeHang();
  }

  return {
    id: createSnowmanStacker.id,
    prompt: "Stack!",
    start(level: number) {
      reported = false;
      amp = snowAmplitude();
      difficulty = level;
      needed = snowCount(level);
      limit = snowMaxOffset(level);
      t = 0;
      dropping = false;
      nextIndex = 0;
      stackedX.length = 0;
      ctx.probe.taskId = createSnowmanStacker.id;
      ctx.probe.snowLimit = limit;
      placeHang();
      ctx.scene.add(group);
    },
    update(dt: number) {
      if (reported) return;
      if (!dropping) {
        t += dt;
        hanging.position.x = direction * swingX(t + phase, amp, speed);
        ctx.probe.snowX = hanging.position.x;
        return;
      }
      dropV -= 18 * dt;
      dropY += dropV * dt;
      hanging.position.x = dropX;
      hanging.position.y = dropY;
      hanging.position.z = STAGE_Z;
      if (dropY <= yFor(nextIndex, needed)) land();
    },
    onPointer(e) {
      if (reported || dropping || e.phase !== "down") return;
      ctx.playSfx("drop");
      dropping = true;
      dropX = hanging.position.x;
      dropY = hanging.position.y;
      dropV = 0.2;
    },
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      for (const mesh of stacked) group.remove(mesh);
      geo.dispose();
      snowMat.dispose();
      hangMat.dispose();
      patchMat.dispose();
      ctx.probe.snowX = 0;
    },
  };
};

createSnowmanStacker.id = "snowman-stacker";
createSnowmanStacker.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Tap" : "Click";
    return `${act} when the swinging snowball is over the stack. ${snowCount(1)} straight balls win; a crooked drop fails.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><circle cx="70" cy="60" r="14" fill="#eef3f8"/><circle cx="70" cy="40" r="11" fill="#eef3f8"/><circle cx="118" cy="18" r="9" fill="#f7fbff"/><path d="M118 28v20" stroke="#fff6e8" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/><circle cx="132" cy="32" r="4" fill="#fff6e8"/><path d="M132 38c2 7 6 10 9 6" fill="none" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/></svg>`,
};
