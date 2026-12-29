import { BoxGeometry, Mesh, MeshLambertMaterial } from "three";
import type { TaskFactory } from "./types";

export const createStubTask: TaskFactory = (ctx) => {
  const geometry = new BoxGeometry(0.7, 0.7, 0.7);
  const material = new MeshLambertMaterial({ color: 0xc9a227 });
  const mesh = new Mesh(geometry, material);
  let reported = false;
  let t = 0;

  function finish(ok: boolean) {
    if (reported) return;
    reported = true;
    if (ok) ctx.succeed("Tapped!", "You tapped the spinning box.");
    else ctx.fail("Missed!", "The box spun away.");
  }

  return {
    id: "stub",
    prompt: "Tap!",
    start() {
      reported = false;
      t = 0;
      mesh.position.set(0, 1.55, 1.2);
      ctx.scene.add(mesh);
    },
    update(dt: number) {
      t += dt;
      mesh.rotation.y += dt * 1.4;
      mesh.position.y = 1.55 + Math.sin(t * 3) * 0.08;
    },
    onPointer(e) {
      if (e.phase === "down") finish(true);
    },
    dispose() {
      ctx.scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};

createStubTask.id = "stub";
createStubTask.tutorial = {
  body(verb) {
    const act = verb === "tap" ? "Tap" : "Click";
    return `${act} the spinning box to clear this test task.`;
  },
  illustration: `<svg viewBox="0 0 160 72" aria-hidden="true"><rect x="64" y="20" width="32" height="32" fill="#c9a227" stroke="#fff6e8" stroke-width="2"/><circle cx="108" cy="48" r="4" fill="#fff6e8"/></svg>`,
};
