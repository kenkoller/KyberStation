import type { BladeConfig, RGB } from '@kyberstation/engine';

// ─── Hue-spread utilities (pure) ────────────────────────────────────────

/**
 * Bucket a color into one of 7 slots (6 hue wheel sectors + 1 achromatic)
 * so the spread algorithm can walk them round-robin. Deterministic — no
 * hydration mismatch. Achromatic = d<25 OR near-white (both channels
 * saturated high).
 */
export function hueBucket(rgb: RGB): number {
  const { r, g, b } = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 25 || (max > 230 && min > 200)) return 6; // white / near-achromatic
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
  else if (max === g) h = ((b - r) / d + 2);
  else h = ((r - g) / d + 4);
  return Math.floor(h) % 6; // 0..5
}

/**
 * Round-robin walk over hue buckets so adjacent items in the output rarely
 * share a color. Deterministic.
 */
export function spreadByHue<T extends { config: BladeConfig }>(items: T[]): T[] {
  const buckets: T[][] = [[], [], [], [], [], [], []];
  for (const item of items) {
    buckets[hueBucket(item.config.baseColor)].push(item);
  }
  const out: T[] = [];
  let remaining = items.length;
  let bi = 0;
  while (remaining > 0) {
    const bucket = buckets[bi];
    if (bucket.length > 0) {
      out.push(bucket.shift()!);
      remaining--;
    }
    bi = (bi + 1) % buckets.length;
  }
  return out;
}

/**
 * Zip two hue-spread pools into a single pool that alternates between
 * them while preserving within-pool hue spread. Used on the landing page
 * to intermingle canonical characters with creative styles so both pools
 * appear evenly throughout each marquee row.
 */
export function zipHueSpread<T extends { config: BladeConfig }>(
  a: T[],
  b: T[],
): T[] {
  const spreadA = spreadByHue(a);
  const spreadB = spreadByHue(b);
  const out: T[] = [];
  const max = Math.max(spreadA.length, spreadB.length);
  for (let i = 0; i < max; i++) {
    if (i < spreadA.length) out.push(spreadA[i]);
    if (i < spreadB.length) out.push(spreadB[i]);
  }
  return out;
}
