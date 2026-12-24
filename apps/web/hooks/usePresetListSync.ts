import { useEffect, useRef } from 'react';
import { useWholeDesign } from '@/lib/blades';
import { getPresetLoadCount, useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';

/** `getPresetLoadCount()` right after the active entry was loaded. */
let loadCountAtActivation = -1;

/**
 * Syncs the blade editor config with the active preset list entry.
 * - When the user clicks a list entry, its config is loaded into the editor.
 * - When the user edits the active config, changes are debounced back to the list entry.
 */
export function usePresetListSync() {
  const config = useWholeDesign();
  const activeEntryId = usePresetListStore((s) => s.activeEntryId);
  const updateEntryConfig = usePresetListStore((s) => s.updateEntryConfig);
  const setActiveEntry = usePresetListStore((s) => s.setActiveEntry);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced sync: editor config -> active list entry
  useEffect(() => {
    if (!activeEntryId) return;

    // Another design was loaded (gallery, share link, import). It isn't an
    // edit of this entry, so stop syncing instead of overwriting the entry.
    if (getPresetLoadCount() !== loadCountAtActivation) {
      setActiveEntry(null);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      updateEntryConfig(activeEntryId, config);
    }, 500);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [config, activeEntryId, updateEntryConfig, setActiveEntry]);
}

/**
 * Load a preset list entry into the editor and mark it as active.
 */
export function activatePresetEntry(entryId: string) {
  const entry = usePresetListStore.getState().entries.find((e) => e.id === entryId);
  if (!entry) return;

  useBladeStore.getState().loadPreset(entry.config);
  loadCountAtActivation = getPresetLoadCount();
  usePresetListStore.getState().setActiveEntry(entryId);
}
