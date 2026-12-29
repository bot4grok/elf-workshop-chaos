import { PerspectiveCamera, Vector3 } from "three";

const target = new Vector3();

export function aimCamera(
  camera: PerspectiveCamera,
  aspect: number,
  opts: {
    px: number;
    py: number;
    pz: number;
    tx: number;
    ty: number;
    tz: number;
    fov?: number;
    portraitFov?: number;
  },
) {
  const portrait = aspect < 1;
  camera.aspect = Math.max(aspect, 0.01);
  camera.fov = portrait ? (opts.portraitFov ?? (opts.fov ?? 50) + 8) : (opts.fov ?? 50);
  camera.up.set(0, 1, 0);
  camera.position.set(opts.px, opts.py, opts.pz);
  target.set(opts.tx, opts.ty, opts.tz);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
}

export function titleAim(camera: PerspectiveCamera, aspect: number) {
  const portrait = aspect < 1;
  aimCamera(camera, aspect, portrait
    ? {
        px: 0,
        py: 3.45,
        pz: 11.6,
        tx: 0,
        ty: 1.45,
        tz: -0.7,
        fov: 62,
      }
    : {
        px: 0,
        py: 2.95,
        pz: 8.3,
        tx: 0,
        ty: 1.25,
        tz: -0.35,
        fov: 48,
      });
}
