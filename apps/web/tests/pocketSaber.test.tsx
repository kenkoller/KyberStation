// @vitest-environment jsdom
// The page /m: one blade at a time, for a phone and for a computer.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CURATED_BLADES } from '@/app/m/blades';
import { PocketSaber } from '@/app/m/PocketSaber';
import { useBladeStore } from '@/stores/bladeStore';

const nav = vi.hoisted(() => ({ preset: null as string | null, replace: vi.fn() }));
vi.mock('next/navigation', () => {
  const router = { replace: nav.replace, push: vi.fn() };
  return { useRouter: () => router, usePathname: () => '/m', useSearchParams: () => ({ get: () => nav.preset }) };
});
vi.mock('@/components/editor/BladeCanvas', () => ({ BladeCanvas: () => null }));

const shown = () => screen.getByRole('heading', { level: 1 }).textContent;
const names = CURATED_BLADES.map((b) => b.name);

beforeEach(() => {
  nav.preset = null;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

describe('the blades on /m', () => {
  it('are sabers people know with six of our own among them, never two in a row', () => {
    const own = CURATED_BLADES.map((b) => /^(coded|original)-/.test(b.id));
    expect(own.filter(Boolean)).toHaveLength(6);
    expect(own.some((is, i) => is && own[i + 1])).toBe(false);
    expect(new Set(CURATED_BLADES.map((b) => b.id)).size).toBe(CURATED_BLADES.length);
  });

  it('come one after another, with buttons, arrow keys and a swipe, and go round', () => {
    render(<PocketSaber blades={CURATED_BLADES} />);
    expect(shown()).toBe(names[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Next blade' }));
    expect(shown()).toBe(names[1]);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(shown()).toBe(names[2]);
    fireEvent.touchStart(screen.getByRole('main'), { touches: [{ clientX: 300 }] });
    fireEvent.touchEnd(screen.getByRole('main'), { changedTouches: [{ clientX: 100 }] });
    expect(shown()).toBe(names[3]);
    expect(nav.replace).toHaveBeenLastCalledWith(`/m?preset=${CURATED_BLADES[3]!.id}`, { scroll: false });
    for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(shown()).toBe(names.at(-1));
  });

  it('open at the one the address names', () => {
    nav.preset = 'original-mended';
    render(<PocketSaber blades={CURATED_BLADES} />);
    expect(shown()).toBe('Mended');
    expect(screen.getByRole('link', { name: 'Open in the editor' }).getAttribute('href')).toBe('/editor?preset=original-mended');
  });

  it('turn off and on, and every new one comes lit', () => {
    render(<PocketSaber blades={CURATED_BLADES} />);
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(useBladeStore.getState().isOn).toBe(false);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(useBladeStore.getState().isOn).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next blade' }));
    expect(screen.getByRole('button', { name: 'Turn off' })).toBeTruthy();
  });

  it('leave the design in the editor as it was', () => {
    const mine = { ...useBladeStore.getState().config, name: 'Mine' };
    act(() => useBladeStore.setState({ config: mine }));
    const { unmount } = render(<PocketSaber blades={CURATED_BLADES} />);
    expect(useBladeStore.getState().config.name).not.toBe('Mine');
    unmount();
    expect(useBladeStore.getState().config).toBe(mine);
  });
});
