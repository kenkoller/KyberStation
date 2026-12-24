'use client';

import { useMemo, useState } from 'react';
import { ALL_PRESETS } from '@kyberstation/presets';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { GalleryColumnA } from './GalleryColumnA';
import { GalleryColumnB } from './GalleryColumnB';
import { GalleryDetailModal } from './GalleryDetailModal';
import { DEFAULT_FILTERS, filterPresets, type GalleryFilters } from './galleryAB.types';

/** The gallery as a list with the chosen blade large beside it. On a phone the list has the screen, and a blade opens in a window. */
export function GalleryAB(): JSX.Element {
  const [filters, setFilters] = useState<GalleryFilters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { isMobile, isTight } = useBreakpoint();
  const small = isMobile || isTight;
  const filtered = useMemo(() => filterPresets(ALL_PRESETS, filters), [filters]);

  const picked = filtered.find((p) => p.id === selectedId) ?? null;
  // Beside a list there is always one to look at.
  const shown = picked ?? (small ? null : (filtered[0] ?? null));

  const list = (
    <GalleryColumnA
      filters={filters}
      onFiltersChange={setFilters}
      filtered={filtered}
      selectedId={shown?.id ?? null}
      onSelect={setSelectedId}
      small={small}
    />
  );
  if (small) {
    return (
      <div className="min-w-0 flex-1">
        {list}
        {shown && <GalleryDetailModal preset={shown} onClose={() => setSelectedId(null)} />}
      </div>
    );
  }
  return <MainContentABLayout columnA={list} columnB={<GalleryColumnB preset={shown} />} resizeLabel="Preset list width" />;
}
