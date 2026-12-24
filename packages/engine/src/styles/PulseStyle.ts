import { BaseStyle } from './BaseStyle.js';
import type { RGB, StyleContext } from '../types.js';

export class PulseStyle extends BaseStyle {
  readonly id = 'pulse';
  readonly name = 'Pulse';
  readonly description = 'The whole blade swells toward white and back.';

  getColor(_position: number, timeMs: number, context: StyleContext): RGB {
    const base = context.config.baseColor;
    const t = timeMs / 1000;

    const pulseSpeed = (context.config.pulseSpeed as number | undefined) ?? 1;
    const pulseMinBright = (context.config.pulseMinBright as number | undefined) ?? 1;

    // One pulse every 3 s at speed 1, up to 24% white, as in the export.
    const wave = Math.sin((t * pulseSpeed * 2 * Math.PI) / 3) * 0.5 + 0.5;
    const channel = (c: number) => {
      const low = c * pulseMinBright;
      return low + wave * (c + (255 - c) * 0.24 - low);
    };

    return { r: channel(base.r), g: channel(base.g), b: channel(base.b) };
  }
}
