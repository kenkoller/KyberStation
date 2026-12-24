/** A sound that is playing, with its own volume so it can fade out. */
interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** ProffieOS fades the hum over the first 0.2 s of the sound for turning off. */
const HUM_FADE = 0.2;
/** A held sound fades out, or makes room at once when an end sound plays. */
const HELD_FADE = 0.3;
const HELD_CUT = 0.003;

/**
 * Plays the sounds of a font: the hum, single sounds, and ones that last as
 * long as an effect is held. Connect `getOutput()` to hear them.
 */
export class FontPlayer {
  private readonly context: AudioContext;
  private readonly outputNode: GainNode;
  private readonly humGain: GainNode;
  private readonly effectGain: GainNode;
  private hum: Voice | null = null;
  private held: Voice[] = [];
  private single: Voice | null = null;
  private disposed = false;

  constructor(context: AudioContext) {
    this.context = context;
    this.outputNode = context.createGain();
    this.outputNode.gain.value = 1.0;
    this.humGain = context.createGain();
    this.humGain.connect(this.outputNode);
    this.effectGain = context.createGain();
    this.effectGain.connect(this.outputNode);
  }

  getOutput(): GainNode {
    return this.outputNode;
  }

  /** 0-1. Glides, because swings change it every frame. */
  setHumVolume(volume: number): void {
    this.humGain.gain.setTargetAtTime(volume, this.context.currentTime, 0.015);
  }

  /** 0-1, for ignition, clash and the other single sounds. */
  setEffectVolume(volume: number): void {
    this.effectGain.gain.setTargetAtTime(volume, this.context.currentTime, 0.015);
  }

  /** Plays until `stopHum`, in place of the hum before. */
  playHum(buffer: AudioBuffer): void {
    if (this.disposed) return;
    this.stopHum(0);
    this.hum = this.start(buffer, this.humGain, { loop: true });
  }

  stopHum(fade = HUM_FADE): void {
    if (this.hum) this.stop(this.hum, fade);
    this.hum = null;
  }

  /** Once each, one right after the other. */
  play(...buffers: AudioBuffer[]): void {
    if (this.disposed) return;
    let delay = 0;
    for (const buffer of buffers) {
      this.start(buffer, this.effectGain, { delay });
      delay += buffer.duration;
    }
  }

  /** `begin` once, then `loop` until `release`. */
  hold(begin: AudioBuffer | null, loop: AudioBuffer | null): void {
    if (this.disposed || this.held.length > 0) return;
    if (begin) this.held.push(this.start(begin, this.effectGain, {}));
    if (loop) this.held.push(this.start(loop, this.effectGain, { loop: true, delay: begin?.duration ?? 0 }));
  }

  /** Ends what `hold` began. */
  release(end: AudioBuffer | null): void {
    if (this.held.length === 0) return;
    for (const voice of this.held) this.stop(voice, end ? HELD_CUT : HELD_FADE);
    this.held = [];
    if (end) this.play(end);
  }

  /** One file for listening, in place of the one before. */
  listen(buffer: AudioBuffer, loop: boolean, onEnd: () => void): void {
    this.stopListening();
    if (this.disposed) return;
    const voice = this.start(buffer, this.effectGain, { loop });
    this.single = voice;
    voice.source.addEventListener('ended', () => {
      if (this.single !== voice) return;
      this.single = null;
      onEnd();
    });
  }

  stopListening(): void {
    const voice = this.single;
    this.single = null;
    if (voice) this.stop(voice, 0.02);
  }

  dispose(): void {
    if (this.disposed) return;
    this.stopHum(0);
    this.release(null);
    this.stopListening();
    this.disposed = true;
    this.humGain.disconnect();
    this.effectGain.disconnect();
    this.outputNode.disconnect();
  }

  private start(buffer: AudioBuffer, to: GainNode, { loop = false, delay = 0 }: { loop?: boolean; delay?: number }): Voice {
    const gain = this.context.createGain();
    gain.connect(to);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(gain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(this.context.currentTime + delay);
    return { source, gain };
  }

  private stop({ source, gain }: Voice, fade: number): void {
    const now = this.context.currentTime;
    if (fade > 0) {
      gain.gain.setValueAtTime(1, now);
      gain.gain.linearRampToValueAtTime(0, now + fade);
    }
    source.stop(now + fade);
  }
}
