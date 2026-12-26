'use client';

import { DataTicker } from '@/components/hud/DataTicker';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import ToastContainer from '@/components/shared/ToastContainer';
import { useTickerStore } from '@/stores/tickerStore';
import { FitForMySaber } from './BladeFit';
import { GalleryAB } from './GalleryAB';
import { GalleryGridView } from './GalleryGridView';
import { useGalleryView } from './GalleryViewToggle';

/** The page at /gallery: the site's header and the chosen view, which scrolls by itself. */
export function GalleryPage() {
  const view = useGalleryView();
  const showTicker = useTickerStore((s) => s.on);
  return (
    // On a phone the page ends above the menu at the bottom (MobileTabBar), so only the blades scroll.
    <div className="flex h-screen flex-col overflow-hidden bg-bg-primary text-text-primary phone:h-[calc(100dvh-56px-env(safe-area-inset-bottom))]">
      <MarketingHeader active="gallery" wide />
      <main id="main-content" className="flex min-h-0 flex-1">
        <h1 className="sr-only">Preset gallery</h1>
        <FitForMySaber>{view === 'grid' ? <GalleryGridView /> : <GalleryAB />}</FitForMySaber>
      </main>
      <ToastContainer />
      {showTicker && (
        <div className="shrink-0 overflow-hidden border-t border-border-subtle bg-bg-deep/60" style={{ height: 12 }} aria-hidden="true">
          <DataTicker data={TICKER_MESSAGES} speed={60} className="pointer-events-none flex h-full items-center" />
        </div>
      )}
    </div>
  );
}

const TICKER_MESSAGES = [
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
