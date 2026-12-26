'use client';

import { useEffect, useState } from 'react';
import { useAddressPart } from '@/components/marketing/SiteLink';
import { leaveMyBlades, MY_BLADES } from '@/lib/galleryAddress';
import { useUIStore, type GalleryView } from '@/stores/uiStore';

/**
 * Grid or List as they left it. The page that arrives is drawn as the Grid, so
 * the first picture here has to be too. My blades are a shelf of the Grid.
 */
export function useGalleryView(): GalleryView {
  const kept = useUIStore((s) => s.galleryView);
  const forMyBlades = useAddressPart() === MY_BLADES;
  const [arrived, setArrived] = useState(false);
  useEffect(() => setArrived(true), []);
  return arrived && !forMyBlades ? kept : 'grid';
}

const VIEWS: ReadonlyArray<{ id: GalleryView; label: string; title: string }> = [
  { id: 'grid', label: 'Grid', title: 'Blades as cards, on one page' },
  { id: 'list', label: 'List', title: 'A list, with the chosen design shown large' },
];

/** Grid or List, kept for the next visit. */
export function GalleryViewToggle({ className = '' }: { className?: string }): JSX.Element {
  const current = useGalleryView();
  const setView = useUIStore((s) => s.setGalleryView);
  return (
    <div role="group" aria-label="Gallery view" className={`inline-flex shrink-0 rounded border border-border-light p-0.5 ${className}`} data-testid="gallery-view-toggle">
      {VIEWS.map(({ id, label, title }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            setView(id);
            leaveMyBlades();
          }}
          aria-pressed={current === id}
          title={title}
          data-testid={`gallery-view-toggle-${id}`}
          className={`min-h-[30px] rounded-sm px-3 text-ui-sm transition-colors phone:min-h-10 ${
            current === id ? 'bg-accent-dim text-accent' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
