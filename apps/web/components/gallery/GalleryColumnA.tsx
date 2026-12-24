'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { OptionList } from '@/components/shared/OptionList';
import { EraBadge, FactionBadge } from '@/components/shared/StatusSignal';
import { toCss } from '@/lib/ledColor';
import { openOwnBlade } from '@/lib/openInEditor';
import { toast } from '@/lib/toastManager';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';
import {
  COLOR_OPTIONS,
  DEFAULT_FILTERS,
  ERA_OPTIONS,
  FACTION_OPTIONS,
  SOURCE_OPTIONS,
  STYLE_OPTIONS,
  countFilters,
  presetContinuity,
  type GalleryFilters,
} from './galleryAB.types';
import { GallerySaberList } from './GallerySaberList';

export interface GalleryColumnAProps {
  filters: GalleryFilters;
  onFiltersChange: (next: GalleryFilters) => void;
  filtered: readonly Preset[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** On a phone the filters start folded, so the blades keep the screen. */
  small?: boolean;
}

const SMALL_BUTTON = 'min-h-7 rounded border border-border-subtle px-2 text-ui-xs text-text-secondary transition-colors hover:border-border-light hover:text-text-primary';

/** The List view's filters, and a row for every blade. */
export function GalleryColumnA({ filters, onFiltersChange, filtered, selectedId, onSelect, small = false }: GalleryColumnAProps): JSX.Element {
  // Theirs once pressed; before that the size of the screen decides.
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? !small;
  const ownBlades = useUserPresetStore((s) => s.presets);
  const hydrate = useUserPresetStore((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const update = <K extends keyof GalleryFilters>(key: K, value: GalleryFilters[K]) => onFiltersChange({ ...filters, [key]: value });
  const count = countFilters(filters);
  const narrowed = count > 0 || filters.search.trim() !== '';
  const mixed = filters.shuffleSeed !== null;

  return (
    <div className="flex h-full flex-col" data-testid="gallery-column-a">
      <div className="shrink-0 space-y-2 border-b border-border-subtle bg-bg-deep/50 px-3 py-2" data-testid="gallery-column-a-filters">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => update('search', e.target.value)}
          placeholder="Search by name or character"
          className="min-h-9 w-full rounded border border-border-light bg-bg-surface px-2.5 text-ui-sm text-text-primary outline-none placeholder:text-text-muted focus:border-accent-border"
          aria-label="Search presets"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setChosen(!open)}
            className={SMALL_BUTTON}
            aria-expanded={open}
            aria-controls="gallery-column-a-filter-rows"
            data-testid="gallery-column-a-filters-toggle"
          >
            Filters{count > 0 && `: ${count}`} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
          </button>
          <button
            type="button"
            onClick={() => update('shuffleSeed', Date.now())}
            className={`${SMALL_BUTTON} ${mixed ? '!border-accent-border !text-accent' : ''}`}
            title={mixed ? 'Another random order' : 'Random order'}
            aria-pressed={mixed}
          >
            Shuffle
          </button>
          {(narrowed || mixed) && (
            <button type="button" onClick={() => onFiltersChange(DEFAULT_FILTERS)} className="min-h-7 px-1 text-ui-xs text-accent underline underline-offset-4" title="All blades, in the usual order">
              Clear
            </button>
          )}
          <span className="text-ui-xs tabular-nums text-text-muted" aria-live="polite" data-testid="gallery-column-a-count">
            {narrowed && `${filtered.length} ${filtered.length === 1 ? 'blade' : 'blades'}`}
          </span>
          <GallerySaberList wrapperClassName="ml-auto" className={`${SMALL_BUTTON} inline-flex items-center whitespace-nowrap`} />
        </div>

        {open && (
          <div id="gallery-column-a-filter-rows" className="space-y-2">
            <FilterRow label="Era" value={filters.era} options={ERA_OPTIONS} onChange={(v) => update('era', v)} />
            <FilterRow label="Side" value={filters.faction} options={FACTION_OPTIONS} onChange={(v) => update('faction', v)} />
            <FilterRow label="Color" value={filters.colorFamily} options={COLOR_OPTIONS} onChange={(v) => update('colorFamily', v)} />
            <FilterRow label="Style" value={filters.styleFamily} options={STYLE_OPTIONS} onChange={(v) => update('styleFamily', v)} />
            <FilterRow label="Source" value={filters.continuity} options={SOURCE_OPTIONS} onChange={(v) => update('continuity', v)} />
            <label
              className="flex min-h-6 cursor-pointer select-none items-center gap-2 text-ui-xs text-text-secondary hover:text-text-primary"
              title="Hide designs from other films, games and myths, and our own"
            >
              <input type="checkbox" checked={filters.starWarsOnly} onChange={(e) => update('starWarsOnly', e.target.checked)} className="accent-accent" />
              Star Wars only
            </label>
          </div>
        )}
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
            <span className="text-ui-sm font-medium text-text-secondary">No presets match</span>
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

function FilterRow<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
      <span className="w-12 shrink-0 text-ui-xs text-text-muted">{label}</span>
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          aria-pressed={value === opt.id}
          className={`min-h-6 rounded border px-1.5 text-ui-xs transition-colors ${
            value === opt.id
              ? 'border-accent-border bg-accent-dim text-accent'
              : 'border-border-subtle text-text-muted hover:border-border-light hover:text-text-primary'
          }`}
        >
          {opt.label}
        </button>
      ))}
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
      <div className="inline-flex shrink-0 items-center gap-1" aria-hidden="true">
        <EraBadge era={preset.era} legends={presetContinuity(preset) === 'legends'} size="sm" />
        <FactionBadge faction={preset.affiliation} size="sm" />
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
