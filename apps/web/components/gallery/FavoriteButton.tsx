'use client';

import type { Preset } from '@kyberstation/presets';
import { useFavoritesStore } from '@/stores/favoritesStore';

/** The heart that keeps a library preset on the My blades shelf. */
export function FavoriteButton({ preset, className = '' }: { preset: Preset; className?: string }): JSX.Element {
  const on = useFavoritesStore((s) => s.ids.includes(preset.id));
  const toggle = useFavoritesStore((s) => s.toggle);
  return (
    <button
      type="button"
      onClick={() => toggle(preset.id)}
      aria-pressed={on}
      aria-label={`Favorite ${preset.name}`}
      title={on ? 'Remove from your favorites' : 'Add to your favorites'}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full bg-bg-deep/70 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
        on ? 'text-red-400' : 'text-text-secondary hover:text-text-primary'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z" />
      </svg>
    </button>
  );
}
