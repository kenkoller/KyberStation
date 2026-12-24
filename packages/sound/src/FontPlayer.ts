/**
 * Minimal sound font player for KyberStation.
 *
 * Manages hum loop playback and one-shot sound effects, providing an output
 * GainNode that the AudioFilterChain can connect to.
 */
export class FontPlayer {
  private context: AudioContext;
  private outputNode: GainNode;
  private humSource: AudioBufferSourceNode | null = null;
  private humGain: GainNode;
  private effectGain: GainNode;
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

  /** Get the output node to connect to the filter chain or destination */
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

  /** Load an audio file from a URL into an AudioBuffer */
  async loadBuffer(url: string): Promise<AudioBuffer> {
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    return this.context.decodeAudioData(arrayBuffer);
  }

  /**
   * Start playing a hum loop. Stops any existing hum first.
   * The hum loops indefinitely until stopHum() is called.
   */
  playHum(buffer: AudioBuffer): void {
    if (this.disposed) return;

    this.stopHum();

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.humGain);
    source.start();
    this.humSource = source;
  }

  /** Stop the current hum loop if one is playing */
  stopHum(): void {
    if (this.humSource) {
      try {
        this.humSource.stop();
      } catch {
        // Already stopped
      }
      this.humSource.disconnect();
      this.humSource = null;
    }
  }

  /**
   * Play a one-shot sound effect (clash, blast, swing, etc.).
   * The buffer plays once and auto-cleans up on completion.
   */
  playOneShot(buffer: AudioBuffer): void {
    if (this.disposed) return;

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.effectGain);

    source.onended = () => {
      source.disconnect();
    };

    source.start();
  }

  /** Clean up all resources */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopHum();
    this.humGain.disconnect();
    this.effectGain.disconnect();
    this.outputNode.disconnect();
  }
}
