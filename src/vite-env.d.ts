/// <reference types="vite/client" />

interface Window {
  __ELF_STATS__?: {
    fps: number;
    frameMs: number;
    dpr: number;
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
  };
}
