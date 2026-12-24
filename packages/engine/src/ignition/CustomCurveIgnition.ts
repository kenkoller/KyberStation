import { createEasingFunction } from '../easing.js';
import type { EasingFunction, IgnitionContext } from '../types.js';
import { BaseIgnition } from './BaseIgnition.js';

/** What the curve starts as. Codegen's DEFAULT_CURVE. */
const DEFAULT_CURVE = [0.25, 0.1, 0.25, 1];

/**
 * The standard wipe at a pace the user draws: `ignitionCurve` or
 * `retractionCurve`, a cubic Bézier of the way done over time.
 */
export class CustomCurveIgnition extends BaseIgnition {
  readonly id = 'custom-curve';
  readonly name = 'Custom Curve';
  private points: readonly number[] = [];
  private pace: EasingFunction = (x) => x;

  constructor(private readonly retracts: boolean) {
    super();
    this.follow(undefined);
  }

  private follow(curve: unknown): void {
    const points = Array.isArray(curve) && curve.length === 4 && curve.every(Number.isFinite) ? (curve as number[]) : DEFAULT_CURVE;
    if (points.every((x, i) => x === this.points[i])) return;
    this.points = [...points];
    const [x1, y1, x2, y2] = points.map((x) => Math.max(0, Math.min(1, x))) as [number, number, number, number];
    this.pace = createEasingFunction({ type: 'cubic-bezier', controlPoints: [x1, y1, x2, y2] });
  }

  getMask(position: number, progress: number, context?: IgnitionContext): number {
    this.follow(this.retracts ? context?.config?.retractionCurve : context?.config?.ignitionCurve);
    return position <= (this.retracts ? 1 - this.pace(1 - progress) : this.pace(progress)) ? 1 : 0;
  }
}
