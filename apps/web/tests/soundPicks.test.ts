// A sound of the user's choice, as a file a Proffieboard can play.
import { describe, expect, it, vi } from 'vitest';
import { boardPlays, forTheBoard, toWav } from '@/lib/soundPicks';

const sound = (sampleRate: number, ...channels: number[][]) => ({
  sampleRate,
  length: channels[0].length,
  numberOfChannels: channels.length,
  getChannelData: (i: number) => Float32Array.from(channels[i]),
});

/** A WAV file that says something else in its header. */
function changed(at: number, bytes: number, value: number) {
  const data = toWav(sound(44100, [0, 0.5]));
  const view = new DataView(data);
  if (bytes === 2) view.setUint16(at, value, true);
  else view.setUint32(at, value, true);
  return data;
}

describe('a sound for the board', () => {
  it('is one channel of 16 bits', () => {
    const view = new DataView(toWav(sound(44100, [0, 1, -1, 2], [0, 0, -1, 2])));
    expect(Array.from({ length: 4 }, (_, i) => view.getInt16(44 + i * 2, true))).toEqual([0, 16384, -32767, 32767]);
    expect(view.byteLength).toBe(52);
  });

  it('plays what ProffieOS plays, and nothing else', () => {
    for (const rate of [44100, 22050, 11025]) expect(boardPlays(toWav(sound(rate, [0])))).toBe(true);
    expect(boardPlays(changed(24, 4, 48000))).toBe(false);
    expect(boardPlays(changed(34, 2, 24))).toBe(false);
    expect(boardPlays(changed(20, 2, 3))).toBe(false);
    expect(boardPlays(new TextEncoder().encode('ID3 not a wave file, but long enough to be one of those').buffer as ArrayBuffer)).toBe(false);
    expect(boardPlays(new ArrayBuffer(3))).toBe(false);
  });

  it('finds the format behind other parts of the file', () => {
    const plain = new Uint8Array(toWav(sound(22050, [0, 0.5])));
    const list = new Uint8Array(8 + 6);
    list.set([...'LIST'].map((c) => c.charCodeAt(0)));
    new DataView(list.buffer).setUint32(4, 5, true); // An odd length is followed by a spare byte.
    expect(boardPlays(Uint8Array.from([...plain.slice(0, 12), ...list, ...plain.slice(12)]).buffer)).toBe(true);
  });

  it('leaves a good file as it is and converts the others', async () => {
    const good = toWav(sound(44100, [0, 0.5]));
    expect(await forTheBoard(good)).toBe(good);
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => sound(44100, [0.5], [0.5]); });
    const made = await forTheBoard(changed(24, 4, 48000));
    expect(boardPlays(made)).toBe(true);
    expect(new DataView(made).getUint32(24, true)).toBe(44100);
    vi.unstubAllGlobals();
  });
});
