'use client';

import { useUndoRedo } from '@/hooks/useUndoRedo';
import { HistoryMenu } from '@/components/shared/HistoryMenu';
import { useHistoryStore } from '@/stores/historyStore';

/** Undo and redo buttons for the header bar, with their keyboard shortcuts. */
export function UndoRedoButtons({ phone = false }: { /** Undo alone, large enough for a thumb. The rest is in the menu. */ phone?: boolean }) {
  const { canUndo, canRedo, undo, redo } = useUndoRedo();
  const undoLabel = useHistoryStore((s) => s.undoLabel);
  const redoLabel = useHistoryStore((s) => s.redoLabel);

  // ── Shared button styles ────────────────────────────────────────────────
  const baseClass =
    'flex items-center justify-center rounded-interactive text-ui-xs font-medium border transition-colors select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-bg-secondary';
  const size = phone ? 'h-11 w-11' : 'h-10 w-10 desktop:h-7 desktop:w-7';
  const activeClass =
    'border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light';
  const disabledClass =
    'border-transparent text-text-muted opacity-30 cursor-not-allowed';

  return (
    <div className="flex items-center gap-0.5" role="group" aria-label="Undo/Redo">
      <button
        onClick={undo}
        disabled={!canUndo}
        title={undoLabel ? `Undo: ${undoLabel}` : 'Nothing to undo'}
        aria-label={undoLabel ? `Undo: ${undoLabel}` : 'Undo'}
        className={`${baseClass} ${size} ${canUndo ? activeClass : disabledClass}`}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M3.5 5H10a4 4 0 0 1 0 8H6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="1,3 3.5,5 1,7"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="rotate(180 2.25 5)"
          />
        </svg>
      </button>

      {!phone && (
        <>
          <button
            onClick={redo}
            disabled={!canRedo}
            title={redoLabel ? `Redo: ${redoLabel}` : 'Nothing to redo'}
            aria-label={redoLabel ? `Redo: ${redoLabel}` : 'Redo'}
            className={`${baseClass} ${size} ${canRedo ? activeClass : disabledClass}`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M12.5 5H6a4 4 0 0 0 0 8h4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="14.5,3 12.5,5 14.5,7"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <HistoryMenu className={`${baseClass} ${activeClass} h-10 px-2 desktop:h-7`}>
            <span className="sr-only [@media(min-width:1200px)]:not-sr-only">History</span>
            <span aria-hidden="true" className="[@media(min-width:1200px)]:ml-1">▾</span>
          </HistoryMenu>
        </>
      )}
    </div>
  );
}
