'use client';

import { useEffect } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

export const WORKING_DESIGN_KEY = 'kyberstation-working-design';
const SAVE_DELAY_MS = 400;

/** The design from the last visit, or null when there is none we can use. */
export function readWorkingDesign(): BladeConfig | null {
  try {
    const raw = localStorage.getItem(WORKING_DESIGN_KEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== 'object' || saved === null) return null;
    const { style, baseColor } = saved as Partial<BladeConfig>;
    if (typeof style !== 'string' || typeof baseColor !== 'object' || baseColor === null) return null;
    return { ...DEFAULT_CONFIG, ...(saved as BladeConfig) };
  } catch {
    return null;
  }
}

function writeWorkingDesign(config: BladeConfig): void {
  try {
    localStorage.setItem(WORKING_DESIGN_KEY, JSON.stringify(config));
  } catch {
    // Storage is full or blocked. Saving a preset reports that; this is a
    // convenience and shouldn't interrupt editing.
  }
}

/**
 * Keeps the design on the bench across reloads. It only fills an untouched
 * editor, so a share link, a gallery pick or `?preset=` still wins.
 *
 * Call after the hooks that read those links.
 */
export function useDesignAutosave(): void {
  useEffect(() => {
    const store = useBladeStore;
    if (store.getState().config === store.getInitialState().config) {
      const saved = readWorkingDesign();
      if (saved) store.getState().loadPreset(saved);
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      writeWorkingDesign(store.getState().config);
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(flush, SAVE_DELAY_MS);
    };

    // A design that arrived with the page is worth keeping before any edit.
    if (store.getState().config !== store.getInitialState().config) schedule();

    const unsubscribe = store.subscribe((state, prev) => {
      if (state.config !== prev.config) schedule();
    });
    window.addEventListener('pagehide', flush);
    return () => {
      unsubscribe();
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);
}
