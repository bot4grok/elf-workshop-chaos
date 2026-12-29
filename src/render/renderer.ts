import { WebGLRenderer } from "three";

export function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "low-power",
    stencil: false,
    alpha: false,
  });
  renderer.setClearColor(0x140c18);
  return renderer;
}
