import { describe, expect, it } from "vitest";
import { createDealer, shuffleRound } from "../src/core/order";
import { tasks } from "../src/core/registry";
import { createStubTask } from "../src/tasks/stub";

function seq(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe("task order", () => {
  it("puts every registered task in a round exactly once", () => {
    const round = shuffleRound(tasks, null, seq(3));
    expect(round.map((t) => t.id).sort()).toEqual(tasks.map((t) => t.id).sort());
    expect(new Set(round.map((t) => t.id)).size).toBe(tasks.length);
  });

  it("never starts a round with the previous round's last task", () => {
    for (let seed = 1; seed < 40; seed++) {
      const rand = seq(seed);
      const first = shuffleRound(tasks, null, rand);
      const second = shuffleRound(tasks, first[first.length - 1].id, rand);
      expect(second[0].id).not.toBe(first[first.length - 1].id);
    }
  });

  it("a dealer walks shuffled rounds without repeating a task back-to-back", () => {
    const dealer = createDealer(tasks, seq(11));
    const ids: string[] = [];
    for (let i = 0; i < tasks.length * 4; i++) ids.push(dealer.next().id);
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    expect(ids.slice(0, 3).sort()).toEqual(tasks.map((t) => t.id).sort());
  });

  it("lets a fourth factory join the list without shell changes", () => {
    const withStub = [...tasks, createStubTask];
    expect(withStub.map((t) => t.id)).toContain("stub");
    const round = shuffleRound(withStub, null, seq(5));
    expect(round).toHaveLength(4);
    expect(new Set(round.map((t) => t.id)).size).toBe(4);
    const next = shuffleRound(withStub, round[round.length - 1].id, seq(6));
    expect(next[0].id).not.toBe(round[round.length - 1].id);
  });
});
