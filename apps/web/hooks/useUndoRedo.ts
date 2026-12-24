'use client';

import { useEffect } from 'react';
import { openedStep, useHistoryStore, type HistoryEntry } from '@/stores/historyStore';
import { onBladesThereAre, onThisBlade } from '@/lib/blades';
import { onThisSaber } from '@/lib/onThisSaber';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { beginHistoryRestore, endHistoryRestore } from '@/stores/historyRestoreFlag';
import { flushPendingHistory, nameNextStep } from '@/stores/pendingHistory';
import { isTextEntryTarget } from '@/lib/keyboardTargets';

function restore(entry: HistoryEntry | null): void {
  if (!entry) return;
  // Keeps useHistoryTracking from recording the restored design as an edit.
  beginHistoryRestore();
  try {
    useBladeStore.getState().setConfig(onBladesThereAre(entry.snapshot));
  } finally {
    endHistoryRestore();
  }
}

// The flush may have just made these possible; a rendered flag is older.
export function undo(): void {
  flushPendingHistory();
  restore(useHistoryStore.getState().undo());
}

export function redo(): void {
  flushPendingHistory();
  restore(useHistoryStore.getState().redo());
}

/** Go to any step of the list, back or forward. */
export function goToStep(at: number): void {
  flushPendingHistory();
  restore(useHistoryStore.getState().goTo(at));
}

/** The blade as it was when it was opened. Undo brings the changes back. */
export function resetToOpened(): void {
  flushPendingHistory();
  const opened = openedStep(useHistoryStore.getState().past);
  if (!opened) return;
  nameNextStep('Reset the blade', true);
  useBladeStore.getState().setConfig(onBladesThereAre(structuredClone(opened.snapshot)));
}

/** A plain blade, on the same saber. Undo brings the design back. */
export function startAgain(): void {
  flushPendingHistory();
  const { config, setConfig } = useBladeStore.getState();
  nameNextStep('Started again', true);
  setConfig(onThisBlade(onThisSaber({ ...DEFAULT_CONFIG, name: 'My blade' }, config), config));
}

/** Undo and redo, with ⌘Z / ⇧⌘Z (Ctrl+Z / Ctrl+Y). Mount once per screen. */
export function useUndoRedo() {
  const canUndo = useHistoryStore((s) => s.canUndo);
  const canRedo = useHistoryStore((s) => s.canRedo);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.ctrlKey) return;
      // Text fields keep their own undo.
      if (isTextEntryTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return { canUndo, canRedo, undo, redo };
}
