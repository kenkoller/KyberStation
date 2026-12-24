'use client';

import { useHelpStore } from '@/stores/helpStore';

/** Turns Help mode on and off. The caller styles it like the buttons around it. */
export function HelpSwitch({ className }: { className?: string }) {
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
      Help
    </button>
  );
}
