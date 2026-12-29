export const ROUND_CAP = 5;

export function roundPickCount(total: number, cap = ROUND_CAP): number {
  return total > cap ? cap : total;
}

export function shuffleRound<T extends { id: string }>(
  items: T[],
  lastId: string | null,
  rand: () => number = Math.random,
): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const size = roundPickCount(copy.length);
  if (copy.length > size) copy.length = size;
  if (lastId !== null && copy.length > 1 && copy[0].id === lastId) {
    const swap = copy.findIndex((item, index) => index > 0 && item.id !== lastId);
    if (swap > 0) [copy[0], copy[swap]] = [copy[swap], copy[0]];
  }
  return copy;
}

export function createDealer<T extends { id: string }>(
  items: T[],
  rand: () => number = Math.random,
) {
  let lastId: string | null = null;
  let queue: T[] = [];
  let index = 0;

  return {
    next(): T {
      if (index >= queue.length) {
        queue = shuffleRound(items, lastId, rand);
        index = 0;
      }
      const item = queue[index];
      index += 1;
      lastId = item.id;
      return item;
    },
    roundJustEnded(): boolean {
      return index >= queue.length && queue.length > 0;
    },
  };
}
