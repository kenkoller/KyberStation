import type { BladeEngine } from '@kyberstation/engine';

export type SoundLengths = BladeEngine['soundLengths'];
type Sounds = ReadonlyMap<string, ReadonlyArray<{ duration: number }>>;

/** The average, because a saber picks one of a font's files at random. */
function average(sounds: Sounds, category: string): number {
  const files = sounds.get(category) ?? [];
  return files.length === 0 ? 0 : (files.reduce((sum, f) => sum + f.duration, 0) / files.length) * 1000;
}

/** How long the loaded font's sounds are, in ms: 0 for a missing one, nothing without a font. */
export function soundLengths(sounds: Sounds): SoundLengths {
  if (sounds.size === 0) return {};
  const clash = average(sounds, 'clash');
  return {
    ignition: average(sounds, 'out'),
    retraction: average(sounds, 'in'),
    blast: average(sounds, 'blast'),
    clash,
    // ProffieOS plays a clash for a stab when the font has no stab.
    stab: average(sounds, 'stab') || clash,
  };
}
