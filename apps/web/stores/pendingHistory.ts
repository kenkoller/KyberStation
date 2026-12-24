/**
 * useHistoryTracking debounces edits before they reach the history stack.
 * Undo and redo must first commit an edit still waiting in that window;
 * otherwise undo skips a step, and the late commit wipes the redo stack.
 *
 * Module-level for the same reason as historyRestoreFlag.ts.
 */
let flush: (() => void) | null = null;

export function setPendingHistoryFlush(fn: (() => void) | null): void {
  flush = fn;
}

export function flushPendingHistory(): void {
  flush?.();
}

let next: { label: string; opened: boolean } | null = null;

/** Say what the change that comes now is called in the list of steps. `opened`: Reset goes back to it. */
export function nameNextStep(label: string, opened = false): void {
  next = { label, opened };
}

export function takeStepName(): { label: string; opened: boolean } | null {
  const name = next;
  next = null;
  return name;
}
