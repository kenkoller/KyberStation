// Small color helpers for the blade views.

/** Clamp `v` into `[lo, hi]`. */
export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Linear lerp from `channel` toward 255 by `t` ∈ [0,1].
 *
 * Used by the Angle View cross-section. The blade body uses `light.ts`.
 */
export function lerpToWhite(channel: number, t: number): number {
  return channel + (255 - channel) * t;
}

/**
 * Boost saturation of an RGB color by `amount`. Output channels stay
 * clamped to `[0, 255]`. Used for the light a blade casts on the hilt and
 * background.
 */
export function saturateRGB(
  r: number,
  g: number,
  b: number,
  amount: number,
): [number, number, number] {
  const gray = 0.299 * r + 0.587 * g + 0.114 * b;
  return [
    clamp(gray + (r - gray) * (1 + amount), 0, 255),
    clamp(gray + (g - gray) * (1 + amount), 0, 255),
    clamp(gray + (b - gray) * (1 + amount), 0, 255),
  ];
}
