import type { BladeConfig, BladeSegment } from './types.js';

/** How much of the blade a design uses, 0.2-1. Codegen's `litPartOf` is the same. */
export function litPartOf(config: Pick<BladeConfig, 'litPart'>): number {
  const part = config.litPart;
  if (typeof part !== 'number' || !Number.isFinite(part) || part >= 0.995) return 1;
  return Math.max(0.2, part);
}

/** The part of one of the saber's blades. Side blades are short already and light up fully. */
export function litPartOfSegment(config: Pick<BladeConfig, 'litPart'>, segment: BladeSegment): number {
  return segment.role === 'main-blade' || segment.role === 'secondary-blade' ? litPartOf(config) : 1;
}

/** How long after the main blade the others light up, in ms. Codegen's `otherBladesDelay` is the same. */
export function otherBladesDelay(config: Pick<BladeConfig, 'ignitionMs' | 'otherBlades'>): number {
  const { delayMs, afterMain } = config.otherBlades ?? {};
  const ms = afterMain ? config.ignitionMs : delayMs;
  return typeof ms === 'number' && Number.isFinite(ms) ? Math.round(Math.max(0, Math.min(5000, ms))) : 0;
}
