import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { saveWorkingDesign } from '@/hooks/useDesignAutosave';
import { onThisSaber } from '@/lib/onThisSaber';
import { useBladeStore } from '@/stores/bladeStore';
import { openSavedPreset } from '@/stores/openPresetStore';

// Opening a design from a page without the editor. Both write it down as well,
// so it is still there when going to the editor loads the page anew.

/** Open a blade from the gallery, on the saber they have. */
export function openGalleryBlade(preset: Pick<Preset, 'config'>): void {
  useBladeStore.getState().loadPreset(onThisSaber(preset.config as BladeConfig));
  saveWorkingDesign();
}

/** Open one of their own saved blades. */
export function openOwnBlade(preset: Parameters<typeof openSavedPreset>[0]): void {
  openSavedPreset(preset);
  saveWorkingDesign();
}
