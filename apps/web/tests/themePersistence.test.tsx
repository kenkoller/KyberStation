// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useThemeApplier } from '@/hooks/useThemeApplier';
import { useUIStore } from '@/stores/uiStore';

describe('theme persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    useUIStore.setState({ canvasTheme: 'deep-space' });
  });
  afterEach(() => localStorage.clear());

  it('restores the theme chosen on an earlier visit', () => {
    const { unmount } = renderHook(() => useThemeApplier());
    act(() => useUIStore.getState().setCanvasTheme('tatooine'));
    unmount();

    useUIStore.setState({ canvasTheme: 'deep-space' });
    renderHook(() => useThemeApplier());
    expect(useUIStore.getState().canvasTheme).toBe('tatooine');
  });

  it('ignores an unknown saved theme', () => {
    localStorage.setItem('kyberstation-theme', 'not-a-theme');
    renderHook(() => useThemeApplier());
    expect(useUIStore.getState().canvasTheme).toBe('deep-space');
  });

  it('colors the page without framing it', () => {
    renderHook(() => useThemeApplier());
    act(() => useUIStore.getState().setCanvasTheme('tatooine'));
    expect(document.documentElement.style.getPropertyValue('--accent')).not.toBe('');
    // These classes draw a border, which also made every page scroll by 2 px.
    expect(document.documentElement.className).not.toMatch(/material-|corner-|border-/);
  });
});
