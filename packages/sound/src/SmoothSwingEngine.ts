/**
 * The swing sound of a font, with the formulas of ProffieOS 7.12
 * (sound/smooth_swing_v2.h and the accent swings of sound/hybrid_font.h), so
 * tuning heard here is what the saber does with the same smoothsw.ini.
 */
import { DEFAULT_FONT_SETTINGS, type FontSettings } from './fontConfig.js';

export interface SwingVolumes {
  /** Loudness of the font's low and high swing sound. */
  low: number;
  high: number;
  /** What the hum is multiplied by. */
  hum: number;
  /** Loudness of the extra swing sound, or null to leave it as it is. */
  accent: number | null;
  /** An extra swing sound starts now. */
  startAccent: boolean;
  /** The swing is over: another pair of sounds comes next. */
  nextPair: boolean;
}

interface Track {
  sound: 'low' | 'high';
  midpoint: number;
  width: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Turns the speed of the blade into volumes. No audio in here. */
export class SwingModel {
  settings: FontSettings;
  /** The font has single swing sounds. */
  hasAccents = false;
  /** It has pairs of low and high ones. */
  hasPairs = true;
  private readonly random: () => number;
  private readonly speeds = [0, 0, 0];
  private on = false;
  private a: Track = { sound: 'low', midpoint: 0, width: 0 };
  private b: Track = { sound: 'high', midpoint: 0, width: 0 };
  private accentHeld = false;

  constructor(settings: FontSettings = DEFAULT_FONT_SETTINGS, random: () => number = Math.random) {
    this.settings = settings;
    this.random = random;
    this.pickPair();
  }

  /** ProffieOS's PickRandomSwing, without the choice of the files. */
  private pickPair(): void {
    const offset = this.random() * 50 + 10;
    const lowFirst = this.random() < 0.5;
    this.a = { sound: lowFirst ? 'low' : 'high', midpoint: offset, width: this.settings.transition1 };
    this.b = { sound: lowFirst ? 'high' : 'low', midpoint: offset + 180, width: this.settings.transition2 };
  }

  /** ProffieOS's StartSwing: one sound per swing, and not on top of the last one. */
  private accentSwing(speed: number, threshold: number, played: number | null): { startAccent: boolean; plays: boolean } {
    if (!this.hasAccents) return { startAccent: false, plays: false };
    if (speed > threshold) {
      const free = played === null || played >= this.settings.accentOverlap;
      const startAccent = free && !this.accentHeld;
      if (startAccent) this.accentHeld = true;
      return { startAccent, plays: startAccent || played !== null };
    }
    if (speed > this.settings.accentRelease) return { startAccent: false, plays: played !== null };
    // It lets go of the sound, which plays out as loud as it was.
    this.accentHeld = false;
    return { startAccent: false, plays: false };
  }

  /**
   * @param rawSpeed degrees per second
   * @param accentPlayed 0-1 how much of the extra swing sound has played, or null when none is playing
   */
  step(rawSpeed: number, seconds: number, accentPlayed: number | null = null): SwingVolumes {
    const s = this.settings;
    this.speeds.shift();
    this.speeds.push(rawSpeed);
    const speed = (this.speeds[0] + this.speeds[1] + this.speeds[2]) / 3;
    const silent = { low: 0, high: 0, hum: 1, accent: null, startAccent: false, nextPair: false };

    if (!this.hasPairs) {
      const { startAccent, plays } = this.accentSwing(speed, s.plainSpeed, accentPlayed);
      return { ...silent, startAccent, accent: plays && speed > s.plainSpeed ? s.accentVolume : null };
    }

    if (!this.on && speed < s.threshold) return silent;
    this.on = true;
    const { startAccent, plays } =
      s.accentSpeed > 0
        ? this.accentSwing(speed, s.accentSpeed, accentPlayed)
        : { startAccent: false, plays: accentPlayed !== null };

    if (speed < s.threshold * 0.9) {
      this.on = false;
      this.pickPair();
      return { ...silent, nextPair: true };
    }

    this.a.midpoint -= speed * seconds;
    while (this.a.midpoint + this.a.width / 2 < 0) {
      this.b.midpoint = this.a.midpoint + 180;
      [this.a, this.b] = [this.b, this.a];
    }
    const begin = this.a.midpoint - this.a.width / 2;
    const mix = begin < 0 ? clamp01(-begin / this.a.width) : 0;

    const strength = Math.min(1, speed / s.sensitivity);
    const swing = strength ** s.sharpness;
    let volume = swing * s.volume;
    let accent: number | null = null;
    if (plays) {
      accent = strength ** s.accentSharpness * s.accentVolume;
      volume = Math.max(0, volume - volume * s.accentDucking * accent);
    }
    const volumes = { [this.a.sound]: volume * mix, [this.b.sound]: volume * (1 - mix) } as Record<Track['sound'], number>;
    return { ...volumes, hum: 1 - (swing * s.ducking) / 100, accent, startAccent, nextPair: false };
  }
}

interface SwingPair {
  lowBuffer: AudioBuffer;
  highBuffer: AudioBuffer;
}

interface ActivePair {
  lowSource: AudioBufferSourceNode;
  highSource: AudioBufferSourceNode;
  lowGain: GainNode;
  highGain: GainNode;
}

interface Accent {
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAt: number;
  length: number;
}

/** The speed, in degrees per second, that the preview's full swing stands for. Same as in template-eval. */
export const FULL_SWING_DEGREES = 500;

/** ProffieOS lets volumes glide; without it a change is a click. */
const GAIN_RAMP_TIME = 0.015;
/** It never picks a new pair sooner than this after the last one. */
const MIN_PAIR_SECONDS = 1;

/** Plays a font's swing sounds with the volumes of `SwingModel`. */
export class SmoothSwingEngine {
  private readonly context: AudioContext;
  private readonly output: GainNode;
  private readonly model = new SwingModel();
  private pairs: SwingPair[] = [];
  private accents: AudioBuffer[] = [];
  private activePair: ActivePair | null = null;
  private accent: Accent | null = null;
  private pairSince = 0;
  private lastUpdate: number | null = null;
  private _isPlaying = false;

  /** Called with what the hum has to be multiplied by. */
  onHumVolume: ((volume: number) => void) | null = null;

  constructor(context: AudioContext, output: GainNode) {
    this.context = context;
    this.output = output;
  }

  set settings(settings: FontSettings) {
    this.model.settings = settings;
  }

  /** `lowBuffers[i]` belongs to `highBuffers[i]`; extra ones are left out. */
  loadPairs(lowBuffers: AudioBuffer[], highBuffers: AudioBuffer[]): void {
    this.pairs = lowBuffers.slice(0, highBuffers.length).map((lowBuffer, i) => ({ lowBuffer, highBuffer: highBuffers[i] }));
    this.model.hasPairs = this.pairs.length > 0;
    // The font may change while the blade is on.
    if (this._isPlaying) this.startPair();
  }

  /** The font's single swing sounds, for accent swings. */
  loadAccents(buffers: AudioBuffer[]): void {
    this.accents = buffers;
    this.model.hasAccents = buffers.length > 0;
  }

  start(): void {
    if (this._isPlaying) return;
    this._isPlaying = true;
    this.lastUpdate = null;
    this.startPair();
  }

  stop(): void {
    if (!this._isPlaying) return;
    this._isPlaying = false;
    this.stopActivePair();
    this.stopAccent();
    this.onHumVolume?.(1);
  }

  /** Call it every frame. `swing` is 0-1 of `FULL_SWING_DEGREES`. */
  update(swing: number): void {
    if (!this._isPlaying) return;
    const now = this.context.currentTime;
    // After a pause ProffieOS counts almost no time either.
    const seconds = this.lastUpdate === null || now - this.lastUpdate > 1 ? 0 : now - this.lastUpdate;
    this.lastUpdate = now;

    if (this.accent && now - this.accent.startedAt >= this.accent.length) this.accent = null;
    const played = this.accent ? (now - this.accent.startedAt) / this.accent.length : null;
    const volumes = this.model.step(clamp01(swing) * FULL_SWING_DEGREES, seconds, played);

    if (volumes.startAccent) this.startAccent();
    if (volumes.accent !== null) this.accent?.gain.gain.setTargetAtTime(volumes.accent, now, GAIN_RAMP_TIME);
    this.activePair?.lowGain.gain.setTargetAtTime(volumes.low, now, GAIN_RAMP_TIME);
    this.activePair?.highGain.gain.setTargetAtTime(volumes.high, now, GAIN_RAMP_TIME);
    this.onHumVolume?.(volumes.hum);
    if (volumes.nextPair && this.pairs.length > 1 && now - this.pairSince >= MIN_PAIR_SECONDS) this.startPair();
  }

  get isPlaying(): boolean {
    return this._isPlaying;
  }

  dispose(): void {
    this.stop();
    this.pairs = [];
    this.loadAccents([]);
  }

  private loop(buffer: AudioBuffer): { source: AudioBufferSourceNode; gain: GainNode } {
    const gain = this.context.createGain();
    gain.gain.value = 0;
    gain.connect(this.output);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    source.start();
    return { source, gain };
  }

  private startPair(): void {
    this.stopActivePair();
    if (this.pairs.length === 0) return;
    this.pairSince = this.context.currentTime;
    const pair = this.pairs[Math.floor(Math.random() * this.pairs.length)];
    const low = this.loop(pair.lowBuffer);
    const high = this.loop(pair.highBuffer);
    this.activePair = { lowSource: low.source, highSource: high.source, lowGain: low.gain, highGain: high.gain };
  }

  private stopActivePair(): void {
    if (!this.activePair) return;
    const { lowSource, highSource, lowGain, highGain } = this.activePair;
    for (const source of [lowSource, highSource]) {
      try { source.stop(); } catch { /* already stopped */ }
    }
    for (const node of [lowSource, highSource, lowGain, highGain]) node.disconnect();
    this.activePair = null;
  }

  private startAccent(): void {
    this.stopAccent();
    if (this.accents.length === 0) return;
    const buffer = this.accents[Math.floor(Math.random() * this.accents.length)];
    const { source, gain } = this.loop(buffer);
    source.loop = false;
    this.accent = { source, gain, startedAt: this.context.currentTime, length: buffer.duration || 0.001 };
  }

  private stopAccent(): void {
    if (!this.accent) return;
    try { this.accent.source.stop(); } catch { /* already stopped */ }
    this.accent.source.disconnect();
    this.accent.gain.disconnect();
    this.accent = null;
  }
}
