import { createStubTask } from "../tasks/stub";
import type { TaskFactory } from "../tasks/types";

// Append a factory here to add a task. The shell only reads this list.
export const tasks: TaskFactory[] = [createStubTask];

export function pickTask(index: number): TaskFactory {
  return tasks[index % tasks.length];
}
