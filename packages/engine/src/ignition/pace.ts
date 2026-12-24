import { createEasingFunction } from '../easing.js';
import type { EasingConfig, EasingFunction } from '../types.js';
import { IGNITION_CODE, PACED_CODE, RETRACTION_CODE } from './transitionCode.js';

// Which ignitions and retractions can run at another pace. The exported code
// decides (`takesPace` in codegen, which this package can't import); codegen's
// pace test compares the two for every id.

/** Made of several parts, each with its own time. */
const OWN_PACE = new Set([
  'stutter', 'pulse-wave', 'flash-fill', 'crackle', 'hyperspace', 'flickerOut',
  ...Object.keys({ ...IGNITION_CODE, ...RETRACTION_CODE }).filter((id) => !PACED_CODE.has(id)),
]);
/** Only their time can be bent, so they can't go back. */
const CANT_BOUNCE = new Set(['spark', 'swing', 'glitch', ...PACED_CODE]);

/** The pace to draw an ignition or retraction at, or null for an even one. */
export function paceFor(id: string, easing: EasingConfig | undefined): EasingFunction | null {
  if (!easing || id === 'custom-curve' || OWN_PACE.has(id)) return null;
  if (easing.type === 'preset' && (easing.name === 'linear' || (easing.name === 'bounce' && CANT_BOUNCE.has(id)))) return null;
  const pace = createEasingFunction(easing);
  return [0.25, 0.5, 0.75].every((x) => Math.abs(pace(x) - x) < 0.005) ? null : pace;
}
