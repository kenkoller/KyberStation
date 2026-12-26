'use client';

import { useId, useState } from 'react';
import { countFilters, countMore, DEFAULT_FILTERS, MAIN_FILTERS, MORE_FILTERS, type GalleryFilters } from './galleryAB.types';

interface FilterRowsProps {
  filters: GalleryFilters;
  onFiltersChange: (next: GalleryFilters) => void;
  /** For the narrow column of the List view: menus, as on a phone. */
  narrow?: boolean;
}

type Row = (typeof MAIN_FILTERS)[number] | (typeof MORE_FILTERS)[number];

/**
 * Color, side and kind are always open; the rest waits behind "More filters",
 * which says how many of its own are on. Pressing a filter again takes it away.
 * On a phone each one is a menu, so none runs off the screen, and the parts
 * line up with whatever else is in the toolbar: `phone:order-…` says where.
 */
export function GalleryFilterRows({ filters, onFiltersChange, narrow = false }: FilterRowsProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const more = countMore(filters);
  const wide = 'flex flex-wrap items-center gap-x-6 gap-y-2 phone:hidden';
  const menus = `w-full gap-2 phone:order-1 phone:grid ${narrow ? 'grid' : 'hidden'}`;

  const chips = ({ key, label, options }: Row) => (
    <div key={key} className="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
      <span className="mr-1 text-ui-sm text-text-secondary">{label}</span>
      {options.filter((o) => o.id !== 'all').map((o) => {
        const on = filters[key] === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onFiltersChange({ ...filters, [key]: on ? 'all' : o.id })}
            aria-pressed={on}
            className={`min-h-7 rounded border px-2 text-ui-sm transition-colors ${
              on
                ? 'border-accent-border bg-accent-dim text-accent'
                : 'border-border-subtle text-text-secondary hover:border-border-light hover:text-text-primary'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
  const menu = ({ key, label, options }: Row) => (
    <select
      key={key}
      aria-label={label}
      value={filters[key]}
      onChange={(e) => onFiltersChange({ ...filters, [key]: e.target.value })}
      className={`min-h-9 w-full min-w-0 rounded border bg-bg-surface px-1.5 text-ui-sm phone:min-h-11 ${
        filters[key] === 'all' ? 'border-border-light text-text-secondary' : 'border-accent-border text-accent'
      }`}
    >
      {options.map((o) => (
        <option key={o.id} value={o.id}>{o.id === 'all' ? `Any ${label.toLowerCase()}` : o.label}</option>
      ))}
    </select>
  );
  const moreButton = (className: string) => (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={moreId}
      onClick={() => setOpen(!open)}
      className={`rounded border text-ui-sm transition-colors hover:text-text-primary ${
        more > 0 ? 'border-accent-border text-accent' : 'border-border-light text-text-secondary'
      } ${className}`}
    >
      More filters{more > 0 && ` (${more})`} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
    </button>
  );
  const starWarsOnly = (
    <label
      className="flex min-h-7 cursor-pointer select-none items-center gap-2 text-ui-sm text-text-secondary hover:text-text-primary phone:order-2 phone:min-h-11"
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
    <div className="flex w-full flex-col gap-2 phone:contents" data-help="gallery-filters">
      {!narrow && (
        <div className={wide} role="group" aria-label="Filters" data-testid="gallery-filters">
          {MAIN_FILTERS.map(chips)}
          {moreButton('min-h-7 px-2')}
        </div>
      )}
      <div className={`${menus} grid-cols-2 phone:grid-cols-[1fr_1fr_1.25fr]`} role="group" aria-label="Filters" data-testid="gallery-filters-phone">
        {MAIN_FILTERS.map(menu)}
        {narrow && moreButton('min-h-9 px-2 phone:hidden')}
      </div>
      {moreButton('hidden min-h-11 px-3 phone:order-1 phone:block')}
      {open && (
        <div id={moreId} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 phone:order-3" role="group" aria-label="More filters">
          {!narrow && <div className={wide}>{MORE_FILTERS.map(chips)}</div>}
          <div className={`${menus} grid-cols-2`}>{MORE_FILTERS.map(menu)}</div>
          {starWarsOnly}
        </div>
      )}
    </div>
  );
}

/** One way back to all blades. Only there while something narrows them down. */
export function ClearFilters({ filters, onFiltersChange, className = '' }: Omit<FilterRowsProps, 'narrow'> & { className?: string }): JSX.Element | null {
  const some = countFilters(filters) > 0;
  if (!some && filters.search.trim() === '') return null;
  return (
    <button
      type="button"
      onClick={() => onFiltersChange({ ...DEFAULT_FILTERS, shuffleSeed: filters.shuffleSeed })}
      className={`min-h-7 text-ui-sm text-accent underline underline-offset-4 phone:min-h-11 ${className}`}
    >
      {some ? 'Clear filters' : 'Clear search'}
    </button>
  );
}
