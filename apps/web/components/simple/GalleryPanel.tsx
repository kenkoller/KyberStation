'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { ALL_PRESETS, type Preset } from '@kyberstation/presets';
import {
  COLOR_OPTIONS, countFilters, DEFAULT_FILTERS, ERA_OPTIONS, FACTION_OPTIONS, filterPresets, STYLE_OPTIONS, type GalleryFilters,
} from '@/components/gallery/galleryAB.types';
import { openLook } from '@/lib/simple/design';
import { useBladeStore } from '@/stores/bladeStore';
import { Card } from './parts';
import styles from './SimpleEditor.module.css';

/** Cards added each time the end of the list comes near. */
const STEP = 24;

/** The name on the card, not the short one the design carries for the saber's card. */
const LIBRARY: Preset[] = ALL_PRESETS.map((p) => ({ ...p, config: { ...p.config, name: p.name } }));

const FILTERS = [
  { key: 'colorFamily', label: 'Color', options: COLOR_OPTIONS },
  { key: 'styleFamily', label: 'Style', options: STYLE_OPTIONS },
  { key: 'faction', label: 'Side', options: FACTION_OPTIONS },
  { key: 'era', label: 'Era', options: ERA_OPTIONS },
] as const;

function aboutBlade({ name, character, config }: Preset): string | undefined {
  if ((config as BladeConfig).importedRawCode) return 'Written in code, so it stays as it is';
  return character === name ? undefined : character;
}

interface Props {
  filters: GalleryFilters;
  onFilters: (next: GalleryFilters) => void;
  onPick: (design: BladeConfig) => void;
  onClose: () => void;
  /** Whether it was just opened with its button, which is gone now. */
  takeFocus: boolean;
}

/** The whole gallery beside the blade: one tap opens a look, and the list stays for the next. */
export function GalleryPanel({ filters, onFilters, onPick, onClose, takeFocus }: Props) {
  const config = useBladeStore((s) => s.config);
  const current = useMemo(() => JSON.stringify(config), [config]);
  const isOpen = (p: Preset) =>
    p.name === config.name && JSON.stringify(openLook({ config: p.config as BladeConfig }, config)) === current;

  const found = useMemo(() => filterPresets(LIBRARY, filters), [filters]);
  const narrowed = countFilters(filters) > 0 || filters.search.trim() !== '';

  const backRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Coming back from another tab, the open blade is in sight again. Only on arrival.
  const [shown, setShown] = useState(() => STEP * (Math.ceil((found.findIndex(isOpen) + 1) / STEP) + 1));
  useEffect(() => {
    if (takeFocus) backRef.current?.focus();
    else listRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
  }, []);

  const hasMore = shown < found.length;
  useEffect(() => {
    const end = endRef.current;
    if (!hasMore || !end) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setShown((n) => n + STEP), {
      root: end.closest('[role="tabpanel"]'),
      rootMargin: '0px 0px 600px 0px',
    });
    observer.observe(end);
    return () => observer.disconnect();
  }, [hasMore, shown, found]);

  const change = (next: Partial<GalleryFilters>) => {
    onFilters({ ...filters, ...next });
    setShown(STEP);
    const panel = listRef.current?.closest('[role="tabpanel"]');
    if (panel) panel.scrollTop = 0;
  };

  return (
    <section className={styles.library} aria-label="Gallery">
      <div className={styles.find}>
        <button ref={backRef} type="button" className={styles.back} onClick={onClose}>
          Back
        </button>
        <input
          type="search"
          value={filters.search}
          onChange={(e) => change({ search: e.target.value })}
          placeholder="Search by name or character"
          aria-label="Search the gallery"
          data-help="filter"
        />
        <div className={styles.filters} role="group" aria-label="Filters" data-help="gallery-filters">
          {FILTERS.map(({ key, label, options }) => (
            <select
              key={key}
              aria-label={label}
              value={filters[key]}
              data-on={filters[key] !== 'all'}
              onChange={(e) => change({ [key]: e.target.value })}
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id === 'all' ? `Any ${label.toLowerCase()}` : o.label}
                </option>
              ))}
            </select>
          ))}
          {narrowed && (
            <button type="button" className={styles.textLink} onClick={() => change(DEFAULT_FILTERS)}>
              Clear
            </button>
          )}
        </div>
        <span className={styles.count} aria-live="polite">
          {narrowed && `${found.length} ${found.length === 1 ? 'blade' : 'blades'}`}
        </span>
        <Link href="/gallery" className={styles.textLink} data-help="gallery">
          Gallery page
        </Link>
      </div>

      {found.length === 0 ? (
        <p className={styles.note}>No blades match. Try another word, or clear the filters.</p>
      ) : (
        <ul ref={listRef} className={styles.grid} aria-label="Blades" data-help="looks">
          {found.slice(0, shown).map((p) => (
            <li key={p.id}>
              <Card
                name={p.name}
                about={aboutBlade(p)}
                config={p.config as BladeConfig}
                selected={isOpen(p)}
                onPick={onPick}
              />
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <div ref={endRef}>
          <button type="button" className={styles.textLink} onClick={() => setShown((n) => n + STEP)}>
            Show more
          </button>
        </div>
      )}
    </section>
  );
}
