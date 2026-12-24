import type { BladeConfig } from '@kyberstation/engine';
import { readWorkingDesign } from '@/hooks/useDesignAutosave';
import { importBlades } from '@/lib/backup';
import { readConfigFromFile } from '@/lib/bladeConfigIO';
import { onThisSaber } from '@/lib/onThisSaber';
import { toast } from '@/lib/toastManager';
import { useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';

/** The design they were working on, also when it is from the last visit and not open yet. */
function ownDesign(): BladeConfig | null {
  const { config } = useBladeStore.getState();
  return config === useBladeStore.getInitialState().config ? readWorkingDesign() : config;
}

/**
 * Call before a design from a link takes the editor's place. The editor isn't
 * there yet to follow what changes, and Undo should still bring theirs back.
 */
export function keepForUndo(): void {
  const { past, pushState } = useHistoryStore.getState();
  const own = ownDesign();
  if (own && past.length === 0) pushState('Your last design', own);
}

/**
 * Open a design someone sent, and say so. On a saber they already have it
 * takes that saber's LEDs and buttons, like a blade from the gallery.
 */
export function openSentBlade(design: BladeConfig, name = design.name): void {
  const own = ownDesign();
  keepForUndo();
  useBladeStore.getState().loadPreset(own ? onThisSaber(design, own) : design);
  const undo = own ? ' Undo brings back the one you had open.' : '';
  toast.success(`Opened "${name || 'a blade'}". Press Save to keep it in My blades.${undo}`, 8000);
}

/** Open a file with one blade, or add a file with several to My blades. */
export async function openBladeFile(file: File): Promise<void> {
  let design: BladeConfig;
  try {
    design = await readConfigFromFile(file);
  } catch {
    return importBlades(file);
  }
  openSentBlade(design);
}
