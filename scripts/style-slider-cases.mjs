// Each style's own sliders at both ends, and White-hot clashes, for compile-check and preview-check.
const red = { r: 255, g: 20, b: 0 };
const stops = [
  { position: 0, color: { r: 255, g: 0, b: 0 } },
  { position: 0.3, color: { r: 0, g: 255, b: 0 } },
  { position: 1, color: { r: 0, g: 0, b: 255 } },
];
// 48 by 32: hue runs left to right, and it gets darker toward the bottom.
const picture = {
  style: 'imageScroll',
  imageWidth: 48,
  imageHeight: 32,
  imageData: Array.from({ length: 48 * 32 * 3 }, (_, i) => {
    const [x, y] = [Math.floor(i / 3) % 48, Math.floor(i / 3 / 48)];
    return Math.round(255 * ((y + 1) / 32) * Math.max(0, Math.sin((x / 48 + (i % 3) / 3) * 2 * Math.PI)));
  }),
};
export const STYLE_SLIDER_CASES = {
  'fire low': { style: 'fire', fireSize: 0, sparkRate: 0, heatSpread: 0 },
  'fire high': { style: 'fire', fireSize: 1, sparkRate: 1, heatSpread: 1 },
  'plasma slow': { style: 'plasma', phaseSpeed: 0.2 },
  'plasma fast': { style: 'plasma', phaseSpeed: 3 },
  'gradient scroll': { style: 'gradient', gradientEnd: red, gradientSpeed: 1 },
  'gradient scroll stops': { style: 'gradient', gradientStops: stops, gradientSpeed: 3 },
  'pulse deep': { style: 'pulse', pulseSpeed: 0.5, pulseMinBright: 0 },
  'pulse fast': { style: 'pulse', pulseSpeed: 5, pulseMinBright: 0.5 },
  'unstable calm': { style: 'unstable', flicker: 0 },
  'unstable wild': { style: 'unstable', flicker: 1 },
  'charge flat': { style: 'bladeCharge', chargeBoost: 0 },
  'charge pooled': { style: 'bladeCharge', chargeBoost: 1, chargeExponent: 3 },
  picture,
  'picture once from both sides': { ...picture, scrollSpeed: 24, scrollRepeatMode: 'once', scrollDirection: 'bidirectional' },
  'picture there and back': { ...picture, scrollSpeed: 48, scrollRepeatMode: 'pingpong', scrollDirection: 'right-to-left' },
  'white-hot clash': { style: 'stable', clashColor: red, unstableKylo: true },
};
