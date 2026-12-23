import { create } from 'zustand';
import type { BladeConfig } from '@kyberstation/engine';
import type { UserPreset } from '@/lib/fontDB';
import { getPresetLoadCount, useBladeStore } from '@/stores/bladeStore';
import { isRestoringFromHistory } from '@/stores/historyRestoreFlag';

/** Which saved preset the open design came from, so Save can update it. */
export const useOpenPresetStore = create<{ id: string | null }>(() => ({ id: null }));

let loads = 0;
/** Names the design has had since the link was made. */
let names = new Set<string | undefined>();
let watching = false;

/**
 * Drop the link as soon as another design takes the editor's place. A stale
 * link would let Save overwrite the wrong preset.
 */
function watch(): void {
  if (watching) return;
  watching = true;
  useBladeStore.subscribe((state, prev) => {
    if (state.config === prev.config || useOpenPresetStore.getState().id === null) return;
    const { name } = state.config;
    // Undo can step back to the design that was open before this one.
    const steppedOut = isRestoringFromHistory() && !names.has(name);
    if (getPresetLoadCount() !== loads || steppedOut) unlinkOpenPreset();
    else names.add(name);
  });
}

/** Say that the design now in the editor is this saved preset. */
export function linkOpenPreset(id: string): void {
  watch();
  loads = getPresetLoadCount();
  names = new Set([useBladeStore.getState().config.name]);
  useOpenPresetStore.setState({ id });
}

export function unlinkOpenPreset(): void {
  useOpenPresetStore.setState({ id: null });
}

/** Open a saved preset in the editor. */
export function openSavedPreset(preset: Pick<UserPreset, 'id' | 'config'>): void {
  useBladeStore.getState().loadPreset(preset.config as BladeConfig);
  linkOpenPreset(preset.id);
}
