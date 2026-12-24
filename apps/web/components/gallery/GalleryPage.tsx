'use client';

// The page at /gallery: a header with the Grid | List switch, and the chosen
// view. The choice is kept in `uiStore.galleryView`.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ToastContainer from '@/components/shared/ToastContainer';
import { DataTicker } from '@/components/hud/DataTicker';
import { useTickerStore } from '@/stores/tickerStore';
import { useUIStore, type GalleryView } from '@/stores/uiStore';
import { GalleryAB } from './GalleryAB';
import { GalleryGridView } from './GalleryGridView';

/** Grid or List as they left it. The page that arrives is drawn as the Grid, so the first picture here has to be too. */
function useGalleryView(): GalleryView {
  const kept = useUIStore((s) => s.galleryView);
  const [arrived, setArrived] = useState(false);
  useEffect(() => setArrived(true), []);
  return arrived ? kept : 'grid';
}

export function GalleryPage() {
  const galleryView = useGalleryView();

  const showTicker = useTickerStore((s) => s.on);
  return (
    <div className="flex flex-col h-screen bg-bg-primary text-text-primary overflow-hidden">
      <GalleryHeader />

      {/* Active gallery view body. Both views own their own filter chrome
          + inner scroll regions. The min-h-0 here is what lets nested
          overflow scroll regions actually scroll. */}
      <main id="main-content" className="flex-1 min-h-0 flex">
        <h1 className="sr-only">Preset gallery</h1>
        {galleryView === 'grid' ? <GalleryGridView /> : <GalleryAB />}
      </main>
      <ToastContainer />
      {showTicker && (
        <div
          className="shrink-0 border-t border-border-subtle bg-bg-deep/60 overflow-hidden"
          style={{ height: 12 }}
          aria-hidden="true"
        >
          <DataTicker
            data={GALLERY_TICKER_MESSAGES}
            speed={60}
            className="h-full flex items-center pointer-events-none"
          />
        </div>
      )}
    </div>
  );
}

/** Short message pool for the Gallery ticker — same vibe as the
 *  editor's ticker, subset of the messages to match Gallery context. */
const GALLERY_TICKER_MESSAGES = [
  'SYSTEMS NOMINAL',
  'PRESET LIBRARY READY',
  'KYBER ALIGNED',
  'STYLE ENGINE READY',
  'SMOOTHSWING V2',
  'FETT263 COMPAT',
  'FONT LIBRARY LOADED',
  'NEOPIXEL GAMMA LOCKED',
  'BLADE CALIBRATED',
  'PROFFIE OS 7.x',
];

// ─── Header ─────────────────────────────────────────────────────────────────

function headerNavLinkClass(active: boolean): string {
  return [
    'inline-flex min-h-8 items-center rounded border px-3 text-ui-sm transition-colors',
    active
      ? 'text-accent bg-accent-dim border-accent-border'
      : 'text-text-muted hover:text-text-primary border-transparent hover:border-border-subtle',
  ].join(' ');
}

function GalleryHeader() {
  const router = useRouter();
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const galleryView = useGalleryView();
  const setGalleryView = useUIStore((s) => s.setGalleryView);

  // Back to whichever editor they use, Simple or Advanced.
  const goEditor = () => {
    setActiveTab('design');
    router.push('/editor');
  };

  return (
    <header className="flex items-center justify-between px-3 tablet:px-6 desktop:px-6 py-3 bg-bg-secondary/60 border-b border-border-subtle shrink-0">
      <div className="flex items-center gap-8">
        <Link href="/" className="font-orbitron uppercase inline-flex min-h-6 items-center text-text-primary tracking-[0.18em] text-ui-base">
          KYBER<span className="text-accent">STATION</span>
        </Link>
        <nav className="phone:hidden flex items-center gap-1" aria-label="Top-level navigation">
          <button type="button" onClick={goEditor} className={headerNavLinkClass(false)}>
            Editor
          </button>
          <Link
            href="/gallery"
            className={headerNavLinkClass(true)}
            aria-current="page"
          >
            Gallery
          </Link>
        </nav>
      </div>
      <div className="flex items-center gap-4">
        <GalleryViewToggle current={galleryView} onChange={setGalleryView} />
      </div>
    </header>
  );
}

// ─── View toggle [ Grid | List ] ────────────────────────────────────────────
//
// Two-state segmented control, persisted via uiStore.galleryView.
// Defaults to 'grid' for new users; stays sticky once changed.

function GalleryViewToggle({
  current,
  onChange,
}: {
  current: GalleryView;
  onChange: (v: GalleryView) => void;
}): JSX.Element {
  return (
    <div
      role="group"
      aria-label="Gallery view"
      className="inline-flex items-center rounded border border-border-subtle bg-bg-deep/40 p-0.5"
      data-testid="gallery-view-toggle"
    >
      <ToggleButton
        active={current === 'grid'}
        onClick={() => onChange('grid')}
        label="Grid"
        testId="gallery-view-toggle-grid"
        title="Blades as cards, on one page"
      />
      <ToggleButton
        active={current === 'list'}
        onClick={() => onChange('list')}
        label="List"
        testId="gallery-view-toggle-list"
        title="A list, with the chosen design shown large"
      />
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  label,
  testId,
  title,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  testId: string;
  title: string;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      data-testid={testId}
      className={[
        'min-h-7 rounded px-3 text-ui-sm',
        'transition-colors',
        active
          ? 'text-accent bg-accent-dim'
          : 'text-text-muted hover:text-text-primary',
      ].join(' ')}
    >
      {label}
    </button>
  );
}

