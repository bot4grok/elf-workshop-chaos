import {
  BoxGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  type Camera,
} from "three";
import { aimCamera } from "../../render/aim";
import type { TaskFactory } from "../types";
import {
  WRAP_HEX,
  beltPlaySpeed,
  presentFellOff,
  wrapColorSequence,
  wrapCount,
  wrapFailReason,
  wrapSpawnPause,
  wrapStartX,
  wrapTap,
  wrapWinReason,
  type WrapColor,
} from "./rules";

function frame(camera: Camera, aspect: number) {
  aimCamera(camera as PerspectiveCamera, aspect, {
    px: 0,
    py: 3.35,
    pz: 9.4,
    tx: 0,
    ty: 1.2,
    tz: 0.85,
    fov: 48,
    portraitFov: 60,
  });
}

export const createWrapIt: TaskFactory = (ctx) => {
  const group = new Group();
  const beltGeo = new BoxGeometry(3.8, 0.1, 0.7);
  const beltMat = new MeshLambertMaterial({ color: 0x4a3728 });
  const belt = new Mesh(beltGeo, beltMat);
  belt.position.set(0, 1.03, 1.35);
  group.add(belt);

  const boxGeo = new BoxGeometry(0.7, 0.55, 0.55);
  const ribbonGeo = new BoxGeometry(0.74, 0.12, 0.58);
  const wrapMat = new MeshLambertMaterial({ color: WRAP_HEX.red });
  const ribbonMat = new MeshLambertMaterial({ color: 0xf0e6c8 });
  const box = new Mesh(boxGeo, wrapMat);
  const ribbon = new Mesh(ribbonGeo, ribbonMat);
  box.add(ribbon);
  ribbon.position.y = 0.08;
  box.position.set(-1.6, 1.38, 1.35);
  group.add(box);

  let speed = beltPlaySpeed(1, ctx.rng);
  let needed = wrapCount(1, ctx.rng);
  let colors: WrapColor[] = [];
  let color: WrapColor = "red";
  let wrapped = 0;
  let spawnIndex = 0;
  let spawnWait = 0;
  let reported = false;
  let buttons: HTMLButtonElement[] = [];
  let failKind: "fell" | "color" = "fell";

  function setColor(next: WrapColor) {
    color = next;
    wrapMat.color.setHex(WRAP_HEX[next]);
    ctx.probe.wrapColor = next;
  }

  function spawn() {
    setColor(colors[spawnIndex] ?? "red");
    spawnIndex += 1;
    box.position.x = wrapStartX(ctx.rng);
    spawnWait = wrapSpawnPause(ctx.rng);
  }

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    ctx.playSfx(ok ? "ok" : "fail");
    if (ok) ctx.succeed("Wrapped!", wrapWinReason(needed));
    else ctx.fail("Missed!", wrapFailReason(wrapped, needed, failKind));
  }

  function tap(tapped: WrapColor) {
    if (reported) return;
    const result = wrapTap(color, tapped);
    if (result === "fail") {
      failKind = "color";
      finish(false);
      return;
    }
    ctx.playSfx("drop");
    wrapped += 1;
    if (wrapped >= needed) finish(true);
    else spawn();
  }

  function mountButtons() {
    if (!ctx.controls) return;
    ctx.controls.innerHTML = "";
    const row = document.createElement("div");
    row.className = "ribbons";
    for (const name of ["red", "green", "gold"] as WrapColor[]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ribbon";
      btn.dataset.color = name;
      btn.style.background = `#${WRAP_HEX[name].toString(16).padStart(6, "0")}`;
      btn.setAttribute("aria-label", name);
      btn.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        tap(name);
      });
      row.append(btn);
      buttons.push(btn);
    }
    ctx.controls.append(row);
  }

  return {
    id: createWrapIt.id,
    prompt: "Wrap!",
    start(level: number) {
      reported = false;
      speed = beltPlaySpeed(level, ctx.rng);
      needed = wrapCount(level, ctx.rng);
      colors = wrapColorSequence(needed, ctx.rng);
      wrapped = 0;
      spawnIndex = 0;
      spawnWait = 0;
      failKind = "fell";
      ctx.probe.taskId = createWrapIt.id;
      ctx.probe.wrapPlan = colors.slice();
      spawn();
      ctx.scene.add(group);
      mountButtons();
    },
    update(dt: number) {
      if (reported) return;
      if (spawnWait > 0) {
        spawnWait -= dt;
        return;
      }
      box.position.x += speed * dt;
      if (presentFellOff(box.position.x)) {
        failKind = "fell";
        finish(false);
      }
    },
    onPointer() {},
    reframe(aspect: number) {
      frame(ctx.camera, aspect);
    },
    dispose() {
      ctx.scene.remove(group);
      beltGeo.dispose();
      boxGeo.dispose();
      ribbonGeo.dispose();
      beltMat.dispose();
      wrapMat.dispose();
      ribbonMat.dispose();
      if (ctx.controls) ctx.controls.innerHTML = "";
      buttons = [];
      ctx.probe.wrapColor = null;
      ctx.probe.wrapPlan = null;
    },
  };
};

createWrapIt.id = "wrap-it";
createWrapIt.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Tap" : "Click";
    return `${act} the ribbon that matches the present. Match each one before it slides off the belt.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><rect x="8" y="22" width="34" height="26" rx="2" fill="#b13228"/><rect x="8" y="32" width="34" height="6" fill="#d4a017"/><rect x="21" y="22" width="7" height="26" fill="#d4a017"/><circle cx="70" cy="36" r="12" fill="#b13228" stroke="#fff6e8" stroke-width="2"/><circle cx="102" cy="36" r="12" fill="#1f6b3a" stroke="#fff6e8" stroke-width="2"/><circle cx="134" cy="36" r="12" fill="#d4a017" stroke="#fff6e8" stroke-width="2"/><path d="M78 50c4 8 10 12 14 8" fill="none" stroke="#fff6e8" stroke-width="3" stroke-linecap="round"/><circle cx="78" cy="48" r="3.5" fill="#fff6e8"/></svg>`,
};
