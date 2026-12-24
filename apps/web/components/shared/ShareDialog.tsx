'use client';

import { createPortal } from 'react-dom';
import { useModalDialog } from '@/hooks/useModalDialog';
import { ShareBlade } from './ShareBlade';

/** Behind the Share button of both editors. */
export function ShareDialog({ onClose }: { onClose: () => void }) {
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="max-h-full w-[460px] max-w-full space-y-3 overflow-y-auto rounded-panel border border-border-light bg-bg-secondary p-5 font-sans text-text-primary shadow-2xl"
      >
        <h2 id="share-title" className="text-ui-lg font-semibold">Share this blade</h2>
        <ShareBlade onOpened={onClose} />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-interactive border border-border-light px-3 text-ui-sm hover:bg-bg-surface"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
