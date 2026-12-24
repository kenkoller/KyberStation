// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { sharpness, useAccessibilityStore } from '@/stores/accessibilityStore';

const set = (graphicsQuality: 'high' | 'medium' | 'low') => useAccessibilityStore.setState({ graphicsQuality });

describe('the graphics setting', () => {
  let frames: FrameRequestCallback[] = [];
  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
    vi.stubGlobal('devicePixelRatio', 2);
    useAccessibilityStore.setState({ reducedMotion: false });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    set('high');
  });

  /** Pictures drawn in a second on a screen that shows 60, give or take half a millisecond. */
  function drawnInASecond(): number {
    let drawn = 0;
    const { unmount } = renderHook(() => useAnimationFrame(() => { drawn += 1; }));
    act(() => {
      for (let i = 1; i <= 60; i++) {
        const now = frames;
        frames = [];
        now.forEach((f) => f(1000 + (i * 1000) / 60 + (i % 2 ? 0.5 : -0.5)));
      }
    });
    unmount();
    return drawn;
  }

  it('draws fewer pictures a second the lower it is', () => {
    const drawn = (['high', 'medium', 'low'] as const).map((q) => { set(q); return drawnInASecond(); });
    expect(drawn[0]).toBeGreaterThan(57);
    expect(drawn[1]).toBeGreaterThan(27);
    expect(drawn[1]).toBeLessThan(32);
    expect(drawn[2]).toBeGreaterThan(17);
    expect(drawn[2]).toBeLessThan(22);
  });

  it('draws fewer dots the lower it is, but never more than the screen has', () => {
    const dots = () => (['high', 'medium', 'low'] as const).map((q) => { set(q); return sharpness(); });
    expect(dots()).toEqual([2, 1.5, 1]);
    vi.stubGlobal('devicePixelRatio', 1);
    expect(dots()).toEqual([1, 1, 1]);
  });
});
