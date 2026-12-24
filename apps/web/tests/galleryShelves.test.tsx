// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ALL_PRESETS } from '@kyberstation/presets';
import type { BladeConfig } from '@kyberstation/engine';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/uiSounds', () => ({ playUISound: () => {} }));
vi.mock('@/components/shared/MiniSaber', () => ({
  MiniSaber: ({ config, animated }: { config: BladeConfig; animated: boolean }) => (
    <i data-testid="blade" data-name={config.name} data-moving={String(animated)} />
  ),
}));

import { GalleryGridView } from '@/components/gallery/GalleryGridView';
import { DEFAULT_FILTERS, filterPresets } from '@/components/gallery/galleryAB.types';
import { SourceBadge } from '@/components/gallery/SourceBadge';
import { GALLERY_SHELVES } from '@/lib/galleryShelves';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { FAVORITES_KEY, useFavoritesStore } from '@/stores/favoritesStore';
import { useOpenPresetStore } from '@/stores/openPresetStore';
import { useUserPresetStore } from '@/stores/userPresetStore';

/** Every card is on screen. The end of the list is not, until `reachEnd`. */
let reachEnd = () => {};
class Sees {
  constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
  observe(node: Element) {
    if (node.tagName === 'LI') this.tell([{ isIntersecting: true }]);
    else reachEnd = () => act(() => this.tell([{ isIntersecting: true }]));
  }
  disconnect() {}
}

const saved = {
  id: 'a',
  name: 'My Audit Saber',
  tags: [],
  config: { ...DEFAULT_CONFIG, name: 'My Audit Saber', style: 'fire' },
  createdAt: 1,
  updatedAt: 1,
};
const moving = () => screen.getAllByTestId('blade').filter((b) => b.dataset.moving === 'true').map((b) => b.dataset.name);
const shelf = (name: string) => within(screen.getByRole('region', { name }));
const featured = (title: string) => {
  fireEvent.click(screen.getByRole('button', { name: title }));
  return within(screen.getByRole('list', { name: title }));
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const library = () => screen.getByTestId('gallery-grid-list').children;
const count = () => screen.getByTestId('gallery-grid-count').textContent;
/** Both filter bars are in the page; CSS shows the one that fits. */
const chips = () => within(screen.getByTestId('gallery-grid-filters'));
const phoneFilters = () => within(screen.getByTestId('gallery-grid-filters-phone'));

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', Sees);
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => run());
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
  localStorage.clear();
  push.mockClear();
  useFavoritesStore.setState({ ids: [] });
  useAccessibilityStore.setState({ reducedMotion: false });
  useUserPresetStore.setState({ presets: [], isLoading: false, hydrate: async () => {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the shelves', () => {
  it('name only presets that are in the library', () => {
    for (const s of GALLERY_SHELVES) expect(s.presets.map((p) => p.id), s.title).toEqual([...s.ids]);
  });

  it('come before the library, on the same page', () => {
    render(<GalleryGridView />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'My blades',
      'Featured',
      'The whole library',
    ]);
    expect(library().length).toBeGreaterThan(20);
    expect(screen.queryByRole('button', { name: /See all/ })).toBeNull();
  });

  it('take turns under Featured', () => {
    render(<GalleryGridView />);
    for (const { title, presets } of GALLERY_SHELVES) {
      const cards = featured(title).getAllByRole('listitem').map((li) => li.dataset.presetId);
      expect(cards, title).toEqual(presets.map((p) => p.id));
      expect(button(title).getAttribute('aria-pressed')).toBe('true');
    }
  });

  it('give way to results when someone searches', () => {
    render(<GalleryGridView />);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'hourglass' } });
    expect(screen.getByTestId('gallery-grid-card-interactive-hourglass')).toBeTruthy();
    expect(screen.queryByTestId('gallery-shelves')).toBeNull();
    expect(screen.getByRole('searchbox')).toBe(search);
    fireEvent.click(button('Clear'));
    expect(screen.getByTestId('gallery-shelves')).toBeTruthy();
  });

  it('move one card at a time, and none with reduced motion', () => {
    render(<GalleryGridView />);
    const [first, second] = featured('Interactive').getAllByRole('listitem');
    expect(moving()).toEqual([]);
    fireEvent.mouseEnter(first);
    expect(moving()).toEqual(['Duality']);
    fireEvent.focus(within(second).getByRole('button', { name: 'Open Hourglass details' }));
    expect(moving()).toEqual(['Hourglass']);
    fireEvent.blur(within(second).getByRole('button', { name: 'Open Hourglass details' }));
    expect(moving()).toEqual([]);

    act(() => useAccessibilityStore.setState({ reducedMotion: true }));
    fireEvent.mouseEnter(first);
    expect(moving()).toEqual([]);
  });

  it('say how each blade reaches a saber', () => {
    render(<GalleryGridView />);
    expect(featured('Interactive').getAllByText('Needs firmware')).toHaveLength(8);
    expect(featured('Favorites from the films').getAllByText('SD card').length).toBeGreaterThan(5);
  });
});

describe('My blades', () => {
  it('opens a saved blade in the editor and remembers which one it was', () => {
    useUserPresetStore.setState({ presets: [saved] });
    render(<GalleryGridView />);
    fireEvent.click(button('Open My Audit Saber in the editor'));
    expect(useBladeStore.getState().config.style).toBe('fire');
    expect(useOpenPresetStore.getState().id).toBe('a');
    expect(push).toHaveBeenCalledWith('/editor');
  });

  it('keeps favorites, also after a reload', () => {
    const view = render(<GalleryGridView />);
    fireEvent.click(featured('Unusual').getByRole('button', { name: 'Favorite Nyan Saber' }));
    expect(shelf('My blades').getByRole('button', { name: 'Favorite Nyan Saber' }).getAttribute('aria-pressed')).toBe('true');

    view.unmount();
    useFavoritesStore.setState({ ids: [] });
    render(<GalleryGridView />);
    fireEvent.click(shelf('My blades').getByRole('button', { name: 'Favorite Nyan Saber' }));
    expect(shelf('My blades').queryByRole('listitem')).toBeNull();
  });

  it('survives a damaged or outdated favorites list', () => {
    localStorage.setItem(FAVORITES_KEY, '["gone-from-library", 4]');
    render(<GalleryGridView />);
    expect(shelf('My blades').queryByRole('listitem')).toBeNull();
    localStorage.setItem(FAVORITES_KEY, '{oops');
    act(() => useFavoritesStore.getState().load());
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });
});

describe('the library', () => {
  it('grows as people scroll, to the last blade', () => {
    render(<GalleryGridView />);
    const first = library().length;
    expect(first).toBeLessThan(100);
    reachEnd();
    expect(library().length).toBeGreaterThan(first);

    fireEvent.click(chips().getByRole('button', { name: 'Green' }));
    fireEvent.click(button('Show more'));
    expect(library().length).toBeGreaterThan(first);
    for (let i = 0; i < 20 && screen.queryByRole('button', { name: 'Show more' }); i++) reachEnd();
    expect(library()).toHaveLength(filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, colorFamily: 'green' }).length);
  });

  it('starts over with the first matches after a new filter', () => {
    render(<GalleryGridView />);
    const first = library().length;
    reachEnd();
    fireEvent.click(chips().getByRole('button', { name: 'Blue' }));
    expect(library()).toHaveLength(first);
  });
});

describe('filters', () => {
  it('use full words, and are open from the start', () => {
    render(<GalleryGridView />);
    const era = within(chips().getByRole('group', { name: 'Era' }));
    expect(era.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All', 'Prequels', 'Original trilogy', 'Sequels', 'Animated', 'Expanded universe',
    ]);
  });

  it('go straight to the results and say how many there are', () => {
    render(<GalleryGridView />);
    expect(count()).toBe('');
    fireEvent.click(chips().getByRole('button', { name: 'Purple' }));
    const purple = filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, colorFamily: 'purple' });
    expect(screen.queryByTestId('gallery-shelves')).toBeNull();
    expect(count()).toBe(`${purple.length} blades`);
    reachEnd();
    expect([...library()].map((li) => (li as HTMLElement).dataset.presetId)).toEqual(purple.map((p) => p.id));
  });

  it('are menus on a phone, tied to the same filters', () => {
    render(<GalleryGridView />);
    fireEvent.change(phoneFilters().getByRole('combobox', { name: 'Era' }), { target: { value: 'original-trilogy' } });
    fireEvent.change(phoneFilters().getByRole('combobox', { name: 'Side' }), { target: { value: 'sith' } });
    const matches = filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, era: 'original-trilogy', faction: 'sith' });
    expect(count()).toBe(`${matches.length} blades`);
    expect(chips().getByRole('button', { name: 'Sith' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('offer a way back when nothing matches', () => {
    render(<GalleryGridView />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzzz' } });
    fireEvent.click(button('Clear search and filters'));
    expect(library().length).toBeGreaterThan(20);
  });
});

describe('the badge on a design', () => {
  const badge = (preset: (typeof ALL_PRESETS)[number]) => {
    cleanup();
    render(<SourceBadge preset={preset} />);
    return document.body.textContent!.replace(/^\W/, '');
  };

  it('only says "as on screen" when the design is marked so', () => {
    const marked = ALL_PRESETS.filter((p) => p.screenAccurate === true).length;
    expect(ALL_PRESETS.filter((p) => badge(p) === 'As on screen')).toHaveLength(marked);
    expect(marked).toBeGreaterThan(0);
    // Not marked either way, so it claims nothing.
    const unmarked = ALL_PRESETS.find((p) => p.screenAccurate === undefined && (p.continuity ?? 'canon') === 'canon');
    if (unmarked) expect(badge(unmarked)).toBe('');
    expect(badge(ALL_PRESETS.find((p) => p.name === 'Baguette Blade')!)).toBe('Own version');
  });
});
