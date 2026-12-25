// ─── From any recording to a short WAV the saber can play ───
//
// Quiet parts at both ends go, the rest is made as loud as it gets without
// distorting, and the result is one channel, 16 bits, 44.1 kHz.

import { toWav } from './soundPicks';

export const NAME_RATE = 44100;
/** The preset is only ready to use once its name has been said. */
export const MAX_NAME_SECONDS = 5;
/** Bigger than any few seconds of sound. A whole song would fill the memory when it is opened. */
const MAX_BYTES = 20 * 1024 * 1024;

const PEAK = 0.9;
/** Below this there is only the noise of the microphone. */
const SILENT = 0.01;
const WINDOW_S = 0.01;

/**
 * Where the voice starts and ends, in samples. Leaves out short knocks at the
 * ends, such as the mouse button that started the recording.
 */
export function findVoice(samples: Float32Array, rate: number): { from: number; to: number } | null {
  const size = Math.max(1, Math.round(rate * WINDOW_S));
  const loudness: number[] = [];
  for (let at = 0; at < samples.length; at += size) {
    const end = Math.min(at + size, samples.length);
    let sum = 0;
    for (let i = at; i < end; i++) sum += samples[i]! ** 2;
    loudness.push(Math.sqrt(sum / (end - at)));
  }
  const limit = Math.max(SILENT / 4, 0.04 * loudness.reduce((a, b) => Math.max(a, b), 0));
  const parts: Array<{ from: number; to: number }> = [];
  loudness.forEach((level, i) => {
    if (level < limit) return;
    const last = parts.at(-1);
    // A pause between two words, or before the t at the end of one, is part of the voice.
    if (last && i - last.to <= 0.15 / WINDOW_S) last.to = i + 1;
    else parts.push({ from: i, to: i + 1 });
  });
  const long = parts.filter((p) => p.to - p.from >= 0.05 / WINDOW_S);
  const voice = long.length > 0 ? long : parts;
  if (voice.length === 0) return null;
  return {
    from: Math.max(0, voice[0]!.from * size - Math.round(0.05 * rate)),
    to: Math.min(samples.length, voice.at(-1)!.to * size + Math.round(0.12 * rate)),
  };
}

/** Trimmed, at most `MAX_NAME_SECONDS` long and as loud as it should be. Null when there is nothing to hear. */
export function tidyVoice(samples: Float32Array, rate = NAME_RATE): { samples: Float32Array; cut: boolean } | null {
  // Some microphones sit a little off zero, which would click at both ends.
  const middle = samples.reduce((sum, v) => sum + v, 0) / (samples.length || 1);
  const centered = samples.map((v) => v - middle);
  const voice = findVoice(centered, rate);
  if (!voice) return null;
  const longest = MAX_NAME_SECONDS * rate;
  const cut = voice.to - voice.from > longest;
  const kept = centered.slice(voice.from, cut ? voice.from + longest : voice.to);
  const peak = kept.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  if (peak < SILENT) return null;
  const fadeIn = Math.min(kept.length / 2, 0.005 * rate);
  const fadeOut = Math.min(kept.length / 2, 0.03 * rate);
  return {
    cut,
    samples: kept.map((v, i) => (v * PEAK * Math.min(1, i / fadeIn, (kept.length - 1 - i) / fadeOut)) / peak),
  };
}

export class NameSoundError extends Error {
  constructor(readonly why: 'unreadable' | 'too-big' | 'silent') {
    super(why);
  }
}

export interface NameSound {
  wav: ArrayBuffer;
  seconds: number;
  /** It went on for longer than a name may, so the end is gone. */
  cut: boolean;
}

/** Turns a sound in any format the browser reads into the file for the card. */
export async function toNameSound(raw: ArrayBuffer): Promise<NameSound> {
  if (raw.byteLength > MAX_BYTES) throw new NameSoundError('too-big');
  let sound: AudioBuffer;
  try {
    // Decoding also brings it to the rate of the context.
    sound = await new OfflineAudioContext(1, 1, NAME_RATE).decodeAudioData(raw.slice(0));
  } catch {
    throw new NameSoundError('unreadable');
  }
  const channels = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
  const mono = Float32Array.from({ length: sound.length }, (_, i) => channels.reduce((sum, c) => sum + c[i]!, 0) / channels.length);
  const tidy = tidyVoice(mono, NAME_RATE);
  if (!tidy) throw new NameSoundError('silent');
  const { samples, cut } = tidy;
  const wav = toWav({ length: samples.length, numberOfChannels: 1, sampleRate: NAME_RATE, getChannelData: () => samples as Float32Array<ArrayBuffer> });
  return { wav, seconds: samples.length / NAME_RATE, cut };
}
