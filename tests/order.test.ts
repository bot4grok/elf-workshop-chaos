import { describe, expect, it } from "vitest";
import { createDealer, roundPickCount, shuffleRound } from "../src/core/order";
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
  it("uses every task until more than 5 are registered, then draws 5", () => {
    expect(roundPickCount(4)).toBe(4);
    expect(roundPickCount(5)).toBe(5);
    expect(roundPickCount(6)).toBe(5);
    expect(roundPickCount(7)).toBe(5);
  });

  it("puts every registered task in a round exactly once when 5 or fewer, else draws 5", () => {
    const round = shuffleRound(tasks, null, seq(3));
    const size = roundPickCount(tasks.length);
    expect(round).toHaveLength(size);
    expect(new Set(round.map((t) => t.id)).size).toBe(size);
    if (tasks.length <= 5) {
      expect(round.map((t) => t.id).sort()).toEqual(tasks.map((t) => t.id).sort());
    }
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
    expect(new Set(ids.slice(0, roundPickCount(tasks.length))).size).toBe(
      roundPickCount(tasks.length),
    );
  });

  it("lets an extra factory join the list without shell changes", () => {
    const withStub = [...tasks, createStubTask];
    expect(withStub.map((t) => t.id)).toContain("stub");
    const round = shuffleRound(withStub, null, seq(5));
    expect(round).toHaveLength(5);
    expect(new Set(round.map((t) => t.id)).size).toBe(5);
    const next = shuffleRound(withStub, round[round.length - 1].id, seq(6));
    expect(next[0].id).not.toBe(round[round.length - 1].id);
  });

  it("draws 5 tasks per round once more than 5 are registered", () => {
    const many = [...tasks, createStubTask, { id: "stub-b" }, { id: "stub-c" }];
    expect(many.length).toBeGreaterThan(5);
    const round = shuffleRound(many, null, seq(5));
    expect(round).toHaveLength(5);
    expect(new Set(round.map((t) => t.id)).size).toBe(5);
  });

  it("a dealer of more than 5 stub tasks never repeats back-to-back across rounds", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `stub-${i}` }));
    const dealer = createDealer(many, seq(11));
    const ids: string[] = [];
    for (let i = 0; i < 40; i++) ids.push(dealer.next().id);
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    expect(new Set(ids.slice(0, 5)).size).toBe(5);
    expect(new Set(ids.slice(5, 10)).size).toBe(5);
  });
});
