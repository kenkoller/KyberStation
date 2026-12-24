// ─── A sound of your choice for an effect ───
//
// ProffieOS goes by file names, so picking a sound for an effect means giving
// it that effect's names. Here it is played that way, and the Card Writer puts
// it into the font's folder the same way (fontFolderFiles.ts).

import { insideFont, type FontSound, type SoundPart } from '@kyberstation/sound';

export interface SoundPick {
  /** What the user knows it by: the name of the file it came from. */
  label: string;
  /** The files it takes the place of, inside the font's folder. */
  places: string[];
}

export type SoundPicks = Partial<Record<SoundPart, SoundPick>>;

/** The font as the saber will have it: the picked sounds in place of its own. */
export function withPicks(
  own: readonly FontSound[],
  picked: ReadonlyArray<{ places: readonly string[]; buffer: AudioBuffer }>,
): FontSound[] {
  const replaced = new Set(picked.flatMap(({ places }) => places));
  const sounds = own.filter(({ file }) => !replaced.has(insideFont(file.path)));
  for (const { places, buffer } of picked) {
    const path = places[0]!;
    sounds.push({ file: { name: path.split('/').pop()!, path, category: 'swing' }, buffer });
  }
  return sounds.sort((a, b) => a.file.path.localeCompare(b.file.path, 'en', { numeric: true }));
}

const RATE = 44100;

/** Whether a Proffieboard can play the file as it is (sound/playwav.h, 7.12). */
export function boardPlays(data: ArrayBuffer): boolean {
  const view = new DataView(data);
  const text = (at: number) => String.fromCharCode(...new Uint8Array(data, at, 4));
  if (data.byteLength < 44 || text(0) !== 'RIFF' || text(8) !== 'WAVE') return false;
  for (let at = 12; at + 24 <= data.byteLength; ) {
    const size = view.getUint32(at + 4, true);
    if (text(at) === 'fmt ') {
      return (
        view.getUint16(at + 8, true) === 1 &&
        [1, 2].includes(view.getUint16(at + 10, true)) &&
        [RATE, RATE / 2, RATE / 4].includes(view.getUint32(at + 12, true)) &&
        [8, 16].includes(view.getUint16(at + 22, true))
      );
    }
    at += 8 + size + (size % 2);
  }
  return false;
}

/** A WAV file with one channel and 16 bits, which every board plays. */
export function toWav(sound: Pick<AudioBuffer, 'length' | 'numberOfChannels' | 'sampleRate' | 'getChannelData'>): ArrayBuffer {
  const { length, numberOfChannels, sampleRate } = sound;
  const data = new ArrayBuffer(44 + length * 2);
  const view = new DataView(data);
  const text = (at: number, words: string) => [...words].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length * 2, true);
  const channels = Array.from({ length: numberOfChannels }, (_, i) => sound.getChannelData(i));
  for (let i = 0; i < length; i++) {
    const mean = channels.reduce((sum, c) => sum + c[i]!, 0) / numberOfChannels;
    view.setInt16(44 + i * 2, Math.round(Math.min(1, Math.max(-1, mean)) * 32767), true);
  }
  return data;
}

/** The file as it is when a board can play it, and otherwise turned into one it can. Fails for what isn't a sound. */
export async function forTheBoard(data: ArrayBuffer): Promise<ArrayBuffer> {
  if (boardPlays(data)) return data;
  return toWav(await new OfflineAudioContext(1, 1, RATE).decodeAudioData(data.slice(0)));
}
