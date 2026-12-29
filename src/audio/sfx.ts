import type { SfxName } from "../tasks/types";

function tone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gain = 0.08,
  delay = 0,
) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export function createSfx() {
  let ctx: AudioContext | null = null;

  return {
    unlock() {
      try {
        ctx ??= new AudioContext();
        if (ctx.state === "suspended") void ctx.resume();
      } catch {
        ctx = null;
      }
    },
    play(name: SfxName) {
      if (!ctx || ctx.state !== "running") return;
      if (name === "ok") {
        tone(ctx, 523, 0.09, "square", 0.07);
        tone(ctx, 659, 0.14, "square", 0.07, 0.08);
      } else if (name === "fail") {
        tone(ctx, 196, 0.18, "sawtooth", 0.06);
        tone(ctx, 140, 0.22, "sawtooth", 0.05, 0.08);
      } else if (name === "drop") {
        tone(ctx, 140, 0.07, "triangle", 0.08);
      } else {
        tone(ctx, 174, 0.16, "sawtooth", 0.07);
        tone(ctx, 130, 0.22, "sawtooth", 0.06, 0.12);
        tone(ctx, 98, 0.28, "triangle", 0.05, 0.24);
      }
    },
    suspend() {
      if (ctx?.state === "running") void ctx.suspend();
    },
  };
}
