'use client';

import { useMetaKey } from '@/lib/platform';
import { useCommandStore } from '@/stores/commandStore';

/** Looks like the search field it opens (CommandPalette). */
export function FindBox({ className = '' }: { className?: string }) {
  const open = useCommandStore((s) => s.open);
  const { symbol, sep } = useMetaKey();
  const key = `${symbol}${sep}K`;
  return (
    <button
      type="button"
      onClick={open}
      title={`Type a few letters to find any page, effect or theme. Key: ${key}`}
      aria-label="Find anything"
      aria-haspopup="dialog"
      aria-keyshortcuts={symbol === '⌘' ? 'Meta+K' : 'Control+K'}
      data-help="find"
      className={`inline-flex h-7 min-w-0 items-center gap-1.5 rounded-interactive border border-border-subtle bg-bg-deep px-2 text-left font-sans text-ui-xs text-text-muted transition-colors hover:border-border-light hover:text-text-secondary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 ${className}`}
    >
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="shrink-0" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5 14 14" />
      </svg>
      <span className="min-w-0 flex-1 truncate">Find anything</span>
      <kbd className="shrink-0 font-sans text-ui-xs text-text-muted" aria-hidden="true">{key}</kbd>
    </button>
  );
}
