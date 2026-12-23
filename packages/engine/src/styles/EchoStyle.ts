import { FrameStyle } from './BaseStyle.js';
import { blend, brighten, Grain, humFlicker, scaleColor, WHITE } from './shapes.js';
import type { RGB, StyleContext } from '../types.js';

/** The preview has no sound files, so every clash sound is this long. */
const SOUND_MS = 500;
const FADE_MS = 150;

/** Rings like a bell: the shimmer lasts as long as the clash sound. */
export class EchoStyle extends FrameStyle {
  readonly id = 'echo';
  readonly name = 'Echo';
  readonly description = 'A clash makes the blade shimmer for exactly as long as its sound lasts.';

  private since = Infinity;
  private flicker = 0;
  private loudness = 0;
  private held = 0;
  private readonly grain = new Grain(0.78);

  protected step(seconds: number, context: StyleContext): void {
    this.since = this.clashed ? 0 : this.since + seconds * 1000;
    this.flicker = 0.4 * humFlicker(context);
    const sound = Math.max(0, 2 * Math.random() - 1) * (0.183 + 0.366 * context.soundLevel);
    this.held += seconds;
    if (this.held > 0.06) this.loudness -= 2.75 * seconds;
    if (sound > this.loudness) [this.loudness, this.held] = [sound, 0];
    this.grain.roll();
  }

  protected shade(position: number, context: StyleContext): RGB {
    const { baseColor } = context.config;
    const base = scaleColor(baseColor, 0.6 * (1 - this.flicker));
    if (this.since > SOUND_MS + FADE_MS) return base;
    const shimmer = (context.config.gradientEnd as RGB | undefined) ?? brighten(baseColor, 0.35);
    const left = Math.min(1, (SOUND_MS + FADE_MS - this.since) / FADE_MS);
    return blend(base, blend(shimmer, WHITE, this.grain.at(position)), left * (0.671 + 0.329 * this.loudness));
  }
}
