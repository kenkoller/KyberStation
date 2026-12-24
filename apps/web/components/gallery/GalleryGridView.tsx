'use client';

// ─── GalleryGridView — the gallery's default view ─────────────────────────
//
// One page: search and filters stay at the top, then come the visitor's own
// blades and a featured shelf, then the whole library. A search or a filter
// leaves only the matches.
//
// A click on a card opens `GalleryDetailModal`; it does NOT load the preset,
// which would replace unsaved work. Loading happens only from the modal.

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_PRESETS, type Preset } from '@kyberstation/presets';
import { guideHref } from '@/components/guides/guides';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { GALLERY_SHELVES, presetsById } from '@/lib/galleryShelves';
import { SaberListButton } from '@/components/shared/SaberListButton';
import { openGalleryBlade } from '@/lib/openInEditor';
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
import { SurpriseShelf } from './SurpriseShelf';
import { YoursShelf } from './YoursShelf';

/** Cards added each time the end of the list comes near. */
const STEP = 24;

const BUTTON =
  'inline-flex min-h-9 shrink-0 items-center gap-1 rounded border border-border-light px-3 text-ui-sm text-text-secondary transition-colors hover:text-text-primary';

export function GalleryGridView(): JSX.Element {
  const [filters, setFilters] = useState<GalleryFilters>(DEFAULT_FILTERS);
  const [shown, setShown] = useState(STEP);
  const [selectedPreset, setSelectedPreset] = useState<Preset | null>(null);
  // One card moves at a time, wherever it is on the page.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const still = useReducedMotion();
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const loadFavorites = useFavoritesStore((s) => s.load);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => loadFavorites(), [loadFavorites]);

  const filtered = useMemo(() => filterPresets(ALL_PRESETS, filters), [filters]);
  const narrowed = countFilters(filters) > 0 || filters.search.trim() !== '';
  const hasMore = shown < filtered.length;

  const onFiltersChange = (next: GalleryFilters) => {
    setFilters(next);
    setShown(STEP);
    // Shuffling mixes the library, wherever they are on the page; anything else shows its first matches.
    if (next.shuffleSeed === filters.shuffleSeed && scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  // Seen again after each step, as long as the end is still near the screen.
  useEffect(() => {
    const end = endRef.current;
    if (!hasMore || !end) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setShown((n) => n + STEP),
      { root: scrollRef.current, rootMargin: '0px 0px 1200px 0px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [hasMore, shown, filtered]);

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
    <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden" data-testid="gallery-grid-view">
      <GalleryToolbar
        filters={filters}
        onFiltersChange={onFiltersChange}
        results={narrowed ? filtered.length : null}
      />

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto phone:pb-16" data-testid="gallery-grid-scroll">
        {!narrowed && (
          <div data-testid="gallery-shelves">
            <YoursShelf
              activeKey={activeKey}
              still={still}
              onActivate={setActiveKey}
              onDeactivate={onDeactivate}
              favorites={presetsById(favoriteIds).map((p) => card(p, 'yours'))}
            />
            <FeaturedShelf card={card} />
            <SurpriseShelf activeKey={activeKey} still={still} onActivate={setActiveKey} onDeactivate={onDeactivate} />
          </div>
        )}
        <section aria-labelledby="gallery-library">
          <div className={narrowed ? 'sr-only' : 'flex items-center gap-2 px-4 pb-1 pt-4'}>
            <h2 id="gallery-library" className="mr-auto text-ui-xl font-semibold text-text-primary">
              {narrowed ? 'Matches' : 'The whole library'}
            </h2>
            {!narrowed && <ShuffleButtons filters={filters} onFiltersChange={onFiltersChange} />}
          </div>
          {filtered.length === 0 ? (
            <div
              className="px-3 py-12 flex flex-col items-center justify-center gap-3 text-center"
              data-testid="gallery-grid-empty"
            >
              <span className="text-ui-base font-medium text-text-secondary">No blades match</span>
              <button type="button" className={BUTTON} onClick={() => onFiltersChange(DEFAULT_FILTERS)}>
                Clear search and filters
              </button>
            </div>
          ) : (
            <ul
              // Two columns on a phone, more as the window widens, and one on
              // screens too narrow for two.
              className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 px-4 py-3 md:gap-4 phone:grid-cols-[repeat(auto-fill,minmax(min(150px,100%),1fr))]"
              aria-label="Blades"
              data-testid="gallery-grid-list"
            >
              {filtered.slice(0, shown).map((preset) => card(preset, 'all'))}
            </ul>
          )}
          {hasMore && (
            <div ref={endRef} className="flex justify-center pb-8 pt-2">
              <button type="button" className={BUTTON} onClick={() => setShown((n) => n + STEP)}>
                Show more
              </button>
            </div>
          )}
        </section>
      </div>

      {selectedPreset !== null && <GalleryDetailModal preset={selectedPreset} onClose={closeDetail} />}
    </div>
  );
}

// ─── Featured ─────────────────────────────────────────────────────────────

/** One shelf at a time, so the library below starts near the top of the page. */
function FeaturedShelf({ card }: { card: (preset: Preset, place: string) => JSX.Element }): JSX.Element {
  const [open, setOpen] = useState(0);
  const { title, about, presets } = GALLERY_SHELVES[open];
  return (
    <section aria-labelledby="gallery-featured" className="pb-2 pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-3">
        <h2 id="gallery-featured" className="text-ui-xl font-semibold text-text-primary">
          Featured
        </h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Featured shelf">
          {GALLERY_SHELVES.map((shelf, i) => (
            <Chip key={shelf.title} on={i === open} onClick={() => setOpen(i)}>
              {shelf.title}
            </Chip>
          ))}
        </div>
        <p className="w-full text-ui-sm text-text-secondary">{about}</p>
      </div>
      {/* A new key starts each shelf at its first card. */}
      <ul key={title} aria-label={title} className="flex gap-3 overflow-x-auto px-4 pb-2">
        {presets.map((p) => card(p, title))}
      </ul>
    </section>
  );
}

// ─── Toolbar ──────────────────────────────────────────────────────────────

interface FilterProps {
  filters: GalleryFilters;
  onFiltersChange: (next: GalleryFilters) => void;
}

function ShuffleButtons({ filters, onFiltersChange }: FilterProps): JSX.Element {
  return (
    <>
      <button
        type="button"
        onClick={() => onFiltersChange({ ...filters, shuffleSeed: Date.now() })}
        className={BUTTON}
        title="Mix up the order"
        data-testid="gallery-grid-shuffle"
      >
        Shuffle
      </button>
      {filters.shuffleSeed !== null && (
        <button
          type="button"
          onClick={() => onFiltersChange({ ...filters, shuffleSeed: null })}
          className={BUTTON}
          title="Go back to the usual order"
        >
          Usual order
        </button>
      )}
    </>
  );
}

const FILTER_ROWS = [
  { key: 'era', label: 'Era', options: ERA_OPTIONS },
  { key: 'faction', label: 'Side', options: FACTION_OPTIONS },
  { key: 'colorFamily', label: 'Color', options: COLOR_OPTIONS },
  { key: 'styleFamily', label: 'Style', options: STYLE_OPTIONS },
  { key: 'continuity', label: 'Source', options: SOURCE_OPTIONS },
] as const;

/** Always in sight. `results` is how many match, or null while nothing is narrowed down. */
function GalleryToolbar({ filters, onFiltersChange, results }: FilterProps & { results: number | null }): JSX.Element {
  const router = useRouter();
  const starWarsOnly = (
    <label
      className="flex min-h-6 shrink-0 cursor-pointer select-none items-center gap-2 text-ui-sm text-text-secondary hover:text-text-primary"
      title="Hide blades from other films and games, from myths, and our demos"
    >
      <input
        type="checkbox"
        checked={filters.starWarsOnly}
        onChange={(e) => onFiltersChange({ ...filters, starWarsOnly: e.target.checked })}
        className="accent-accent"
      />
      Star Wars only
    </label>
  );

  return (
    <div className="shrink-0 space-y-2.5 border-b border-border-subtle bg-bg-deep/50 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
          placeholder="Search by name or character"
          className="min-h-9 min-w-[180px] flex-1 rounded border border-border-light bg-bg-surface px-3 text-ui-md text-text-primary outline-none placeholder:text-text-muted focus:border-accent-border sm:max-w-[320px]"
          aria-label="Search the gallery"
        />
        <span className="text-ui-sm tabular-nums text-text-secondary" aria-live="polite" data-testid="gallery-grid-count">
          {results !== null && `${results} ${results === 1 ? 'blade' : 'blades'}`}
        </span>
        {results !== null && (
          <button
            type="button"
            className="min-h-6 text-ui-sm text-accent underline underline-offset-4"
            onClick={() => onFiltersChange({ ...DEFAULT_FILTERS, shuffleSeed: filters.shuffleSeed })}
          >
            Clear
          </button>
        )}
        <SaberListButton
          inEditor={false}
          onOpen={({ presetName, config }) => {
            openGalleryBlade({ name: presetName, config });
            router.push('/editor');
          }}
          wrapperClassName="ml-auto"
          className="inline-flex min-h-9 items-center whitespace-nowrap rounded border border-border-light bg-bg-surface px-3 text-ui-sm text-text-primary hover:border-accent-border"
        />
        <Link
          href={guideHref('first-blade')}
          className="inline-flex min-h-6 items-center text-ui-sm text-text-secondary underline underline-offset-4 hover:text-text-primary phone:hidden"
        >
          Guide
        </Link>
      </div>

      {/* On a phone one row to swipe, so the blades keep the screen. */}
      <div
        className="-mx-4 hidden items-center gap-2 overflow-x-auto px-4 phone:flex"
        role="group"
        aria-label="Filters"
        data-testid="gallery-grid-filters-phone"
      >
        {FILTER_ROWS.map(({ key, label, options }) => (
          <select
            key={key}
            aria-label={label}
            value={filters[key]}
            onChange={(e) => onFiltersChange({ ...filters, [key]: e.target.value })}
            className={`min-h-9 shrink-0 rounded border bg-bg-surface px-2 text-ui-sm ${
              filters[key] === 'all' ? 'border-border-light text-text-secondary' : 'border-accent-border text-accent'
            }`}
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.id === 'all' ? label : o.label}
              </option>
            ))}
          </select>
        ))}
        {starWarsOnly}
      </div>
      <div
        className="flex flex-wrap items-center gap-x-6 gap-y-2 phone:hidden"
        role="group"
        aria-label="Filters"
        data-testid="gallery-grid-filters"
      >
        {FILTER_ROWS.map(({ key, label, options }) => (
          <div key={key} className="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
            <span className="mr-1 text-ui-sm text-text-muted">{label}</span>
            {options.map((o) => (
              <Chip key={o.id} on={filters[key] === o.id} onClick={() => onFiltersChange({ ...filters, [key]: o.id })}>
                {o.label}
              </Chip>
            ))}
          </div>
        ))}
        {starWarsOnly}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-6 rounded border px-2 text-ui-sm transition-colors ${
        on
          ? 'border-accent-border bg-accent-dim/30 text-accent'
          : 'border-border-subtle text-text-secondary hover:border-border-light hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  );
}
