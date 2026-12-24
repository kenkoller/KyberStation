'use client';

import { useHelpStore } from '@/stores/helpStore';

/** Turns Help mode on and off. The caller styles it like the buttons around it. */
export function HelpSwitch({ className, short }: { className?: string; /** A question mark where there is no room for the word. */ short?: boolean }) {
  const on = useHelpStore((s) => s.on);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-keyshortcuts="H"
      onClick={() => useHelpStore.getState().setOn(!on)}
      data-help="help"
      data-help-free
      className={className}
    >
      {short && <span aria-hidden="true" className="px-0.5 sm:hidden">?</span>}
      <span className={short ? 'sr-only sm:not-sr-only' : undefined}>Help</span>
    </button>
  );
}
