'use client';

import { useMemo, useState } from 'react';
import { CANVAS_THEMES, type CanvasTheme } from '@/lib/canvasThemes';
import { EXTENDED_FACTION_THEMES, EXTENDED_LOCATION_THEMES } from '@/lib/extendedThemes';
import { ThemePreviewCard } from './ThemePreviewCard';

type Kind = 'all' | 'places' | 'sides';

const THEMES: Record<Kind, readonly CanvasTheme[]> = {
  all: [...CANVAS_THEMES, ...EXTENDED_LOCATION_THEMES, ...EXTENDED_FACTION_THEMES],
  places: [...CANVAS_THEMES, ...EXTENDED_LOCATION_THEMES],
  sides: EXTENDED_FACTION_THEMES,
};

const KINDS: ReadonlyArray<{ id: Kind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'places', label: 'Places' },
  { id: 'sides', label: 'Sides' },
];

interface ThemePickerPanelProps {
  activeThemeId: string;
  onSelectTheme: (themeId: string) => void;
  className?: string;
}

/** Every theme of the app, to pick one from. */
export function ThemePickerPanel({ activeThemeId, onSelectTheme, className = '' }: ThemePickerPanelProps) {
  const [kind, setKind] = useState<Kind>('all');
  const [search, setSearch] = useState('');
  const themes = useMemo(() => {
    const wanted = search.trim().toLowerCase();
    return THEMES[kind].filter((t) => t.label.toLowerCase().includes(wanted));
  }, [kind, search]);

  return (
    <div className={`flex max-h-full flex-col gap-3 overflow-hidden font-sans ${className}`}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kind of theme" data-help="theme-filter">
        {KINDS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            onClick={() => setKind(id)}
            className={`min-h-[28px] rounded-interactive border px-2.5 text-ui-sm transition-colors ${
              kind === id ? 'border-accent bg-accent-dim text-accent' : 'border-border-subtle text-text-secondary hover:text-text-primary'
            }`}
          >
            {label}
          </button>
        ))}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Find a theme"
          aria-label="Find a theme"
          data-help="filter"
          className="min-h-[28px] min-w-0 flex-1 basis-32 rounded-interactive border border-border-subtle bg-bg-deep px-2.5 text-ui-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
        />
      </div>
      <div
        role="group"
        aria-label="Themes"
        data-help="theme-pick"
        className="grid flex-1 auto-rows-max content-start gap-2 overflow-y-auto p-0.5"
        style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(116px, 1fr))' }}
      >
        {themes.map((theme) => (
          <ThemePreviewCard
            key={theme.id}
            theme={theme}
            isActive={activeThemeId === theme.id}
            onClick={() => onSelectTheme(theme.id)}
          />
        ))}
        {themes.length === 0 && (
          <p className="col-span-full py-6 text-center text-ui-sm text-text-secondary">No theme called &ldquo;{search}&rdquo;</p>
        )}
      </div>
    </div>
  );
}
