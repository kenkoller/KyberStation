// The browser's database of recordings, as a Map: jsdom and Node have none.
// Use: vi.mock('@/lib/fontDB', async (original) => ({ ...(await original<object>()), ...(await import('./fixtures/names/recordings')).db }));

import type { SpokenName } from '@/lib/spokenNames';

export const kept = new Map<string, { data: ArrayBuffer; savedAt: number }>();
let count = 0;

export const db = {
  saveNameRecording: async (data: ArrayBuffer) => {
    const id = `recording-${++count}`;
    kept.set(id, { data, savedAt: Date.now() });
    return id;
  },
  bringNameRecording: async (id: string, data: ArrayBuffer) => {
    if (!kept.has(id)) kept.set(id, { data, savedAt: Date.now() });
  },
  loadNameRecording: async (id: string) => kept.get(id)?.data ?? null,
  nameRecordingsHere: async (ids: readonly string[]) => ids.filter((id) => kept.has(id)),
  nameRecordingsBefore: async (time: number) => [...kept].filter(([, r]) => r.savedAt < time).map(([id]) => id),
  deleteNameRecordings: async (ids: readonly string[]) => ids.forEach((id) => kept.delete(id)),
};

/** A recording that is kept, and what a preset on the list says about it. */
export function recorded(folder: string, bytes: string, says = 'Name'): SpokenName {
  const recording = `recording-${++count}`;
  kept.set(recording, { data: new TextEncoder().encode(bytes).buffer as ArrayBuffer, savedAt: Date.now() });
  return { recording, folder, seconds: 1, says };
}
