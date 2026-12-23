'use client';

import type { BladeLook } from '@/lib/blade/light';
import { useBladeLookStore } from '@/stores/bladeLookStore';

const LOOKS: ReadonlyArray<{ id: BladeLook; label: string; title: string }> = [
  { id: 'eye', label: 'To the eye', title: 'Rich color, as you see it in a room' },
  { id: 'camera', label: 'On camera', title: 'White core, as in photos and films' },
];

/** Changes how blades are drawn in the app. It never changes an export. */
export function BladeLookSwitch({ className = '' }: { className?: string }) {
  const look = useBladeLookStore((s) => s.look);
  const setLook = useBladeLookStore((s) => s.setLook);
  return (
    <div
      role="group"
      aria-label="Blade look"
      className={`inline-flex shrink-0 rounded border border-border-subtle overflow-hidden ${className}`}
    >
      {LOOKS.map(({ id, label, title }) => (
        <button
          key={id}
          type="button"
          title={title}
          aria-pressed={look === id}
          onClick={() => setLook(id)}
          className={`px-2.5 py-1 text-ui-xs transition-colors ${
            look === id
              ? 'bg-accent-dim text-accent'
              : 'text-text-muted hover:text-text-primary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
