import { afterEach, describe, expect, it, vi } from 'vitest';
import { findVoice, MAX_NAME_SECONDS, NAME_RATE, tidyVoice, toNameSound } from '@/lib/nameSound';
import { boardPlays } from '@/lib/soundPicks';

const RATE = 8000;
/** Pieces of `[seconds, loudness]`, one after the other, as a 200 Hz tone. */
const sound = (...pieces: Array<[seconds: number, level: number]>) =>
  Float32Array.from(pieces.flatMap(([s, level]) => Array.from({ length: s * RATE }, (_, i) => level * Math.sin((2 * Math.PI * 200 * i) / RATE))));
const loudest = (samples: Float32Array) => samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

afterEach(() => vi.unstubAllGlobals());

describe('cutting a recording to the name in it', () => {
  it('leaves out the quiet before and after, with a little room', () => {
    const voice = findVoice(sound([1, 0.001], [0.6, 0.3], [2, 0.001]), RATE)!;
    expect(voice.from / RATE).toBeCloseTo(0.95, 1);
    expect(voice.to / RATE).toBeCloseTo(1.72, 1);
  });

  it('keeps a short pause between two words, and drops the click that started the recording', () => {
    const voice = findVoice(sound([0.02, 0.5], [0.8, 0], [0.4, 0.2], [0.1, 0], [0.4, 0.2], [0.5, 0], [0.02, 0.5]), RATE)!;
    expect(voice.from / RATE).toBeGreaterThan(0.7);
    expect(voice.to / RATE).toBeGreaterThan(1.7);
    expect(voice.to / RATE).toBeLessThan(2.0);
  });

  it('keeps words with a longer pause between them', () => {
    const voice = findVoice(sound([0.4, 0.2], [0.6, 0], [0.4, 0.2]), RATE)!;
    expect(voice.to - voice.from).toBe(1.4 * RATE);
  });

  it.each([0.05, 0.4, 1])('makes a voice of loudness %s as loud as every other', (level) => {
    expect(loudest(tidyVoice(sound([0.2, 0], [0.5, level]), RATE)!.samples)).toBeCloseTo(0.9, 1);
  });

  it('starts and ends without a click, also when the microphone sits off zero', () => {
    const { samples } = tidyVoice(sound([0.5, 0.3]).map((v) => v + 0.2), RATE)!;
    expect(Math.abs(samples[0]!)).toBe(0);
    expect(Math.abs(samples.at(-1)!)).toBe(0);
    expect(Math.abs(samples.reduce((a, b) => a + b, 0) / samples.length)).toBeLessThan(0.01);
  });

  it('stops after a few seconds, and says so', () => {
    const long = tidyVoice(sound([9, 0.3]), RATE)!;
    expect([long.samples.length / RATE, long.cut]).toEqual([MAX_NAME_SECONDS, true]);
    expect(tidyVoice(sound([2, 0.3]), RATE)!.cut).toBe(false);
  });

  it.each([
    ['nothing at all', sound()],
    ['silence', sound([1, 0])],
    ['only the noise of a microphone', sound([1, 0.004])],
  ])('finds no name in %s', (_, samples) => {
    expect(tidyVoice(samples, RATE)).toBeNull();
  });
});

describe('the file for the card', () => {
  /** A browser that reads any file as these channels. */
  const reads = (...channels: Float32Array[]) =>
    vi.stubGlobal('OfflineAudioContext', class {
      constructor(_channels: number, _length: number, readonly rate: number) {}
      async decodeAudioData() {
        return { length: channels[0]!.length, numberOfChannels: channels.length, sampleRate: this.rate, getChannelData: (i: number) => channels[i]! };
      }
    });

  it('is a WAV that every Proffieboard plays: one channel, 16 bits, 44.1 kHz', async () => {
    const tone = Float32Array.from({ length: NAME_RATE }, (_, i) => 0.2 * Math.sin(i / 20));
    reads(tone, tone.map((v) => v / 2));
    const { wav, seconds, cut } = await toNameSound(new ArrayBuffer(8));
    const view = new DataView(wav);
    expect(boardPlays(wav)).toBe(true);
    expect([view.getUint16(20, true), view.getUint16(22, true), view.getUint32(24, true), view.getUint16(34, true)]).toEqual([1, 1, 44100, 16]);
    expect(wav.byteLength).toBe(44 + Math.round(seconds * NAME_RATE) * 2);
    expect([seconds > 0.9, cut]).toEqual([true, false]);
    const samples = new Int16Array(wav, 44);
    expect(samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0) / 32767).toBeCloseTo(0.9, 1);
  });

  it('says why a file is no good', async () => {
    reads(new Float32Array(NAME_RATE));
    await expect(toNameSound(new ArrayBuffer(8))).rejects.toMatchObject({ why: 'silent' });
    await expect(toNameSound(new ArrayBuffer(21 * 1024 * 1024))).rejects.toMatchObject({ why: 'too-big' });
    vi.stubGlobal('OfflineAudioContext', class {
      decodeAudioData = async () => Promise.reject(new Error('no sound in it'));
    });
    await expect(toNameSound(new ArrayBuffer(8))).rejects.toMatchObject({ why: 'unreadable' });
  });
});
