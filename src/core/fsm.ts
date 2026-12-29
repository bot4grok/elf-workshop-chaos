export type GameState =
  | "title"
  | "tutorial"
  | "taskIntro"
  | "playing"
  | "paused"
  | "result"
  | "gameOver";

export type GameEvent =
  | { type: "START" }
  | { type: "SHOW_TUTORIAL" }
  | { type: "TUTORIAL_DONE" }
  | { type: "INTRO_DONE" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "TASK_ENDED" }
  | { type: "NEXT" }
  | { type: "GAME_OVER" }
  | { type: "RESTART" };

const transitions: Record<GameState, Partial<Record<GameEvent["type"], GameState>>> = {
  title: { START: "taskIntro" },
  taskIntro: { INTRO_DONE: "playing", SHOW_TUTORIAL: "tutorial" },
  tutorial: { TUTORIAL_DONE: "playing" },
  playing: { PAUSE: "paused", TASK_ENDED: "result" },
  paused: { RESUME: "playing" },
  result: { NEXT: "taskIntro", GAME_OVER: "gameOver" },
  gameOver: { RESTART: "title" },
};

export function reduce(state: GameState, event: GameEvent): GameState {
  return transitions[state][event.type] ?? state;
}

export function createFsm(initial: GameState = "title") {
  let state = initial;
  return {
    getState(): GameState {
      return state;
    },
    send(event: GameEvent): GameState {
      state = reduce(state, event);
      return state;
    },
  };
}
