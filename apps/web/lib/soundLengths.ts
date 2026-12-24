import type { BladeEngine } from '@kyberstation/engine';
import { soundsFor, type SoundFile, type SoundPart } from '@kyberstation/sound';

export type SoundLengths = BladeEngine['soundLengths'];

/** How long the open font's sounds are, in ms: 0 for a missing one, nothing without a font. */
export function soundLengths(sounds: ReadonlyArray<{ file: SoundFile; buffer: { duration: number } }>): SoundLengths {
  if (sounds.length === 0) return {};
  /** The average, because a saber picks one of a font's files at random. */
  const length = (part: SoundPart) => {
    const files = soundsFor(sounds, part)?.sounds ?? [];
    return files.length === 0 ? 0 : (files.reduce((sum, { buffer }) => sum + buffer.duration, 0) / files.length) * 1000;
  };
  return {
    ignition: length('out'),
    retraction: length('in'),
    blast: length('blast'),
    clash: length('clash'),
    stab: length('stab'),
  };
}
