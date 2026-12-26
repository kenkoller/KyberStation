'use client';

import { useState } from 'react';
import { presetsOn, removeSaber } from '@/lib/removeSaber';
import { presets } from '@/components/shared/SaberList';
import type { SaberProfile } from '@/stores/saberProfileStore';

/** Asks first when presets would go with it. An empty saber goes right away. Both can be undone. */
export function useRemoveSaber() {
  const [asking, setAsking] = useState<string | null>(null);
  return {
    /** The saber it asks about now. */
    asking,
    start: (saber: SaberProfile) => (presetsOn(saber) > 0 ? setAsking(saber.id) : removeSaber(saber.id)),
    stop: () => setAsking(null),
  };
}

/** The small cross at the end of a row. */
export function RemoveSaberButton({ saber, onPress }: { saber: SaberProfile; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`Remove ${saber.name}`}
      title="Remove this saber from the app"
      data-help="saber-remove"
      className="flex min-h-9 w-9 shrink-0 items-center justify-center rounded-interactive text-ui-sm text-text-muted transition-colors hover:bg-bg-surface hover:text-text-primary"
    >
      <span aria-hidden="true">✕</span>
    </button>
  );
}

export function RemoveSaberQuestion({ saber, onDone }: { saber: SaberProfile; onDone: () => void }) {
  return (
    <div
      role="group"
      aria-label={`Remove ${saber.name}?`}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        onDone();
      }}
      className="space-y-2 rounded-panel border border-border-light bg-bg-surface p-3"
    >
      <p className="text-ui-xs text-text-secondary">
        Remove <strong className="text-text-primary">{saber.name}</strong> and its {presets(presetsOn(saber))} from this app?
        Your real saber stays as it is.
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            removeSaber(saber.id);
            onDone();
          }}
          data-help="saber-remove"
          className="min-h-8 rounded-interactive bg-accent px-3 text-ui-xs font-semibold text-bg-deep"
        >
          Remove
        </button>
        <button
          type="button"
          onClick={onDone}
          autoFocus
          data-help="saber-remove"
          className="min-h-8 rounded-interactive border border-border-subtle px-3 text-ui-xs text-text-secondary hover:border-border-light hover:text-text-primary"
        >
          Keep it
        </button>
      </div>
    </div>
  );
}
