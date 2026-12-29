import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Euler,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
} from "three";

const WOOD = 0x8a5a32;
const WOOD_DARK = 0x5a381c;
const WALL = 0xead7b4;
const FLOOR = 0xc4a06a;
const RED = 0xb13228;
const GREEN = 0x1f6b3a;
const GREEN_DARK = 0x14502b;
const GOLD = 0xd4a017;
const CREAM = 0xfff4dc;
const NIGHT = 0x24365c;
const FIRE = 0xff7a32;
const SHADOW = 0x3a2418;
const BRICK = 0x7a3b32;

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
) {
  const baked = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const matrix = new Matrix4();
  matrix.compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(1, 1, 1),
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
  const merged = new BufferGeometry();
  merged.setAttribute("position", new BufferAttribute(positions, 3));
  merged.setAttribute("normal", new BufferAttribute(normals, 3));
  merged.setAttribute("color", new BufferAttribute(colors, 3));
  return merged;
}

function box(
  bucket: Bucket,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  hex: number,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  bake(bucket, new BoxGeometry(w, h, d), x, y, z, hex, rx, ry, rz);
}

function cyl(
  bucket: Bucket,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  hex: number,
  segs = 8,
) {
  bake(bucket, new CylinderGeometry(rTop, rBot, h, segs), x, y, z, hex);
}

function cone(
  bucket: Bucket,
  r: number,
  h: number,
  x: number,
  y: number,
  z: number,
  hex: number,
  segs = 7,
) {
  bake(bucket, new ConeGeometry(r, h, segs), x, y, z, hex);
}

function sphere(
  bucket: Bucket,
  r: number,
  x: number,
  y: number,
  z: number,
  hex: number,
) {
  bake(bucket, new SphereGeometry(r, 6, 4), x, y, z, hex);
}

function present(
  lit: Bucket,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wrap: number,
) {
  box(lit, w, h, d, x, y, z, wrap);
  box(lit, w + 0.02, h * 0.18, d + 0.02, x, y + h * 0.12, z, GOLD);
  box(lit, w * 0.14, h + 0.02, d + 0.02, x, y, z, GOLD);
}

export function createWorkshop(scene: Scene) {
  const camera = new PerspectiveCamera(50, 1, 0.1, 50);
  camera.position.set(0, 3.45, 11.6);
  camera.lookAt(0, 1.45, -0.7);

  const hemi = new HemisphereLight(0xfff1d6, 0x2a1a38, 0.95);
  const sun = new DirectionalLight(0xffe4b0, 0.65);
  sun.position.set(4.5, 8, 5);
  scene.add(hemi, sun);

  const lit: Bucket = [];
  const unlit: Bucket = [];

  box(lit, 28, 0.2, 36, 0, -0.1, 6, FLOOR);
  box(lit, 28, 16, 0.25, 0, 8, -8.1, WALL);
  box(lit, 0.25, 16, 28, -14, 8, 4, WALL);
  box(lit, 0.25, 16, 28, 14, 8, 4, WALL);
  box(lit, 32, 0.2, 40, 0, 16, 6, WOOD_DARK);

  box(lit, 3.4, 2.4, 0.12, -3.2, 3.1, -5.96, WOOD_DARK);
  box(unlit, 2.8, 1.9, 0.06, -3.2, 3.1, -5.88, NIGHT);
  box(lit, 0.12, 1.9, 0.08, -3.2, 3.1, -5.84, WOOD);
  box(lit, 2.8, 0.12, 0.08, -3.2, 3.1, -5.84, WOOD);

  box(lit, 1.8, 1.6, 0.7, 2.55, 0.8, -5.55, BRICK);
  box(lit, 2.2, 0.22, 0.9, 2.55, 1.7, -5.5, BRICK);
  box(unlit, 0.9, 0.9, 0.2, 2.55, 0.7, -5.15, FIRE);
  box(lit, 0.18, 2.2, 0.18, 2.55, 3.0, -5.55, BRICK);

  box(lit, 4.2, 0.12, 0.5, 0.4, 2.35, -5.7, WOOD);
  box(lit, 4.2, 0.12, 0.5, 0.4, 1.55, -5.7, WOOD);
  present(lit, -1.2, 2.55, -5.7, 0.42, 0.32, 0.36, RED);
  present(lit, -0.55, 2.58, -5.7, 0.34, 0.38, 0.3, GREEN);
  present(lit, 0.15, 2.52, -5.7, 0.4, 0.26, 0.34, 0x2b5c8a);
  present(lit, 0.85, 1.75, -5.7, 0.38, 0.3, 0.32, RED);
  present(lit, 1.45, 1.78, -5.7, 0.32, 0.36, 0.28, GREEN);
  box(lit, 0.22, 0.55, 0.08, -1.7, 1.2, -5.78, RED);
  box(lit, 0.22, 0.55, 0.08, -1.2, 1.2, -5.78, GREEN);
  box(lit, 0.22, 0.55, 0.08, -0.7, 1.2, -5.78, RED);

  box(lit, 2.6, 0.14, 1.3, 0, 0.95, 1.35, WOOD);
  box(lit, 0.14, 0.95, 0.14, -1.1, 0.47, 1.85, WOOD_DARK);
  box(lit, 0.14, 0.95, 0.14, 1.1, 0.47, 1.85, WOOD_DARK);
  box(lit, 0.14, 0.95, 0.14, -1.1, 0.47, 0.85, WOOD_DARK);
  box(lit, 0.14, 0.95, 0.14, 1.1, 0.47, 0.85, WOOD_DARK);
  box(unlit, 2.2, 0.02, 1.1, 0, 0.02, 1.35, SHADOW);
  box(lit, 0.7, 0.08, 0.5, -0.55, 1.1, 1.2, CREAM);
  cyl(lit, 0.12, 0.16, 0.18, 0.45, 1.12, 1.15, 0xc36b2a, 6);
  cyl(lit, 0.12, 0.16, 0.18, 0.75, 1.12, 1.35, 0xc36b2a, 6);

  cyl(lit, 0.16, 0.2, 0.7, -2.45, 0.35, -1.55, WOOD_DARK, 6);
  cone(lit, 1.15, 1.3, -2.45, 1.15, -1.55, GREEN_DARK);
  cone(lit, 0.9, 1.15, -2.45, 1.9, -1.55, GREEN);
  cone(lit, 0.6, 1.0, -2.45, 2.6, -1.55, GREEN);
  cone(unlit, 0.16, 0.28, -2.45, 3.18, -1.55, GOLD, 5);
  sphere(lit, 0.08, -1.95, 1.35, -1.3, RED);
  sphere(lit, 0.08, -2.9, 1.5, -1.7, GOLD);
  sphere(lit, 0.08, -2.2, 2.05, -1.2, CREAM);
  sphere(lit, 0.08, -2.75, 2.2, -1.85, RED);
  sphere(lit, 0.07, -2.1, 2.7, -1.35, GOLD);
  present(lit, -3.2, 0.18, -0.85, 0.46, 0.36, 0.4, RED);
  present(lit, -2.6, 0.16, -0.5, 0.38, 0.32, 0.34, GREEN);
  present(lit, -1.95, 0.14, -0.85, 0.34, 0.28, 0.3, 0x2b5c8a);
  box(unlit, 1.6, 0.02, 1.6, -2.45, 0.015, -1.45, SHADOW);

  const litGeo = merge(lit);
  const unlitGeo = merge(unlit);
  const lambert = new MeshLambertMaterial({ vertexColors: true });
  const basic = new MeshBasicMaterial({ vertexColors: true });
  const litMesh = new Mesh(litGeo, lambert);
  const unlitMesh = new Mesh(unlitGeo, basic);
  scene.add(litMesh, unlitMesh);

  return {
    camera,
    dispose() {
      scene.remove(hemi, sun, litMesh, unlitMesh);
      litGeo.dispose();
      unlitGeo.dispose();
      lambert.dispose();
      basic.dispose();
    },
  };
}
