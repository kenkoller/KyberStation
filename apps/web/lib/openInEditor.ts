import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { saveWorkingDesign } from '@/hooks/useDesignAutosave';
import { onThisSaber } from '@/lib/onThisSaber';
import { keepForUndo } from '@/lib/sentBlade';
import { useBladeStore } from '@/stores/bladeStore';
import { openSavedPreset } from '@/stores/openPresetStore';

// Opening a design from a page without the editor. Both write it down as well,
// so it is still there when going to the editor loads the page anew.

/** Open a blade from the gallery, on the saber they have. */
export function openGalleryBlade({ name, config }: Pick<Preset, 'name' | 'config'>): void {
  keepForUndo();
  // The name on the card, not the short one the design carries for the saber's card.
  useBladeStore.getState().loadPreset(onThisSaber({ ...config, name } as BladeConfig));
  saveWorkingDesign();
}

/** Open one of their own saved blades. */
export function openOwnBlade(preset: Parameters<typeof openSavedPreset>[0]): void {
  keepForUndo();
  openSavedPreset(preset);
  saveWorkingDesign();
}
