export interface RunnerState {
  activeSubtes: string | null;
  currentOrder: number;
  answers: Record<number, string | null>;
  changed: Record<number, boolean>;
  viewDuration: Record<number, number>;
}

export function initialState(activeSubtes: string | null = null, firstOrder = 1): RunnerState {
  return { activeSubtes, currentOrder: firstOrder, answers: {}, changed: {}, viewDuration: {} };
}

export type RunnerAction =
  | { type: "GOTO"; order: number }
  | { type: "ANSWER"; id: number; choice: string | null; prevChoice: string | null }
  | { type: "TICK"; activeId: number; deltaMs: number }
  | { type: "SUBTES_DONE"; firstOrder: number };

export function runnerReducer(state: RunnerState, action: RunnerAction): RunnerState {
  switch (action.type) {
    case "GOTO":
      return { ...state, currentOrder: action.order };
    case "ANSWER": {
      const changed = { ...state.changed };
      if (action.prevChoice !== null && action.prevChoice !== action.choice) changed[action.id] = true;
      return { ...state, answers: { ...state.answers, [action.id]: action.choice }, changed };
    }
    case "TICK":
      return {
        ...state,
        viewDuration: { ...state.viewDuration, [action.activeId]: (state.viewDuration[action.activeId] ?? 0) + action.deltaMs },
      };
    case "SUBTES_DONE":
      return { ...state, currentOrder: action.firstOrder };
  }
}
