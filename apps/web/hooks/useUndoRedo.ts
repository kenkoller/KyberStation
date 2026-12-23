'use client';

import { useCallback, useEffect } from 'react';
import { useHistoryStore, type HistoryEntry } from '@/stores/historyStore';
import { useBladeStore } from '@/stores/bladeStore';
import { beginHistoryRestore, endHistoryRestore } from '@/stores/historyRestoreFlag';
import { flushPendingHistory } from '@/stores/pendingHistory';
import { isTextEntryTarget } from '@/lib/keyboardTargets';
import { playUISound } from '@/lib/uiSounds';

function restore(entry: HistoryEntry | null): void {
  if (!entry) return;
  // Keeps useHistoryTracking from recording the restored design as an edit.
  beginHistoryRestore();
  try {
    useBladeStore.getState().setConfig(entry.snapshot);
  } finally {
    endHistoryRestore();
  }
  playUISound('button-click');
}

/** Undo and redo, with ⌘Z / ⇧⌘Z (Ctrl+Z / Ctrl+Y). Mount once per screen. */
export function useUndoRedo() {
  const canUndo = useHistoryStore((s) => s.canUndo);
  const canRedo = useHistoryStore((s) => s.canRedo);

  const undo = useCallback(() => {
    flushPendingHistory();
    // The flush may have just made this possible; the rendered flag is older.
    if (useHistoryStore.getState().canUndo) restore(useHistoryStore.getState().undo());
  }, []);

  const redo = useCallback(() => {
    flushPendingHistory();
    if (useHistoryStore.getState().canRedo) restore(useHistoryStore.getState().redo());
  }, []);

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
  }, [undo, redo]);

  return { canUndo, canRedo, undo, redo };
}
