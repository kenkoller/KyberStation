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
import { SourceBadge } from '@/components/gallery/SourceBadge';
import { GALLERY_SHELVES } from '@/lib/galleryShelves';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { FAVORITES_KEY, useFavoritesStore } from '@/stores/favoritesStore';
import { useOpenPresetStore } from '@/stores/openPresetStore';
import { useUserPresetStore } from '@/stores/userPresetStore';

/** Everything is on screen. */
class SeesAll {
  constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() {
    this.tell([{ isIntersecting: true }]);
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
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', SeesAll);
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

  it('open first, with a way to the whole library and back', () => {
    render(<GalleryGridView />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'My blades',
      'Interactive',
      'One idea each',
      'Favorites from the films',
      'Unusual',
      'New',
    ]);
    fireEvent.click(screen.getByTestId('gallery-see-all'));
    expect(screen.getByTestId('gallery-grid-list').children).toHaveLength(ALL_PRESETS.length);
    fireEvent.click(button('Back to shelves'));
    expect(screen.getByTestId('gallery-shelves')).toBeTruthy();
  }, 30_000);

  it('give way to results when someone searches', () => {
    render(<GalleryGridView />);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'hourglass' } });
    expect(screen.getByTestId('gallery-grid-card-interactive-hourglass')).toBeTruthy();
    expect(screen.getByRole('searchbox')).toBe(search);
  });

  it('move one card at a time, and none with reduced motion', () => {
    render(<GalleryGridView />);
    const [first, second] = shelf('Interactive').getAllByRole('listitem');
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
    expect(shelf('Interactive').getAllByText('Needs firmware')).toHaveLength(8);
    expect(shelf('Favorites from the films').getAllByText('SD card').length).toBeGreaterThan(5);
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
    fireEvent.click(shelf('Unusual').getByRole('button', { name: 'Favorite Nyan Saber' }));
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

describe('filters', () => {
  it('use full words', () => {
    render(<GalleryGridView startWithAll />);
    const era = within(screen.getByRole('group', { name: 'Era' }));
    expect(era.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All', 'Prequels', 'Original trilogy', 'Sequels', 'Animated', 'Expanded universe',
    ]);
  }, 30_000);

  it('sit behind one button on a phone', () => {
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    render(<GalleryGridView />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'vader' } });
    expect(screen.queryByTestId('gallery-grid-filters')).toBeNull();
    fireEvent.click(button('Filters'));
    fireEvent.click(button('Original trilogy'));
    expect(button('Filters (1)').getAttribute('aria-expanded')).toBe('true');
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
