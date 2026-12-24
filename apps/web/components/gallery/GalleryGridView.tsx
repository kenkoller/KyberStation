'use client';

// ─── GalleryGridView — the gallery's default view ─────────────────────────
//
// Opens on short shelves (My blades, Interactive, films, Unusual, New). Searching
// or "See all" switches to the whole library with its filters.
//
// A click on a card opens `GalleryDetailModal`; it does NOT load the preset,
// which would replace unsaved work. Loading happens only from the modal.

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ALL_PRESETS, type Preset } from '@kyberstation/presets';
import { guideHref } from '@/components/guides/guides';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { GALLERY_SHELVES, presetsById } from '@/lib/galleryShelves';
import { useFavoritesStore } from '@/stores/favoritesStore';
import {
  COLOR_OPTIONS,
  countFilters,
  DEFAULT_FILTERS,
  ERA_OPTIONS,
  FACTION_OPTIONS,
  filterPresets,
  SOURCE_OPTIONS,
  STYLE_OPTIONS,
  type GalleryFilters,
} from './galleryAB.types';
import { GalleryCard } from './GalleryCard';
import { GalleryDetailModal } from './GalleryDetailModal';
import { YoursShelf } from './YoursShelf';

const BUTTON =
  'inline-flex min-h-9 shrink-0 items-center gap-1 rounded border border-border-light px-3 text-ui-sm text-text-secondary transition-colors hover:text-text-primary';

export function GalleryGridView({ startWithAll = false }: { startWithAll?: boolean }): JSX.Element {
  const [showAll, setShowAll] = useState(startWithAll);
  const [filters, setFilters] = useState<GalleryFilters>(DEFAULT_FILTERS);
  const [selectedPreset, setSelectedPreset] = useState<Preset | null>(null);
  // One card moves at a time, wherever it is on the page.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const still = useReducedMotion();
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const loadFavorites = useFavoritesStore((s) => s.load);

  useEffect(() => loadFavorites(), [loadFavorites]);

  const filtered = useMemo(() => filterPresets(ALL_PRESETS, filters), [filters]);

  const onDeactivate = useCallback((key: string) => setActiveKey((now) => (now === key ? null : now)), []);
  const onOpen = useCallback((preset: Preset) => {
    setActiveKey(null);
    setSelectedPreset(preset);
  }, []);
  const closeDetail = useCallback(() => setSelectedPreset(null), []);

  const card = (preset: Preset, place: string) => {
    const cardKey = `${place}:${preset.id}`;
    return (
      <GalleryCard
        key={cardKey}
        preset={preset}
        cardKey={cardKey}
        active={activeKey === cardKey}
        still={still}
        onActivate={setActiveKey}
        onDeactivate={onDeactivate}
        onOpen={onOpen}
        small={place !== 'all'}
      />
    );
  };

  return (
    <div className="flex flex-col h-full overflow-hidden" data-testid="gallery-grid-view">
      <GalleryToolbar
        filters={filters}
        onFiltersChange={(next) => {
          setFilters(next);
          setShowAll(true);
        }}
        filteredCount={filtered.length}
        showAll={showAll}
        onShowAll={() => setShowAll(true)}
        onShowShelves={() => {
          setFilters(DEFAULT_FILTERS);
          setShowAll(false);
        }}
      />

      {/* A new key starts each view at its top. */}
      <div key={showAll ? 'all' : 'shelves'} className="flex-1 min-h-0 overflow-y-auto" data-testid="gallery-grid-scroll">
        {!showAll ? (
          <div data-testid="gallery-shelves">
            <YoursShelf
              activeKey={activeKey}
              still={still}
              onActivate={setActiveKey}
              onDeactivate={onDeactivate}
              favorites={presetsById(favoriteIds).map((p) => card(p, 'yours'))}
            />
            {GALLERY_SHELVES.map(({ title, about, presets }) => (
              <section key={title} aria-label={title} className="py-4">
                <div className="px-4 pb-3">
                  <h2 className="text-ui-xl font-semibold text-text-primary">{title}</h2>
                  <p className="text-ui-sm text-text-secondary">{about}</p>
                </div>
                <ul className="flex gap-3 overflow-x-auto px-4 pb-2">{presets.map((p) => card(p, title))}</ul>
              </section>
            ))}
            <div className="px-4 pb-8 pt-2">
              <button type="button" className={BUTTON} onClick={() => setShowAll(true)}>
                See all {ALL_PRESETS.length}
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="px-3 py-12 flex flex-col items-center justify-center gap-2 text-center"
            data-testid="gallery-grid-empty"
          >
            <span className="text-ui-base text-text-secondary font-medium">No presets match</span>
            <span className="text-ui-sm text-text-muted leading-relaxed max-w-[320px]">
              Try clearing a filter or adjusting your search query.
            </span>
          </div>
        ) : (
          <ul
            className="grid gap-3 p-3 md:gap-4 md:p-4 justify-center"
            style={{
              // Two columns on a phone, more as the window widens, and one on
              // screens too narrow for two.
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(160px, 100%), 200px))',
            }}
            aria-label={`${filtered.length} presets`}
            data-testid="gallery-grid-list"
          >
            {filtered.map((preset) => card(preset, 'all'))}
          </ul>
        )}
      </div>

      {selectedPreset !== null && <GalleryDetailModal preset={selectedPreset} onClose={closeDetail} />}
    </div>
  );
}

// ─── Toolbar ──────────────────────────────────────────────────────────────

interface GalleryToolbarProps {
  filters: GalleryFilters;
  onFiltersChange: (next: GalleryFilters) => void;
  filteredCount: number;
  showAll: boolean;
  onShowAll: () => void;
  onShowShelves: () => void;
}

function GalleryToolbar({
  filters,
  onFiltersChange,
  filteredCount,
  showAll,
  onShowAll,
  onShowShelves,
}: GalleryToolbarProps): JSX.Element {
  const { isMobile } = useBreakpoint();
  // Null until chosen: open where there is room, one button on a phone.
  const [choice, setChoice] = useState<boolean | null>(null);
  const filtersOpen = choice ?? !isMobile;
  const active = countFilters(filters);

  const update = <K extends keyof GalleryFilters>(key: K, value: GalleryFilters[K]) =>
    onFiltersChange({ ...filters, [key]: value });

  return (
    <div className="px-4 py-3 border-b border-border-subtle bg-bg-deep/50 shrink-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* First in both views, so typing here keeps its focus when the view changes. */}
        <input
          type="search"
          value={filters.search}
          onChange={(e) => update('search', e.target.value)}
          placeholder={`Search ${ALL_PRESETS.length} presets…`}
          className="min-h-9 min-w-[180px] max-w-[320px] flex-1 rounded border border-border-light bg-bg-surface px-3 text-ui-md text-text-primary outline-none placeholder:text-text-muted focus:border-accent-border"
          aria-label="Search presets"
        />
        {showAll ? (
          <>
            <button
              type="button"
              className={BUTTON}
              onClick={() => setChoice(!filtersOpen)}
              aria-expanded={filtersOpen}
              aria-controls="gallery-grid-filter-rows"
              data-testid="gallery-grid-filters-toggle"
            >
              Filters{active > 0 && ` (${active})`}
            </button>
            <button type="button" className={BUTTON} onClick={onShowShelves}>
              Back to shelves
            </button>
            <span className="ml-auto inline-flex items-center gap-2">
              <span
                className="text-ui-xs font-mono text-text-muted tabular-nums"
                aria-live="polite"
                data-testid="gallery-grid-count"
              >
                {filteredCount} / {ALL_PRESETS.length}
              </span>
              <button
                type="button"
                onClick={() => update('shuffleSeed', Date.now())}
                className={BUTTON}
                title="Mix up the order"
                data-testid="gallery-grid-shuffle"
              >
                Shuffle
              </button>
              {filters.shuffleSeed !== null && (
                <button
                  type="button"
                  onClick={() => update('shuffleSeed', null)}
                  className={BUTTON}
                  title="Go back to the usual order"
                >
                  Reset
                </button>
              )}
            </span>
          </>
        ) : (
          <>
            <button type="button" className={BUTTON} onClick={onShowAll} data-testid="gallery-see-all">
              See all {ALL_PRESETS.length}
            </button>
            <Link
              href={guideHref('first-blade')}
              className="ml-auto inline-flex min-h-9 items-center px-2 text-ui-sm text-text-secondary underline underline-offset-4 hover:text-text-primary"
            >
              Guide
            </Link>
          </>
        )}
      </div>

      {showAll && filtersOpen && (
        <div
          id="gallery-grid-filter-rows"
          className="flex max-h-[45vh] flex-wrap items-center gap-x-5 gap-y-2 overflow-y-auto"
          data-testid="gallery-grid-filters"
        >
          <ToolbarFilter label="Era" value={filters.era} options={ERA_OPTIONS} onChange={(v) => update('era', v)} />
          <ToolbarFilter label="Side" value={filters.faction} options={FACTION_OPTIONS} onChange={(v) => update('faction', v)} />
          <ToolbarFilter label="Color" value={filters.colorFamily} options={COLOR_OPTIONS} onChange={(v) => update('colorFamily', v)} />
          <ToolbarFilter label="Style" value={filters.styleFamily} options={STYLE_OPTIONS} onChange={(v) => update('styleFamily', v)} />
          <ToolbarFilter label="Source" value={filters.continuity} options={SOURCE_OPTIONS} onChange={(v) => update('continuity', v)} />
          <label
            className="flex min-h-6 cursor-pointer select-none items-center gap-2 text-ui-xs text-text-secondary hover:text-text-primary"
            title="Hide tributes to other films and games, mythology, and KyberStation showcase blades"
          >
            <input
              type="checkbox"
              checked={filters.starWarsOnly}
              onChange={(e) => update('starWarsOnly', e.target.checked)}
              className="accent-accent"
            />
            Star Wars only
          </label>
          {active > 0 && (
            <button
              type="button"
              className="min-h-6 px-1 text-ui-xs text-accent underline"
              onClick={() =>
                onFiltersChange({ ...DEFAULT_FILTERS, search: filters.search, shuffleSeed: filters.shuffleSeed })
              }
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ToolbarFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
      <span className="mr-0.5 text-ui-xs text-text-muted">{label}</span>
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          aria-pressed={value === opt.id}
          className={`min-h-6 rounded border px-2 text-ui-xs transition-colors ${
            value === opt.id
              ? 'border-accent-border bg-accent-dim/30 text-accent'
              : 'border-border-subtle text-text-secondary hover:border-border-light hover:text-text-primary'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
