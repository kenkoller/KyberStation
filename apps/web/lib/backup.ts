import { canDrawBlade } from '@/lib/blade/picture';
import type { BladeConfig } from '@kyberstation/engine';
import { downloadCollection, readCollectionFile, readConfigFromFile } from '@/lib/bladeConfigIO';
import { toast } from '@/lib/toastManager';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';

export const BACKUP_REMINDER_KEY = 'kyberstation-backup-reminder';
const REMIND_AT = 5;

const blades = (n: number) => `${n} ${n === 1 ? 'blade' : 'blades'}`;

function markReminded(): void {
  try {
    localStorage.setItem(BACKUP_REMINDER_KEY, 'shown');
  } catch {
    // Storage blocked: the reminder may come again on another visit.
  }
}

/** Once, after a save: this browser holds the only copy. */
export function remindToBackUp(): void {
  if (useUserPresetStore.getState().presets.length < REMIND_AT) return;
  try {
    if (localStorage.getItem(BACKUP_REMINDER_KEY)) return;
  } catch {
    return;
  }
  markReminded();
  toast.info(
    'Your blades are kept in this browser, and clearing its data deletes them. For a backup, use "Export all" in the gallery, under My blades.',
    12000,
  );
}

/** Download every saved blade as one file. */
export function exportAllBlades(): void {
  const presets = useUserPresetStore.getState().exportPresets();
  if (presets.length === 0) return;
  downloadCollection(presets, `kyberstation-blades-${new Date().toISOString().slice(0, 10)}.json`);
  markReminded();
}

/** A file with one blade, as "Save as file" makes it. */
function asPreset(config: BladeConfig): UserPreset {
  const now = Date.now();
  return { id: '', name: config.name || 'My blade', tags: [], config, createdAt: now, updatedAt: now };
}

/** Add the blades from an exported file, and say what happened. */
export async function importBlades(file: File): Promise<void> {
  let read: Awaited<ReturnType<typeof readCollectionFile>>;
  try {
    read = await readCollectionFile(file).catch(async () => ({ presets: [asPreset(await readConfigFromFile(file))], skipped: 0 }));
  } catch {
    toast.error('That file can\'t be read. Choose one saved with "Save as file" or "Export all".');
    return;
  }
  const usable = read.presets.filter((p) => canDrawBlade(p.config));
  const damaged = read.skipped + read.presets.length - usable.length;
  const skipped = damaged > 0 ? ` Skipped ${blades(damaged)} that can't be read.` : '';

  const added: number = useUserPresetStore.getState().importPresets(usable, {
    onSaved: () => {
      const message = `Added ${blades(added)} to My blades.${skipped}`;
      if (damaged > 0) toast.warning(message);
      else toast.success(message);
    },
  });
  if (added > 0) return;
  if (usable.length > 0) toast.info(`You already have every blade in that file.${skipped}`);
  else toast.warning(`No blades to add.${skipped}`);
}
