import { createChimneyDrop } from "../tasks/chimney-drop";
import { createCookieCutter } from "../tasks/cookie-cutter";
import { createSnowmanStacker } from "../tasks/snowman-stacker";
import type { TaskFactory } from "../tasks/types";
import { createWrapIt } from "../tasks/wrap-it";
import { createDealer } from "./order";

// Append a factory here to add a task. The shell only reads this list.
export const tasks: TaskFactory[] = [
  createWrapIt,
  createCookieCutter,
  createSnowmanStacker,
  createChimneyDrop,
];

export function createTaskDealer(rand: () => number = Math.random) {
  return createDealer(tasks, rand);
}
