// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ALL_PRESETS } from '@kyberstation/presets';
import type { BladeConfig } from '@kyberstation/engine';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/components/shared/MiniSaber', () => ({
  MiniSaber: ({ config, animated }: { config: BladeConfig; animated: boolean }) => (
    <i data-testid="blade" data-name={config.name} data-moving={String(animated)} />
  ),
}));

import { BladeFit, FitForMySaber } from '@/components/gallery/BladeFit';
import { GalleryGridView } from '@/components/gallery/GalleryGridView';
import { DEFAULT_FILTERS, filterPresets, MAIN_FILTERS, MORE_FILTERS } from '@/components/gallery/galleryAB.types';
import { SourceBadge } from '@/components/gallery/SourceBadge';
import { GALLERY_SHELVES } from '@/lib/galleryShelves';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { FAVORITES_KEY, useFavoritesStore } from '@/stores/favoritesStore';
import { useOpenPresetStore } from '@/stores/openPresetStore';
import { useBuilderStore } from '@/stores/builderStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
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
const chips = () => within(screen.getByTestId('gallery-filters'));
const phoneFilters = () => within(screen.getByTestId('gallery-filters-phone'));
const openMore = () => fireEvent.click(chips().getByRole('button', { name: /^More filters/ }));
const more = () => within(screen.getByRole('group', { name: 'More filters' }));
const goTo = (hash: string) => act(() => {
  window.location.hash = hash;
  window.dispatchEvent(new Event('hashchange'));
});

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', Sees);
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => run());
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
  localStorage.clear();
  push.mockClear();
  window.history.replaceState(null, '', '/gallery');
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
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
      'Featured',
      'Surprise Me',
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
    fireEvent.click(button('Clear search'));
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

  it('start with our own designs, and lead to all of them', () => {
    render(<GalleryGridView />);
    for (const { ids } of GALLERY_SHELVES.slice(0, 2)) {
      for (const id of ids) expect(ALL_PRESETS.find((p) => p.id === id)?.continuity, id).toBe('creative');
    }
    fireEvent.click(button('Show all our own designs'));
    expect(count()).toBe(`${filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, continuity: 'creative' }).length} blades`);
    expect(chips().getByRole('button', { name: 'More filters (1)' })).toBeTruthy();
  });
});

describe('a note about the saber', () => {
  const inGallery = () => render(<FitForMySaber><GalleryGridView /></FitForMySaber>);
  const haveSaber = (hardwareProfileId?: string, boardType?: string) => {
    const { createProfile, switchProfile, updateProfile } = useSaberProfileStore.getState();
    const { id } = createProfile('Saber', '', boardType ?? 'Proffie V3');
    switchProfile(id);
    updateProfile(id, { hardwareProfileId });
  };
  const opened = (id: string) => {
    cleanup();
    render(<BladeFit config={ALL_PRESETS.find((p) => p.id === id)!.config as BladeConfig} />);
    return document.body.textContent;
  };
  beforeEach(() => useBuilderStore.setState({ boards: [] }));

  it('is not there without a saved saber; the opened blade says what it needs', () => {
    inGallery();
    expect(screen.queryAllByTestId('fit-note')).toEqual([]);
    expect(screen.queryByTestId('saber-trouble')).toBeNull();
    expect(opened('interactive-duality')).toMatch(/needs new software/);
    expect(opened('ot-vader')).toBe('');
  });

  it('is on the blades an SD card can’t carry, and on no others', () => {
    haveSaber('89sabers-v3.9-bt');
    inGallery();
    expect(featured('Interactive').getAllByText('Your saber needs new software for this one.')).toHaveLength(8);
    expect(featured('Favorites from the films').queryAllByTestId('fit-note')).toEqual([]);
    expect(opened('interactive-duality')).toMatch(/From the SD card your saber can’t do/);
  });

  it('goes away when the app makes the software', () => {
    useBuilderStore.setState({ boards: ['V3'] });
    haveSaber('89sabers-v3.9-bt');
    inGallery();
    expect(screen.queryAllByTestId('fit-note')).toEqual([]);
  });

  it('names what a Xenopixel does instead', () => {
    haveSaber(undefined, 'Xenopixel V3');
    inGallery();
    expect(featured('Interactive').getAllByText('Your Xenopixel shows it as a steady blade.').length).toBeGreaterThan(3);
    expect(library().length).toBeGreaterThan(20);
  });

  it('is said once when it is about the board, not on every card', () => {
    haveSaber(undefined, 'CFX');
    inGallery();
    expect(screen.getByTestId('saber-trouble').textContent).toMatch(/can’t make files/);
    expect(screen.queryAllByTestId('fit-note')).toEqual([]);
  });
});

describe('My blades', () => {
  it('is hidden while there are none', () => {
    render(<GalleryGridView />);
    expect(screen.queryByRole('heading', { name: 'My blades' })).toBeNull();
  });

  it('says so when the menu leads there, also from the page itself', () => {
    render(<GalleryGridView />);
    fireEvent.click(chips().getByRole('button', { name: 'Green' }));
    goTo('my-blades');
    const own = document.getElementById('my-blades')!;
    expect(within(own).getByText(/Nothing here yet/)).toBeTruthy();
    expect(within(own).getByRole('link', { name: 'Design a blade' }).getAttribute('href')).toBe('/editor');
    expect(within(own).getByRole('button', { name: 'Import' })).toBeTruthy();

    // Looking at other blades takes it off the address, so the menu's link works again.
    fireEvent.click(chips().getByRole('button', { name: 'Green' }));
    expect(window.location.hash).toBe('');
    fireEvent.click(button('Clear filters'));
    expect(document.getElementById('my-blades')).toBeNull();
  });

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
    expect(screen.queryByRole('heading', { name: 'My blades' })).toBeNull();
  });

  it('survives a damaged or outdated favorites list', () => {
    localStorage.setItem(FAVORITES_KEY, '["gone-from-library", 4]');
    render(<GalleryGridView />);
    expect(screen.queryByRole('heading', { name: 'My blades' })).toBeNull();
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
  it('show color, side and kind from the start, and the rest on request', () => {
    render(<GalleryGridView />);
    expect(chips().getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual(['Color', 'Side', 'Kind']);
    expect(screen.queryByRole('group', { name: 'Era' })).toBeNull();
    openMore();
    expect(within(more().getByRole('group', { name: 'Era' })).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Prequels', 'Original trilogy', 'Sequels', 'Animated series', 'Expanded universe',
    ]);
    expect(more().getByRole('group', { name: 'Source' })).toBeTruthy();
    expect(more().getByRole('checkbox', { name: 'Star Wars only' })).toBeTruthy();
  });

  it('never use one word for two things', () => {
    const words = [...MAIN_FILTERS, ...MORE_FILTERS].flatMap((f) => [f.label, ...f.options.filter((o) => o.id !== 'all').map((o) => o.label)]);
    // "Other" is a side only, and belongs to its group.
    expect(words.filter((w, i) => words.indexOf(w) !== i)).toEqual([]);
  });

  it('each find the blades they are for, with one way back', () => {
    render(<GalleryGridView />);
    openMore();
    for (const { key, label, options } of [...MAIN_FILTERS, ...MORE_FILTERS]) {
      const group = within(screen.getByRole('group', { name: label }));
      for (const { id, label: name } of options) {
        if (id === 'all') continue;
        expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
        fireEvent.click(group.getByRole('button', { name }));
        const matches = filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, [key]: id });
        expect(matches.length, name).toBeGreaterThan(0);
        expect(count(), name).toBe(`${matches.length} ${matches.length === 1 ? 'blade' : 'blades'}`);
        // Once with the button for all of them, once by pressing the filter again.
        fireEvent.click(id === options[1].id ? button('Clear filters') : group.getByRole('button', { name }));
        expect(count()).toBe('');
      }
    }
    fireEvent.click(more().getByRole('checkbox', { name: 'Star Wars only' }));
    expect(count()).toBe(`${filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, starWarsOnly: true }).length} blades`);
    expect(chips().getByRole('button', { name: 'More filters (1)' }).getAttribute('aria-expanded')).toBe('true');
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
    openMore();
    fireEvent.change(more().getByRole('combobox', { name: 'Era' }), { target: { value: 'original-trilogy' } });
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
