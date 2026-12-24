// Between the numbers a screen takes (sRGB) and light, which is what adds up.

/** sRGB 8-bit integer → linear 0..1. IEC 61966-2-1 sRGB EOTF. */
export function srgbToLinear(c8: number): number {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Linear 0..1 → sRGB 8-bit integer. Inverse of srgbToLinear. */
export function linearToSrgb(lin: number): number {
  const l = lin < 0 ? 0 : lin > 1 ? 1 : lin;
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
  const n = Math.round(c * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}
