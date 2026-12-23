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
  private counts: readonly [clashes: number, blasts: number] | null = null;
  /** Whether a clash or a blast came in since the last frame. */
  protected clashed = false;
  protected blasted = false;

  getColor(position: number, timeMs: number, context: StyleContext): RGB {
    if (timeMs !== this.lastMs) {
      const seconds = this.lastMs < 0 ? 0 : (timeMs - this.lastMs) / 1000;
      this.lastMs = timeMs;
      const counts = [context.clashCount ?? 0, context.blastCount ?? 0] as const;
      this.clashed = this.counts !== null && counts[0] > this.counts[0];
      this.blasted = this.counts !== null && counts[1] > this.counts[1];
      this.counts = counts;
      this.step(Math.max(0, Math.min(0.1, seconds)), context);
    }
    return this.shade(position, context);
  }

  protected abstract step(seconds: number, context: StyleContext): void;
  protected abstract shade(position: number, context: StyleContext): RGB;
}
