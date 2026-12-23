import type { BladeStyle, RGB, StyleContext } from '../types.js';

export abstract class BaseStyle implements BladeStyle {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly description: string;
  abstract getColor(position: number, time: number, context: StyleContext): RGB;
}

/** A style with state that moves on once per frame, not once per LED. */
export abstract class FrameStyle extends BaseStyle {
  private lastMs = -1;

  getColor(position: number, timeMs: number, context: StyleContext): RGB {
    if (timeMs !== this.lastMs) {
      const seconds = this.lastMs < 0 ? 0 : (timeMs - this.lastMs) / 1000;
      this.lastMs = timeMs;
      this.step(Math.max(0, Math.min(0.1, seconds)), context);
    }
    return this.shade(position, context);
  }

  protected abstract step(seconds: number, context: StyleContext): void;
  protected abstract shade(position: number, context: StyleContext): RGB;
}
