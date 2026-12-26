// ─── Keeping the recordings of preset names, and clearing out old ones ───
//
// The list for the saber holds only which recording belongs to a preset
// (lib/spokenNames.ts). The sound itself is in the browser's database.

import { deleteNameRecordings, nameRecordingsBefore, saveNameRecording } from '@/lib/fontDB';
import type { NameSound } from '@/lib/nameSound';
import { useRemovedSabers } from '@/lib/removeSaber';
import { setSpokenName, useLastListChange } from '@/lib/saberList';
import { newNameFolder } from '@/lib/spokenNames';
import { whenIdle } from '@/lib/whenIdle';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { STORAGE_KEY, useSaberProfileStore, type CardPresetEntry, type SaberProfile } from '@/stores/saberProfileStore';

const entriesOf = (saber: SaberProfile): CardPresetEntry[] => (saber.cardConfigs ?? []).flatMap((c) => c.entries);
const allEntries = (): CardPresetEntry[] => useSaberProfileStore.getState().profiles.flatMap(entriesOf);

/** Gives a preset on the list its recording. Fails when the browser can't keep it. */
export async function keepSpokenName(entryId: string, { wav, seconds }: NameSound): Promise<void> {
  const recording = await saveNameRecording(wav);
  const entries = allEntries();
  const entry = entries.find((e) => e.id === entryId);
  // Taken off the list in the meantime.
  if (!entry) return deleteNameRecordings([recording]);
  const others = entries.filter((e) => e !== entry);
  const old = entry.spokenName?.folder;
  // A copy of a list starts with the folders of the first one, until it gets a recording of its own.
  const folder =
    old && !others.some((e) => e.spokenName?.folder === old)
      ? old
      : newNameFolder([
          ...entries.flatMap((e) => [...(e.spokenName ? [e.spokenName.folder] : []), ...e.fontName.split(';')]),
          ...useAudioFontStore.getState().libraryFonts.map((f) => f.name),
        ]);
  setSpokenName(entryId, { recording, folder, seconds, says: entry.presetName });
}

// ─── Clearing out ───

/** Recordings on a list, or that Undo would bring back. */
function inUse(): Set<string> {
  const entries = [
    ...allEntries(),
    ...(useLastListChange.getState().change?.before ?? []),
    ...useRemovedSabers.getState().removed.flatMap(({ saber }) => entriesOf(saber)),
  ];
  return new Set(entries.flatMap((e) => (e.spokenName ? [e.spokenName.recording] : [])));
}

async function clearOut(candidates: Iterable<string>): Promise<void> {
  const used = inUse();
  // What was saved last can be older than what is on screen: when the storage is
  // full, or when the list was changed in another window.
  const saved = localStorage.getItem(STORAGE_KEY) ?? '';
  const gone = [...candidates].filter((id) => !used.has(id) && !saved.includes(id));
  if (gone.length > 0) await deleteNameRecordings(gone);
}

const HOUR = 60 * 60 * 1000;
/** Undo gets its copy of the list right after the list has changed. */
const SOON = 1000;

/**
 * Deletes recordings that no list needs any more: a moment after a preset or
 * its recording is gone for good, and the rest once at the start. Returns a
 * function that ends it.
 */
export function clearOutRecordings(): () => void {
  let known = inUse();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ignore = () => {};
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const before = known;
      known = inUse();
      void clearOut([...before].filter((id) => !known.has(id))).catch(ignore);
    }, SOON);
  };
  const stops = [
    useSaberProfileStore.subscribe((now, before) => {
      if (now.profiles === before.profiles) return;
      for (const id of inUse()) known.add(id);
      later();
    }),
    useLastListChange.subscribe(later),
    useRemovedSabers.subscribe(later),
    // An hour, so that one being made in another window right now is left alone.
    whenIdle(() => void nameRecordingsBefore(Date.now() - HOUR).then(clearOut).catch(ignore)),
    () => clearTimeout(timer),
  ];
  return () => stops.forEach((stop) => stop());
}
