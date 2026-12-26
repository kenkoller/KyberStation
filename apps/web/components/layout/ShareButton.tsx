'use client';

import { useEffect, useState } from 'react';
import { ShareDialog } from '@/components/shared/lazyParts';
import { whenIdle } from '@/lib/whenIdle';

/** Opens the ways to send this blade, or to open one someone sent. */
export function ShareButton() {
  const [open, setOpen] = useState(false);
  useEffect(() => whenIdle(ShareDialog.preload), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Send this blade as a link or a file, or open one someone sent"
        aria-label="Share"
        aria-haspopup="dialog"
        data-help="share"
        className="inline-flex h-7 select-none items-center gap-1 rounded-interactive border border-border-subtle px-2 text-ui-xs font-medium text-text-muted transition-colors hover:border-border-light hover:text-text-secondary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-bg-secondary"
      >
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" className="shrink-0">
          <circle cx="13" cy="3" r="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="3" cy="8" r="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="13" cy="13" r="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="4.9" y1="7.1" x2="11.1" y2="4.0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="4.9" y1="8.9" x2="11.1" y2="12.0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="phone-sm:hidden desktop:hidden [@media(min-width:1360px)]:inline">Share</span>
      </button>
      {open && <ShareDialog onClose={() => setOpen(false)} />}
    </>
  );
}
