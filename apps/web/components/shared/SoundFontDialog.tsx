'use client';

import { createPortal } from 'react-dom';
import { useModalDialog } from '@/hooks/useModalDialog';
import { FontChooser } from './FontChooser';

/** Asked for when someone turns on the sound and there is none yet. */
export function SoundFontDialog({ onClose }: { onClose: () => void }) {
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
        aria-labelledby="sound-title"
        className="max-h-full w-[440px] max-w-full space-y-3 overflow-y-auto rounded-panel border border-border-light bg-bg-secondary p-4 font-sans text-text-primary shadow-2xl"
      >
        <h2 id="sound-title" className="text-ui-lg font-semibold">Hear your own sound font</h2>
        <p className="text-ui-sm text-text-secondary">
          Choose a sound font from your computer to hear it. That&rsquo;s the folder you copy to the SD card, with files like
          hum.wav, clsh01.wav and swingl01.wav. KyberStation comes without sounds.
        </p>
        <FontChooser onOpened={onClose} />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[32px] rounded-interactive border border-border-light px-3 text-ui-sm hover:bg-bg-surface"
          >
            Not now
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
