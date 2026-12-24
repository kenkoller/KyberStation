'use client';
import { useEffect } from 'react';
import { EFFECT_SHORTCUTS_BY_CODE } from '@/lib/keyboardShortcuts';
import { toggleOrTriggerEffect } from '@/lib/effectToggle';
import { isOnRoute, withBasePath } from '@/lib/basePath';
import { isSpaceActivatedTarget, isTypingTarget } from '@/lib/keyboardTargets';
import { useUIStore, type SectionId } from '@/stores/uiStore';
import { TIME_SCALE_PRESETS } from '@/components/editor/TimeScaleControl';

/**
 * `⌘1` … `⌘4` / `Ctrl+1` … `Ctrl+4` — left-rail overhaul (v0.14.0 PR 4)
 * digit nav. ⌘1 still route-pushes to `/gallery`. ⌘2–⌘4 now flip
 * `activeSection` via the sidebar nav store (matches the ⌘K palette
 * NAVIGATE commands in WorkbenchLayout). ⌘5 is reserved for OV8's
 * STATE-mode takeover toggle — unchanged.
 */
const SECTION_BY_DIGIT: Record<string, SectionId | 'gallery'> = {
  '1': 'gallery',
  '2': 'blade-style',
  '3': 'audio',
  '4': 'output',
};

export interface KeyboardShortcutHandlers {
  toggle: () => void;
  triggerEffect: (type: string) => void;
  releaseEffect?: (type: string) => void;
  /**
   * Optional — fired when the user presses `?` (Shift+/) or `F1`. Used by
   * the editor shell to open the keyboard-shortcut help overlay. When
   * omitted, both keys are left untouched so the browser / other
   * listeners can react normally.
   */
  openHelp?: () => void;
  /**
   * Optional — ref to the BladeEngine for time-scale keyboard shortcuts
   * `[` (slower) and `]` (faster). When provided, those keys cycle
   * through TIME_SCALE_PRESETS. When omitted, the keys are ignored.
   */
  engineRef?: React.MutableRefObject<{ timeScale: number } | null>;
  /** Client-side navigation (`router.push`). Without it, ⌘1–⌘4 load the page anew. */
  navigate?: (route: string) => void;
  /** `false` leaves ⌘1–⌘5 to the browser, for screens without those sections. */
  sectionKeys?: boolean;
}

/** Go to an app route. The router keeps the unsaved design; a page load drops it. */
function goToRoute(route: string, navigate?: (route: string) => void): void {
  if (isOnRoute(route)) return;
  if (navigate) navigate(route);
  else window.location.assign(withBasePath(route));
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers) {
  // Effect toggle + auto-release timer management is centralized in
  // `lib/effectToggle.ts` so keyboard + chip click share one code path
  // (and share the timer registry, so rapid re-triggers from either
  // source don't leave a stale auto-release timer scheduled).

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input / textarea / contenteditable
      if (isTypingTarget(e.target)) return;

      // ── ⌘1–⌘4 / Ctrl+1–Ctrl+4 — 4-link header nav ──
      // Handled BEFORE the effect-shortcut branch's unmodified-key guard
      // so the modifier is consumed here and never reaches the plain-key
      // dispatch below. `⌘K` is owned by `useCommandPalette` separately.
      //
      // 2026-04-22 (post-W7): ⌘1 navigates to the /gallery route rather
      // than flipping an in-editor tab — Gallery is a top-level route
      // now. ⌘2–⌘4 flip `activeTab` as before; if the user is on the
      // /gallery route when they hit one of those, we also push them
      // back to /editor so the tab change is visible.
      //
      // ⌘5 / Ctrl+5 — OV8 STATE-mode takeover toggle. Only meaningful
      // on the Design tab (the states beside the blade are what it drives),
      // so route it through uiStore and let the render path gate the
      // visible effect.
      if (handlers.sectionKeys !== false && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        const target = SECTION_BY_DIGIT[e.key];
        if (target) {
          e.preventDefault();
          if (target === 'gallery') {
            goToRoute('/gallery', handlers.navigate);
            return;
          }
          // ⌘2–⌘4 → flip the sidebar's active section. If the user is
          // on /gallery (or any other route), route them back to /editor
          // so the section change has a visible effect.
          useUIStore.getState().setActiveSection(target);
          goToRoute('/editor', handlers.navigate);
          return;
        }
        if (e.key === '5') {
          e.preventDefault();
          useUIStore.getState().toggleStateGrid();
          return;
        }
      }

      // ── Help overlay (?  or F1) ──
      // `?` is Shift+/. We detect via `e.key === '?'` rather than `code`
      // because the physical key varies across keyboard layouts (US vs
      // non-US). F1 has a stable code on every layout.
      if (handlers.openHelp && (e.key === '?' || e.key === 'F1')) {
        e.preventDefault();
        handlers.openHelp();
        return;
      }

      // ── [ / ] — time-scale cycling ──
      // `[` cycles slower: 2 → 1 → 0.5 → 0.25 (descending through presets)
      // `]` cycles faster: 0.25 → 0.5 → 1 → 2 (ascending through presets)
      if (handlers.engineRef && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
        // Ignore modified keystrokes so Cmd+[ (back nav) etc. still work.
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const eng = handlers.engineRef.current;
        if (!eng) return;
        e.preventDefault();
        const current = eng.timeScale;
        const presets = TIME_SCALE_PRESETS; // [0.25, 0.5, 1, 2]
        // Find nearest preset index
        let idx = presets.findIndex((p) => Math.abs(p - current) < 0.01);
        if (idx < 0) idx = presets.indexOf(1); // fallback to 1x
        if (e.code === 'BracketRight') {
          // Faster: move toward higher values
          idx = Math.min(presets.length - 1, idx + 1);
        } else {
          // Slower: move toward lower values
          idx = Math.max(0, idx - 1);
        }
        eng.timeScale = presets[idx];
        return;
      }

      // ── Space: ignite / retract ──
      // A focused button or link keeps Space, or it can't be used by keyboard.
      if (e.code === 'Space') {
        if (isSpaceActivatedTarget(e.target)) return;
        e.preventDefault();
        handlers.toggle();
        return;
      }

      // ── Effect triggers ──
      const shortcut = EFFECT_SHORTCUTS_BY_CODE.get(e.code);
      if (!shortcut) return;

      // Ignore modified keystrokes so Cmd+R (reload) etc. still work.
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      toggleOrTriggerEffect(shortcut.effect, {
        triggerEffect: handlers.triggerEffect,
        releaseEffect: handlers.releaseEffect ?? (() => {}),
      });
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handlers]);
}
