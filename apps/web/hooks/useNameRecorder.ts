'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { nameRecordingsHere } from '@/lib/fontDB';
import { keepSpokenName } from '@/lib/nameRecordings';
import { MAX_NAME_SECONDS, NameSoundError, toNameSound, type NameSound } from '@/lib/nameSound';
import { whyNot, type NameSource, type NameTake } from '@/lib/nameSources';
import type { CardPresetEntry } from '@/stores/saberProfileStore';

/** What is going on at one preset of the list. */
export type NameStep =
  /** The browser asks for the microphone. */
  | { is: 'asking' }
  | { is: 'recording'; since: number }
  | { is: 'working' }
  | { is: 'said'; text: string; wrong?: boolean };

export interface NameRecorder {
  stepOf: (entryId: string) => NameStep | null;
  start: (entry: CardPresetEntry, source: NameSource) => void;
  stop: () => void;
  cancel: () => void;
}

const SAYS: Record<NameSoundError['why'], string> = {
  silent: 'Nothing to hear in it. Try again a little closer to the microphone, or choose another file.',
  unreadable: 'Your browser can’t read this file. Try a WAV or MP3.',
  'too-big': 'This file is too big. Choose a short one, with only the name in it.',
};

/** Gets recordings for the presets on the list, one at a time. */
export function useNameRecorder(): NameRecorder {
  const [at, setAt] = useState<{ entryId: string; step: NameStep } | null>(null);
  /** The one running now. Whatever an older one still brings is thrown away. */
  const turn = useRef(0);
  const take = useRef<NameTake | null>(null);

  const cancel = useCallback(() => {
    turn.current++;
    take.current?.cancel();
    take.current = null;
    setAt(null);
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = useCallback(async (entry: CardPresetEntry, source: NameSource) => {
    cancel();
    const mine = turn.current;
    const current = () => turn.current === mine;
    const now = (step: NameStep | null) => {
      if (current()) setAt(step && { entryId: entry.id, step });
    };
    const wrong = (text: string) => now({ is: 'said', text, wrong: true });

    let raw: ArrayBuffer | null;
    try {
      const started = source.start(entry.presetName);
      if (source.asks) now({ is: 'asking' });
      const running = await started;
      if (!current()) return running.cancel();
      take.current = running;
      now(running.stop ? { is: 'recording', since: Date.now() } : null);
      raw = await running.sound;
    } catch (error) {
      return wrong(whyNot(error));
    }
    if (!current()) return;
    take.current = null;
    if (!raw) return now(null);

    now({ is: 'working' });
    let sound: NameSound;
    try {
      sound = await toNameSound(raw);
    } catch (error) {
      return wrong(SAYS[error instanceof NameSoundError ? error.why : 'unreadable']);
    }
    if (!current()) return;
    try {
      await keepSpokenName(entry.id, sound);
    } catch {
      return wrong('Your browser couldn’t keep the recording. Its storage is full or blocked.');
    }
    now(sound.cut ? { is: 'said', text: `Only the first ${MAX_NAME_SECONDS} seconds are kept.` } : null);
  }, [cancel]);

  return {
    stepOf: (entryId) => (at?.entryId === entryId ? at.step : null),
    start: (entry, source) => void start(entry, source),
    stop: useCallback(() => take.current?.stop?.(), []),
    cancel,
  };
}

/** The recordings a list refers to that this browser doesn't have. */
export function useMissingRecordings(entries: readonly CardPresetEntry[]): ReadonlySet<string> {
  const ids = [...new Set(entries.flatMap((e) => (e.spokenName ? [e.spokenName.recording] : [])))].sort().join(' ');
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!ids) return setMissing(new Set());
    let gone = false;
    const wanted = ids.split(' ');
    nameRecordingsHere(wanted)
      .then((here) => {
        if (!gone) setMissing(new Set(wanted.filter((id) => !here.includes(id))));
      })
      // Can't tell. The export finds out, and says so.
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [ids]);
  return missing;
}
