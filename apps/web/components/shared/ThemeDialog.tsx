'use client';

import { createPortal } from 'react-dom';
import { ThemePickerPanel } from '@/components/editor/ThemePickerPanel';
import { useModalDialog } from '@/hooks/useModalDialog';
import { useUIStore } from '@/stores/uiStore';

/** The colors of KyberStation itself. A pick shows at once, behind the dialog. */
export function ThemeDialog({ onClose }: { onClose: () => void }) {
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen: true, onClose });
  const theme = useUIStore((s) => s.canvasTheme);
  const setTheme = useUIStore((s) => s.setCanvasTheme);
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-title"
        className="flex h-full w-[420px] max-w-full flex-col gap-3 border-l border-border-light bg-bg-secondary p-4 font-sans text-text-primary shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="theme-title" className="text-ui-lg font-semibold">Theme</h2>
            <p className="text-ui-sm text-text-secondary">The colors of KyberStation. Your blade stays as it is.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[32px] shrink-0 rounded-interactive border border-border-light px-3 text-ui-sm hover:bg-bg-surface"
          >
            Done
          </button>
        </div>
        <ThemePickerPanel activeThemeId={theme} onSelectTheme={setTheme} className="min-h-0 flex-1" />
      </div>
    </div>,
    document.body,
  );
}
