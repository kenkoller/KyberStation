// Each style's own sliders at both ends, and White-hot clashes, for compile-check and preview-check.
const red = { r: 255, g: 20, b: 0 };
const stops = [
  { position: 0, color: { r: 255, g: 0, b: 0 } },
  { position: 0.3, color: { r: 0, g: 255, b: 0 } },
  { position: 1, color: { r: 0, g: 0, b: 255 } },
];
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
  'white-hot clash': { style: 'stable', clashColor: red, unstableKylo: true },
};
