// @vitest-environment jsdom
//
// ─── Room for the page in Advanced ───
//
// The blade is a slim band until someone makes it bigger, and the LEDs and
// graphs are only there when asked for. What is added gets room of its own, so
// the blade keeps its size.

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useBreakpoint', () => ({ useBreakpoint: () => ({ isMobile: false, isTablet: false }) }));
vi.mock('@/lib/fontDB', async (original) => ({
  ...(await original<object>()),
  getAllUserPresets: async () => [],
  getLastUsedFontName: async () => null,
  loadLibraryFonts: async () => [],
  loadLibraryHandle: async () => null,
}));

import { WorkbenchLayout } from '@/components/layout/WorkbenchLayout';
import { useSaberPageStore } from '@/stores/saberPageStore';
import { REGION_LIMITS, TALL_BLADE, useUIStore } from '@/stores/uiStore';

const none = () => {};
const start = useUIStore.getState();
const SLIM = REGION_LIMITS.section2Height.default;
const saved = () => JSON.parse(localStorage.getItem('kyberstation-ui-layout') ?? '{}');
const blade = () => screen.getByRole('region', { name: 'Your blade' });
const height = () => Number(/min\((\d+)px/.exec(blade().getAttribute('style')!)?.[1]);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  Element.prototype.scrollIntoView = none;
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false, media, addEventListener: none, removeEventListener: none, addListener: none, removeListener: none,
  }));
});
beforeEach(async () => {
  localStorage.clear();
  useUIStore.setState(start, true);
  render(<WorkbenchLayout />);
  // The engine is there one picture later.
  await screen.findByRole('toolbar', { name: 'Blade actions and effects' });
});
afterEach(cleanup);

describe('the blade in Advanced', () => {
  it('starts as a slim band without the LEDs and graphs', () => {
    expect(height()).toBe(SLIM);
    expect(screen.queryByText('LEDs')).toBeNull();
    expect(screen.queryByRole('region', { name: 'State and analysis' })).toBeNull();
  });

  it('grows with one press, and remembers how big it was', () => {
    press('Bigger blade');
    expect(height()).toBe(TALL_BLADE);
    act(() => useUIStore.getState().setSection2Height(500));
    press('Smaller blade');
    expect(height()).toBe(SLIM);
    press('Bigger blade');
    expect(height()).toBe(500);
    expect(saved()).toMatchObject({ section2Height: 500 });
  });

  it('gives the LEDs and graphs room of their own, and keeps them for the next visit', () => {
    press('View');
    fireEvent.click(screen.getByRole('checkbox', { name: 'LEDs, one by one' }));
    expect(height()).toBe(SLIM + REGION_LIMITS.pixelStripHeight.default);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Graphs and states, beside the blade' }));
    expect(height()).toBe(TALL_BLADE + REGION_LIMITS.pixelStripHeight.default);
    expect(screen.getByRole('region', { name: 'State and analysis' })).toBeTruthy();
    // It is tall already, so there is nothing to make bigger.
    expect(screen.queryByRole('button', { name: 'Bigger blade' })).toBeNull();
    expect(saved()).toMatchObject({ showPixelPanel: true, showGraphs: true });
  });

  it('leaves only the buttons when the blade is hidden', () => {
    act(() => useUIStore.getState().toggleBladePanel());
    expect(height()).toBeLessThan(40);
    expect(screen.getByRole('button', { name: 'Turn on' })).toBeTruthy();
  });
});

describe('the row below the blade', () => {
  it('names the page once, beside what the blade is made of', () => {
    act(() => useUIStore.getState().setActiveSection('phases'));
    const title = screen.getByRole('heading', { level: 2, name: 'Phases' });
    expect(screen.getAllByRole('heading', { level: 2 })).toEqual([title]);
    const row = title.closest('header')!;
    expect(within(row).getByRole('link', { name: /^Guide/ })).toBeTruthy();
    expect(row.textContent).toContain('New, little tested');
    expect(within(row.parentElement!).getByRole('toolbar', { name: 'This blade' })).toBeTruthy();
  });

  it('has one button to the saber, at the top', () => {
    useSaberPageStore.setState({ part: 'cost' });
    const buttons = screen.getAllByRole('button', { name: 'Put it on my saber' });
    // The other one is the page in the menu.
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons.find((b) => !b.closest('nav, aside'))!);
    expect(useUIStore.getState().activeSection).toBe('output');
    expect(useSaberPageStore.getState().part).toBe('start');
  });
});
