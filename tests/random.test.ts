import { describe, expect, it } from "vitest";
import { createRng, parseSeedParam } from "../src/core/random";

describe("run rng", () => {
  it("replays the same numbers for the same seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = [a.next(), a.float(1, 3), a.int(0, 10), a.pick(["r", "g", "b"]), a.sign()];
    const seqB = [b.next(), b.float(1, 3), b.int(0, 10), b.pick(["r", "g", "b"]), b.sign()];
    expect(seqA).toEqual(seqB);
  });

  it("gives a different stream for a different seed", () => {
    const a = createRng(1);
    const b = createRng(99);
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it("reads an optional URL seed for tests and ignores junk", () => {
    expect(parseSeedParam("?seed=123")).toBe(123);
    expect(parseSeedParam("debug=1&seed=7")).toBe(7);
    expect(parseSeedParam("?debug=1")).toBeNull();
    expect(parseSeedParam("?seed=nope")).toBeNull();
  });
});
