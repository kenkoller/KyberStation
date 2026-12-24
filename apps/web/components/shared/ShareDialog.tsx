'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalDialog } from '@/hooks/useModalDialog';
import { ShareBlade } from './ShareBlade';
import { SharePicture } from './SharePicture';

const WAYS = [
  { id: 'link', label: 'Link or file' },
  { id: 'picture', label: 'Picture or GIF' },
] as const;

/** Behind the Share button of both editors. */
export function ShareDialog({ onClose }: { onClose: () => void }) {
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  const [way, setWay] = useState<(typeof WAYS)[number]['id']>('link');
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
        className="max-h-full w-[520px] max-w-full space-y-3 overflow-y-auto rounded-panel border border-border-light bg-bg-secondary p-5 font-sans text-text-primary shadow-2xl"
      >
        <h2 id="share-title" className="text-ui-lg font-semibold">Share this blade</h2>
        <div role="group" aria-label="How to share it" className="inline-flex rounded-lg border border-border-subtle bg-bg-surface p-0.5">
          {WAYS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              data-help={`share-as-${id}`}
              aria-pressed={way === id}
              onClick={() => setWay(id)}
              className={`min-h-8 rounded-md px-3 text-ui-sm transition-colors ${way === id ? 'bg-accent-dim text-accent' : 'text-text-secondary hover:text-text-primary'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {way === 'link' ? <ShareBlade onOpened={onClose} /> : <SharePicture />}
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
