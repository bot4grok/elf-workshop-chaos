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
    state?: string | null;
    taskId?: string | null;
    wrapColor?: string | null;
    wrapPlan?: string[] | null;
    cookiePath?: { x: number; y: number }[] | null;
    cookieShape?: string | null;
    snowX?: number;
    snowLimit?: number;
    santaX?: number;
    chimneyX?: number;
    chimneyOpen?: number;
    popNx?: number;
    popNy?: number;
    popPopped?: number;
    popHits?: number;
    popLive?: number;
    sortNx?: number;
    sortNy?: number;
    sortSorted?: number;
    sortLive?: number;
    sortKind?: string | null;
    feedNx?: number;
    feedNy?: number;
    feedFed?: number;
    feedMisses?: number;
    feedMouth?: number;
    feedReady?: number;
    hideHeld?: number;
    hideLook?: number;
    hideWarn?: number;
    hideElfX?: number;
    hideJarX?: number;
    hideNx?: number;
    hideNy?: number;
    untangleCross?: number;
    untangleN?: number;
    untangleHeld?: number;
    untangleNx?: number;
    untangleNy?: number;
    untangleTx?: number;
    untangleTy?: number;
    seed?: number | null;
  };
}
