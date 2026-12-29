import {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  SphereGeometry,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  SNOW_COUNT,
  dropStays,
  snowAmplitude,
  snowMaxOffset,
  snowSpeed,
  stackStraight,
  swingX,
} from "./rules";

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 2.7,
    pz: 9.0,
    tx: 0,
    ty: 1.45,
    tz: 0.9,
    fov: 46,
    portraitFov: 58,
  });
}

function radiusFor(index: number): number {
  return 0.55 - index * 0.1;
}

function yFor(index: number): number {
  let y = radiusFor(0);
  for (let i = 1; i <= index; i++) y += radiusFor(i - 1) + radiusFor(i);
  return y;
}

export const createSnowmanStacker: TaskFactory = (ctx) => {
  const group = new Group();
  const geo = new SphereGeometry(1, 10, 8);
  const snowMat = new MeshLambertMaterial({ color: 0xeef3f8 });
  const hangMat = new MeshLambertMaterial({ color: 0xf7fbff });
  const blobMat = new MeshBasicMaterial({ color: 0x3a2418 });
  const stacked: Mesh[] = [];
  const stackedX: number[] = [];
  const hanging = new Mesh(geo, hangMat);
  const blob = new Mesh(geo, blobMat);
  blob.scale.set(0.7, 0.04, 0.7);
  blob.position.set(0, 0.02, 1.2);
  hanging.position.z = 1.2;
  group.add(hanging, blob);

  let t = 0;
  let dropping = false;
  let dropX = 0;
  let dropY = 0;
  let dropV = 0;
  let nextIndex = 0;
  let reported = false;
  let amp = snowAmplitude();
  let speed = snowSpeed(1);
  let limit = snowMaxOffset(1);

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed();
    else ctx.fail();
  }

  function placeHang() {
    const r = radiusFor(nextIndex);
    hanging.scale.setScalar(r);
    hanging.position.y = yFor(nextIndex) + 1.35;
    hanging.visible = true;
  }

  function land() {
    const r = radiusFor(nextIndex);
    const y = yFor(nextIndex);
    const offset = nextIndex === 0 ? dropX : dropX - stackedX[stackedX.length - 1];
    if (nextIndex > 0 && !dropStays(offset, limit)) {
      hanging.position.set(dropX, y, 1.2);
      finish(false);
      return;
    }
    const mesh = new Mesh(geo, snowMat);
    mesh.scale.setScalar(r);
    mesh.position.set(dropX, y, 1.2);
    group.add(mesh);
    stacked.push(mesh);
    stackedX.push(dropX);
    nextIndex += 1;
    dropping = false;
    if (nextIndex >= SNOW_COUNT) {
      finish(stackStraight(stackedX, limit * 1.15));
      hanging.visible = false;
      return;
    }
    t = 0;
    placeHang();
  }

  return {
    id: createSnowmanStacker.id,
    prompt: "Stack!",
    start(level: number) {
      reported = false;
      amp = snowAmplitude();
      speed = snowSpeed(level);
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
        hanging.position.x = swingX(t, amp, speed);
        ctx.probe.snowX = hanging.position.x;
        return;
      }
      dropV -= 18 * dt;
      dropY += dropV * dt;
      hanging.position.x = dropX;
      hanging.position.y = dropY;
      if (dropY <= yFor(nextIndex)) land();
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
      blobMat.dispose();
      ctx.probe.snowX = 0;
    },
  };
};

createSnowmanStacker.id = "snowman-stacker";
