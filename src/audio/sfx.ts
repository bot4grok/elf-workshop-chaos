import type { SfxName } from "../tasks/types";

export function createSfx() {
  let ctx: AudioContext | null = null;

  return {
    unlock() {
      ctx ??= new AudioContext();
      if (ctx.state === "suspended") void ctx.resume();
    },
    play(_name: SfxName) {},
    suspend() {
      if (ctx?.state === "running") void ctx.suspend();
    },
  };
}
