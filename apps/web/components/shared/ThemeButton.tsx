'use client';

import { useState } from 'react';
import { ThemeDialog } from './lazyParts';

/** Opens the themes. The caller styles it like the buttons around it. */
export function ThemeButton({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onPointerEnter={ThemeDialog.preload}
        onFocus={ThemeDialog.preload}
        title="Change the colors of KyberStation"
        aria-label={iconOnly ? 'Theme' : undefined}
        aria-haspopup="dialog"
        data-help="theme"
        className={className}
      >
        {iconOnly ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <circle cx="8" cy="8" r="6" />
            <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" stroke="none" />
          </svg>
        ) : (
          'Theme'
        )}
      </button>
      {open && <ThemeDialog onClose={() => setOpen(false)} />}
    </>
  );
}
