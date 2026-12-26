'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { OptionList } from '@/components/shared/OptionList';
import { toCss } from '@/lib/ledColor';
import { openOwnBlade } from '@/lib/openInEditor';
import { toast } from '@/lib/toastManager';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';
import { countFilters, type GalleryFilters } from './galleryAB.types';
import { ClearFilters, GalleryFilterRows } from './GalleryFilterRows';
import { GallerySaberList } from './GallerySaberList';
import { GalleryViewToggle } from './GalleryViewToggle';

export interface GalleryColumnAProps {
  filters: GalleryFilters;
  onFiltersChange: (next: GalleryFilters) => void;
  filtered: readonly Preset[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const SMALL_BUTTON = 'min-h-9 rounded border border-border-light px-2.5 text-ui-sm text-text-secondary transition-colors hover:border-border-light hover:text-text-primary phone:min-h-11';

/** The List view's filters, and a row for every blade. */
export function GalleryColumnA({ filters, onFiltersChange, filtered, selectedId, onSelect }: GalleryColumnAProps): JSX.Element {
  const ownBlades = useUserPresetStore((s) => s.presets);
  const hydrate = useUserPresetStore((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const update = <K extends keyof GalleryFilters>(key: K, value: GalleryFilters[K]) => onFiltersChange({ ...filters, [key]: value });
  const narrowed = countFilters(filters) > 0 || filters.search.trim() !== '';
  const mixed = filters.shuffleSeed !== null;

  return (
    <div className="flex h-full flex-col" data-testid="gallery-column-a">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-subtle bg-bg-deep/50 px-3 py-2.5" data-testid="gallery-column-a-filters">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => update('search', e.target.value)}
          placeholder="Search by name or character"
          data-help="filter"
          className="min-h-9 w-full rounded border border-border-light bg-bg-surface px-2.5 text-ui-sm text-text-primary outline-none phone:w-auto phone:min-w-[180px] phone:flex-1 placeholder:text-text-muted focus:border-accent-border phone:min-h-11"
          aria-label="Search presets"
        />
        <GalleryFilterRows filters={filters} onFiltersChange={onFiltersChange} narrow />
        <GalleryViewToggle />
        <GallerySaberList wrapperClassName="ml-auto phone:order-2" className={`${SMALL_BUTTON} inline-flex items-center whitespace-nowrap`} />
        <div className="flex w-full items-center gap-3 phone:order-4">
          {!narrowed && <span className="text-ui-sm text-text-secondary">All blades</span>}
          <span className="text-ui-sm tabular-nums text-text-secondary" aria-live="polite" data-testid="gallery-column-a-count">
            {narrowed && `${filtered.length} ${filtered.length === 1 ? 'blade' : 'blades'}`}
          </span>
          <ClearFilters filters={filters} onFiltersChange={onFiltersChange} />
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, shuffleSeed: mixed ? null : Date.now() })}
            className={`${SMALL_BUTTON} ml-auto ${mixed ? '!border-accent-border !text-accent' : ''}`}
            title={mixed ? 'Go back to the usual order' : 'Mix up the order'}
            aria-pressed={mixed}
          >
            Shuffle
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {ownBlades.length > 0 && !narrowed && (
          <section className="border-b border-border-subtle" aria-labelledby="gallery-list-own" data-testid="my-presets-section">
            <h2 id="gallery-list-own" className="px-3 pb-1 pt-2 text-ui-sm font-semibold text-text-primary">My blades</h2>
            <ul className="divide-y divide-border-subtle" data-testid="my-presets-list">
              {ownBlades.map((preset) => <OwnRow key={preset.id} preset={preset} />)}
            </ul>
          </section>
        )}

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
            <span className="text-ui-sm font-medium text-text-secondary">No blades match</span>
            <span className="max-w-[240px] text-ui-xs leading-relaxed text-text-muted">Take away a filter or try another word.</span>
          </div>
        ) : (
          <OptionList
            aria-label="Preset library"
            aria-activedescendant={selectedId ? `gallery-row-${selectedId}` : undefined}
            className="divide-y divide-border-subtle"
          >
            {filtered.map((preset) => (
              <PresetRow key={preset.id} preset={preset} isSelected={preset.id === selectedId} onSelect={() => onSelect(preset.id)} />
            ))}
          </OptionList>
        )}
      </div>
    </div>
  );
}

const ROW = 'flex cursor-pointer items-center gap-2 border-l-2 px-3 py-2 outline-none transition-colors focus-visible:bg-bg-surface/80';

function PresetRow({ preset, isSelected, onSelect }: { preset: Preset; isSelected: boolean; onSelect: () => void }): JSX.Element {
  return (
    <li
      id={`gallery-row-${preset.id}`}
      role="option"
      aria-selected={isSelected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`${ROW} ${
        isSelected
          ? 'border-l-accent bg-accent-dim text-accent'
          : 'border-l-transparent text-text-primary hover:bg-bg-surface/50'
      }`}
      style={isSelected ? undefined : { boxShadow: `inset 3px 0 0 ${toCss(preset.config.baseColor)}` }}
      data-preset-id={preset.id}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-ui-sm font-medium" title={preset.name}>{preset.name}</div>
        {preset.character !== preset.name && (
          <div className="truncate text-ui-xs text-text-muted" title={preset.character}>{preset.character}</div>
        )}
      </div>
    </li>
  );
}

function OwnRow({ preset }: { preset: UserPreset }): JSX.Element {
  const router = useRouter();
  const remove = () => {
    if (!window.confirm(`Delete "${preset.name}"? This cannot be undone.`)) return;
    void useUserPresetStore.getState().deletePreset(preset.id);
    toast.success(`Deleted "${preset.name}"`);
  };
  return (
    <li className="flex items-center gap-1 pr-2 hover:bg-bg-surface/50" style={{ boxShadow: `inset 3px 0 0 ${toCss(preset.config.baseColor)}` }}>
      <button
        type="button"
        onClick={() => {
          openOwnBlade(preset);
          router.push('/editor');
        }}
        title={`Open ${preset.name} in the editor`}
        className="min-h-9 min-w-0 flex-1 truncate px-3 text-left text-ui-sm font-medium text-text-primary"
        data-testid={`user-preset-row-${preset.id}`}
      >
        {preset.name}
      </button>
      <OnSaberButton name={preset.name} config={preset.config as BladeConfig} source={{ type: 'custom', userPresetId: preset.id }} />
      <button
        type="button"
        onClick={remove}
        aria-label={`Delete ${preset.name}`}
        className="min-h-6 shrink-0 px-1 text-ui-xs text-text-muted hover:text-red-400"
        data-testid={`delete-user-preset-${preset.id}`}
      >
        Delete
      </button>
    </li>
  );
}
