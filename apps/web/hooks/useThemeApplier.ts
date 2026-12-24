'use client';
import { useEffect } from 'react';
import { getThemeById } from '@/lib/canvasThemes';
import { getThemeExtended } from '@/lib/themeDefinitions';
import { readableOn } from '@/lib/readableOn';
import { useUIStore } from '@/stores/uiStore';

const THEME_STORAGE_KEY = 'kyberstation-theme';

/**
 * Applies the selected canvas theme to the entire UI by:
 *
 * 1. Setting CSS custom properties on <html> for all palette colors.
 *    Tailwind's color config references these via `rgb(var(--xxx) / alpha)`.
 *
 * 2. Setting --ambient-intensity so all ambient decoration CSS animations
 *    scale their opacity to match the theme's energy level.
 *
 * The .material-*, .corner-* and .border-* classes are for panels. Never put
 * them on <html>: they draw a border around the page and make it scroll.
 *
 * Called once from AppShell alongside useAccessibilityApplier().
 */
export function useThemeApplier() {
  const canvasTheme = useUIStore((s) => s.canvasTheme);

  // Remember the chosen theme across visits. Restored after mount so the
  // static-export HTML and the first client render still match.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && getThemeById(saved).id === saved) {
        useUIStore.getState().setCanvasTheme(saved);
      }
    } catch {
      // Storage blocked: the default theme still works.
    }
    return useUIStore.subscribe((state, prev) => {
      if (state.canvasTheme === prev.canvasTheme) return;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, state.canvasTheme);
      } catch {
        // Same as above.
      }
    });
  }, []);

  useEffect(() => {
    const theme = getThemeById(canvasTheme);
    const { ui } = theme;
    const html = document.documentElement;
    const s = html.style;

    // Channel-format colors (space-separated RGB, e.g. '74 158 255')
    // Tailwind uses these as: rgb(var(--accent) / <alpha-value>)
    s.setProperty('--bg-deep', ui.bgDeep);
    s.setProperty('--bg-primary', ui.bgPrimary);
    s.setProperty('--bg-secondary', ui.bgSecondary);
    s.setProperty('--bg-surface', ui.bgSurface);
    s.setProperty('--bg-card', ui.bgCard);
    s.setProperty('--accent', ui.accent);
    s.setProperty('--accent-warm', ui.accentWarm);
    s.setProperty('--text-primary', ui.textPrimary);
    s.setProperty('--text-secondary', readableOn(ui.bgCard, ui.textSecondary, 7));
    s.setProperty('--text-muted', readableOn(ui.bgCard, ui.textMuted, 5));

    // Full-value colors (rgba with baked-in alpha, used as-is)
    s.setProperty('--accent-dim', ui.accentDim);
    s.setProperty('--accent-border', ui.accentBorder);
    s.setProperty('--border-subtle', ui.borderSubtle);
    s.setProperty('--border-light', ui.borderLight);

    // Crystal glow (full hex for Canvas2D / radial-gradient usage)
    s.setProperty('--crystal-color', ui.crystalColor);

    // Ambient intensity — drives opacity on all ambient decoration animations
    s.setProperty('--ambient-intensity', String(getThemeExtended(canvasTheme).ambientIntensity));
  }, [canvasTheme]);
}
