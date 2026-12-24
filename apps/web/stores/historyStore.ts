import { create } from 'zustand';
import type { BladeConfig } from '@kyberstation/engine';

export interface HistoryEntry {
  timestamp: number;
  /** Human-readable description, e.g. "Changed base color", "Applied Fire style" */
  label: string;
  /** Deep-cloned blade config snapshot */
  snapshot: BladeConfig;
  /** Another blade was opened here, so Reset goes back to it. */
  opened?: boolean;
}

export interface HistoryStore {
  past: HistoryEntry[];
  future: HistoryEntry[];
  maxHistory: number;

  // Derived state (computed, not stored as reactive fields — use selectors)
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;

  /**
   * Push a new snapshot onto the history stack.
   * Clears the future (redo) stack — standard linear undo behavior.
   * Drops the oldest entry when maxHistory is exceeded.
   */
  pushState(label: string, snapshot: BladeConfig, opened?: boolean): void;

  /**
   * Undo: moves current top-of-past to future and returns the entry
   * that should be restored (the one below it, i.e. the new top of past).
   * Returns null if there is nothing to undo.
   */
  undo(): HistoryEntry | null;

  /**
   * Redo: pops from future, pushes onto past, returns the entry to restore.
   * Returns null if there is nothing to redo.
   */
  redo(): HistoryEntry | null;

  /** Go to any step: 0 is the oldest, and the undone ones follow the current one. */
  goTo(at: number): HistoryEntry | null;

  /** Wipe both stacks (e.g. on full project reset) */
  clearHistory(): void;
}

/** The step where the blade that is open now was opened. */
export function openedStep(past: readonly HistoryEntry[]): HistoryEntry | undefined {
  for (let i = past.length - 1; i > 0; i--) if (past[i]!.opened) return past[i];
  return past[0];
}

const stacks = (past: HistoryEntry[], future: HistoryEntry[]) => ({
  past,
  future,
  canUndo: past.length > 1,
  canRedo: future.length > 0,
  // The step that Undo takes back is the last one.
  undoLabel: past.length > 1 ? past[past.length - 1]!.label : null,
  redoLabel: future[0]?.label ?? null,
});

export const useHistoryStore = create<HistoryStore>((set, get) => ({
  past: [],
  future: [],
  maxHistory: 100,

  // ── Derived state ─────────────────────────────────────────────────────────
  // These are kept as store fields so Zustand subscribers can react to them.
  // They are updated synchronously inside every mutating action.
  canUndo: false,
  canRedo: false,
  undoLabel: null,
  redoLabel: null,

  // ── Actions ───────────────────────────────────────────────────────────────

  pushState(label, snapshot, opened) {
    set((state) => {
      const entry: HistoryEntry = {
        timestamp: Date.now(),
        label,
        snapshot: structuredClone(snapshot) as BladeConfig,
        ...(opened && { opened }),
      };
      const past = [...state.past, entry];
      // The oldest goes, but not the blade that was opened: Reset needs it.
      while (past.length > state.maxHistory) past.splice(past.indexOf(openedStep(past)!) === 0 ? 1 : 0, 1);
      // A new action takes the place of what was undone.
      return stacks(past, []);
    });
  },

  goTo(at) {
    const { past, future } = get();
    const all = [...past, ...future];
    if (at < 0 || at >= all.length || at === past.length - 1) return null;
    set(stacks(all.slice(0, at + 1), all.slice(at + 1)));
    return all[at]!;
  },

  undo: () => get().goTo(get().past.length - 2),
  redo: () => get().goTo(get().past.length),
  clearHistory: () => set(stacks([], [])),
}));
