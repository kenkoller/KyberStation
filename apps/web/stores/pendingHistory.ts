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
