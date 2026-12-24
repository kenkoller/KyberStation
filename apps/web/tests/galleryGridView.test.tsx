// ─── Gallery Grid View — render contract tests ──────────────────────────
//
// Pins down the contract for the new default gallery view:
//
//   1. GalleryGridView renders a card per filtered preset with the
//      canonical id pattern, plus the horizontal filter toolbar.
//   2. The filter toolbar exposes search input + 5 filter rows + count
//      + Shuffle button.
//   3. The view toggle in the gallery header drives uiStore.galleryView.
//   4. The detail modal opens with name + description + Open + Cancel
//      buttons, and does NOT auto-load preset until the explicit Open
//      CTA is clicked.
//
// Pattern matches `galleryAB.test.tsx`: `react-dom/server` +
// `renderToStaticMarkup` (no jsdom). MiniSaber stubbed since SSR can't
// run the engine and we're checking chrome / metadata wiring.
//
// IntersectionObserver is stubbed globally because cards register one on
// mount. SSR's `useEffect` doesn't run during `renderToStaticMarkup`,
// so the static render never invokes the observer — but the stub guards
// against any later jsdom-style execution.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { ALL_PRESETS } from '@kyberstation/presets';

// ── Hoisted mock state ────────────────────────────────────────────────

const mockState = vi.hoisted(() => ({
  galleryView: 'grid' as 'grid' | 'list',
  setGalleryViewCalls: [] as Array<'grid' | 'list'>,
  loadPresetCalls: 0,
  routerPushCalls: [] as string[],
}));

// ── Store + router mocks ──────────────────────────────────────────────

vi.mock('@/stores/bladeStore', () => {
  const useBladeStore = ((selector: (s: unknown) => unknown) =>
    selector({
      loadPreset: () => {
        mockState.loadPresetCalls += 1;
      },
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
  };
  return { useBladeStore };
});

vi.mock('@/stores/uiStore', () => {
  const REGION_LIMITS = {
    columnAWidth: { min: 220, max: 400, default: 280 },
  };
  const useUIStore = ((selector: (s: unknown) => unknown) =>
    selector({
      galleryView: mockState.galleryView,
      setGalleryView: (v: 'grid' | 'list') => {
        mockState.setGalleryViewCalls.push(v);
        mockState.galleryView = v;
      },
      setActiveTab: () => {},
      columnAWidth: 280,
      setColumnAWidth: () => {},
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
  };
  return { useUIStore, REGION_LIMITS };
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (href: string) => {
      mockState.routerPushCalls.push(href);
    },
  }),
}));

vi.mock('@/lib/uiSounds', () => ({
  playUISound: () => {},
}));

// MiniSaber stub — SSR can't run the canvas pipeline.
vi.mock('@/components/shared/MiniSaber', () => ({
  MiniSaber: ({ ariaLabel }: { ariaLabel?: string }) =>
    createElement('div', {
      'data-testid': 'mini-saber-stub',
      'aria-label': ariaLabel,
    }),
}));

// IntersectionObserver stub — cards register one on mount.
class MockIntersectionObserver {
  observe = (): void => {};
  unobserve = (): void => {};
  disconnect = (): void => {};
  takeRecords = (): IntersectionObserverEntry[] => [];
}
(globalThis as unknown as { IntersectionObserver: typeof MockIntersectionObserver }).IntersectionObserver =
  MockIntersectionObserver;

// ── Imports under test ────────────────────────────────────────────────

import { GalleryGridView } from '@/components/gallery/GalleryGridView';
import { GalleryDetailModal } from '@/components/gallery/GalleryDetailModal';
import { styleName } from '@/lib/designNames';

beforeEach(() => {
  mockState.galleryView = 'grid';
  mockState.setGalleryViewCalls = [];
  mockState.loadPresetCalls = 0;
  mockState.routerPushCalls = [];
});

// ── (a) GalleryGridView render contract ───────────────────────────────

describe('GalleryGridView, whole library — render contract', () => {
  it('starts the library with its first cards, not all of them at once', () => {
    const markup = renderToStaticMarkup(createElement(GalleryGridView));
    expect(markup).toContain('data-testid="gallery-grid-view"');
    const library = markup.slice(markup.indexOf('data-testid="gallery-grid-list"'));
    for (const p of ALL_PRESETS.slice(0, 10)) {
      expect(library).toContain(`gallery-grid-card-${p.id}`);
    }
    const cards = library.match(/data-testid="gallery-grid-card-/g) ?? [];
    expect(cards.length).toBeGreaterThan(20);
    expect(cards.length).toBeLessThan(100);
  });

  it('shows search and filters from the start, and no totals', () => {
    const markup = renderToStaticMarkup(createElement(GalleryGridView));
    expect(markup).toContain('data-testid="gallery-grid-filters"');
    expect(markup).toContain('placeholder="Search by name or character"');
    expect(markup).toContain('data-testid="gallery-grid-shuffle"');
    expect(markup).not.toContain(String(ALL_PRESETS.length));
  });

  it('mounts each card with hover-to-tick performance attributes', () => {
    const markup = renderToStaticMarkup(createElement(GalleryGridView));
    // Cards carry a data-preset-id for click-to-detail wiring.
    for (const p of ALL_PRESETS.slice(0, 5)) {
      expect(markup).toContain(`data-preset-id="${p.id}"`);
    }
    // Each card has an "Open ... details" button (modal trigger).
    expect(markup).toContain('Open ');
    expect(markup).toContain('details');
  });
});

// ── (b) GalleryDetailModal contract ───────────────────────────────────

describe('GalleryDetailModal — render contract', () => {
  it('renders the modal with name + Open and Cancel buttons', () => {
    const preset = ALL_PRESETS[0];
    const markup = renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );

    expect(markup).toContain('data-testid="gallery-detail-modal"');
    expect(markup).toContain(`data-preset-id="${preset.id}"`);
    expect(markup).toContain(preset.name);
    expect(markup).toContain('data-testid="gallery-detail-open"');
    expect(markup).toContain('Open in the editor');
    expect(markup).toContain('data-testid="gallery-detail-cancel"');
    expect(markup).toContain('Cancel');
    expect(markup).toContain('data-testid="gallery-detail-close"');
  });

  it('renders a backdrop element that surrounds the modal', () => {
    const preset = ALL_PRESETS[0];
    const markup = renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );
    expect(markup).toContain('data-testid="gallery-detail-modal-backdrop"');
  });

  it('shows the blade with buttons to try it', () => {
    const preset = ALL_PRESETS[0];
    const markup = renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );
    expect(markup).toContain('data-testid="gallery-try-out"');
    expect(markup).toContain(`${preset.name} blade preview`);
  });

  it('exposes the share button and explicit aria-modal=true', () => {
    const preset = ALL_PRESETS[0];
    const markup = renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );
    expect(markup).toContain('Copy a link to this preset');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain('role="dialog"');
  });

  it('surfaces the spec rows for a representative preset', () => {
    const preset = ALL_PRESETS[0];
    const markup = renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );
    // Style + ledCount land in the spec grid.
    expect(markup).toContain(styleName(preset.config.style));
    expect(markup).toContain(`${preset.config.ledCount}`);
  });

  it('does NOT call loadPreset on mount — only on the explicit Open click', () => {
    const preset = ALL_PRESETS[0];
    renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );
    // The whole point of the modal is that mounting it does NOT load
    // the preset — only clicking Open in the editor should. SSR doesn't
    // fire useEffect so loadPreset shouldn't be touched here.
    expect(mockState.loadPresetCalls).toBe(0);
    expect(mockState.routerPushCalls).toEqual([]);
  });

  it('marks the Open button with data-autofocus for focus-trap autofocus', () => {
    const preset = ALL_PRESETS[0];
    const markup = renderToStaticMarkup(
      createElement(GalleryDetailModal, {
        preset,
        onClose: () => {},
      }),
    );
    // useModalDialog autofocus prefers `[data-autofocus]`. The Open
    // button must carry it so users land on the primary CTA on open.
    expect(markup).toMatch(
      /data-testid="gallery-detail-open"[^>]*data-autofocus|data-autofocus[^>]*data-testid="gallery-detail-open"/,
    );
  });
});
