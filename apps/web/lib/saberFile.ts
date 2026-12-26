// A saber as a file, to keep or to open on another computer. The recordings of
// its spoken names live in the browser's database, so they go along here.

import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { bringNameRecording, loadNameRecording } from './fontDB';
import { MAX_NAME_SECONDS } from './nameSound';

/** Room for a long list with a recording for every preset. */
export const MAX_SABER_FILE_BYTES = 50 * 1024 * 1024;
/** 16 bits at 44.1 kHz, and its header. */
const MAX_RECORDING_BYTES = MAX_NAME_SECONDS * 44_100 * 2 + 1024;

/** A list holds 200 presets at most. */
const MOST_RECORDINGS = 200;

function toText(bytes: Uint8Array): string {
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
}

/** The file for this saber, or null when there is no such saber. */
export async function saberFile(id: string): Promise<string | null> {
  const { exportProfile, profiles } = useSaberProfileStore.getState();
  const saber = profiles.find((p) => p.id === id);
  const json = exportProfile(id);
  if (!saber || !json) return null;
  const recordings: Record<string, string> = {};
  for (const recording of new Set(saber.cardConfigs.flatMap((c) => c.entries.map((e) => e.spokenName?.recording)))) {
    if (!recording) continue;
    const sound = await loadNameRecording(recording).catch(() => null);
    if (sound) recordings[recording] = toText(new Uint8Array(sound));
  }
  return Object.keys(recordings).length > 0 ? JSON.stringify({ ...JSON.parse(json), recordings }, null, 2) : json;
}

/** Adds the saber in a file to the list. Null when it isn't one. */
export async function openSaberFile(text: string): Promise<SaberProfile | null> {
  let recordings: unknown;
  try {
    ({ recordings } = JSON.parse(text));
  } catch {
    return null;
  }
  // Before the list, which says of every name whether its recording is here.
  for (const [id, said] of Object.entries(recordings ?? {}).slice(0, MOST_RECORDINGS)) {
    if (typeof said !== 'string' || said.length > MAX_RECORDING_BYTES * 1.4) continue;
    try {
      const sound = Uint8Array.from(atob(said), (c) => c.charCodeAt(0));
      // It ends up on the card of a saber, so only what a recording looks like.
      const [riff, wave] = [sound.subarray(0, 4), sound.subarray(8, 12)].map((b) => String.fromCharCode(...b));
      if (riff === 'RIFF' && wave === 'WAVE') await bringNameRecording(id, sound.buffer);
    } catch {
      // Damaged: the list says that this one isn't here.
    }
  }
  return useSaberProfileStore.getState().importProfile(text);
}
