'use client';

import { lazyPart } from '@/components/shared/lazyPart';
import { readBreakpoint } from '@/hooks/useBreakpoint';
import { savedEditorLevel, useEditorLevelStore } from '@/stores/editorLevelStore';

const options = {
  name: 'the advanced editor',
  as: 'screen',
  onClose: () => useEditorLevelStore.getState().setLevel('simple'),
  closeLabel: 'Use Simple',
} as const;

/** The advanced editor on a desktop. */
export const WorkbenchLayout = lazyPart(
  () => import('@/components/layout/WorkbenchLayout').then((m) => m.WorkbenchLayout),
  options,
);

/** The advanced editor on a phone or tablet. */
export const CompactShell = lazyPart(
  () => import('@/components/layout/CompactShell').then((m) => m.CompactShell),
  options,
);

/** Fetches the advanced editor that fits this screen. */
export function preloadAdvanced(): void {
  const size = readBreakpoint();
  (size === 'phone' || size === 'tablet' ? CompactShell : WorkbenchLayout).preload();
}

// People who use Advanced shouldn't wait for the page to start before its
// download does.
if (typeof window !== 'undefined' && savedEditorLevel() === 'advanced') preloadAdvanced();
