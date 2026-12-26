'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useModalDialog } from '@/hooks/useModalDialog';
import { openGalleryBlade } from '@/lib/openInEditor';
import { BladeDetails, BladeHero, CopyLinkButton, GALLERY_MAIN, GALLERY_PLAIN } from './BladeDetails';
import { useBladeTryOut } from './BladeTryOut';

export interface GalleryDetailModalProps {
  preset: Preset;
  onClose: () => void;
}

/**
 * One blade of the gallery in a window. The editor's open design only changes
 * on "Open in the editor", so looking around never costs anyone their work.
 */
export function GalleryDetailModal({ preset, onClose }: GalleryDetailModalProps): JSX.Element {
  const router = useRouter();
  // Shorter on a phone, so the blade and its buttons fit on the screen together.
  const { isMobile } = useBreakpoint();
  const tryOut = useBladeTryOut(preset.config as BladeConfig, isMobile ? 190 : 398, preset.shape, isMobile ? 78 : 110);
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });

  // The focused button is at the bottom; start at the top all the same.
  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [dialogRef]);

  const titleId = `gallery-detail-title-${preset.id}`;
  return (
    <div
      role="presentation"
      data-testid="gallery-detail-modal-backdrop"
      onClick={(e) => {
        // Not for a click that comes up from inside the window.
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm phone:pb-[72px]"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="gallery-detail-modal"
        data-preset-id={preset.id}
        className="relative flex max-h-full w-full max-w-4xl flex-col overflow-y-auto rounded-lg border border-border-subtle bg-bg-deep shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close detail view"
          className="absolute top-3 right-3 z-10 h-8 w-8 phone:h-11 phone:w-11 inline-flex items-center justify-center rounded-full border border-border-subtle text-text-muted hover:text-text-primary hover:border-border-light bg-bg-deep/80 transition-colors"
          data-testid="gallery-detail-close"
        >
          <span aria-hidden="true">✕</span>
        </button>

        <div className="flex flex-col md:flex-row">
          <BladeHero preset={preset} tryOut={tryOut} className="pb-0 pt-8 md:min-h-[480px] md:w-[240px] md:pb-8" />
          <div className="min-w-0 flex-1 space-y-5 px-6 py-6 md:py-8">
            <BladeDetails preset={preset} tryOut={tryOut} titleId={titleId} />
          </div>
        </div>

        {/* Stays in sight while the details scroll. */}
        <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle bg-bg-deep px-6 py-3">
          <CopyLinkButton config={preset.config as BladeConfig} />
          <button type="button" onClick={onClose} className={GALLERY_PLAIN} data-testid="gallery-detail-cancel">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              openGalleryBlade(preset);
              router.push('/editor');
            }}
            data-autofocus
            className={GALLERY_MAIN}
            data-testid="gallery-detail-open"
          >
            Open in the editor
          </button>
        </footer>
      </div>
    </div>
  );
}
