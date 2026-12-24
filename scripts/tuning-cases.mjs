// The Advanced sliders, for compile-check and preview-check.
const red = { r: 255, g: 20, b: 0 };
export const TUNING_CASES = {
  noise: { noiseIntensity: 70, noiseScale: 30, noiseSpeed: 40, noiseOctaves: 4 },
  turbulence: { noiseIntensity: 70, noiseTurbulence: 80 },
  'wave to tip': { colorBrightnessWave: 80, spatialWaveSpeed: 40 },
  'wave to hilt': { colorBrightnessWave: 80, spatialDirection: 'tip-to-hilt', spatialPhase: 120 },
  'wave center out': { colorBrightnessWave: 80, spatialDirection: 'center-out', spatialSpread: 20 },
  'wave edges in': { colorBrightnessWave: 80, spatialDirection: 'edges-in', spatialPhase: 180 },
  flicker: { colorFlickerRate: 60, colorFlickerDepth: 80 },
  'saturation pulse': { colorSaturationPulse: 90 },
  'hue shift': { colorHueShiftSpeed: 100 },
  'hue shift and twist': { colorHueShiftSpeed: 50, motionTwistResponse: 100 },
  tilt: { motionAngleInfluence: 90 },
  'smooth swing': { motionSwingBrighten: 80, motionSwingColorShift: red, motionSwingSensitivity: 80, motionSmoothing: 70 },
  'tip and emitter': { tipColor: red, tipLength: 30, tipFade: 60, emitterFlare: 80, emitterFlareWidth: 20 },
  'blend even': { blendSecondaryStyle: 'gradient', blendSecondaryAmount: 60 },
  'blend toward tip': { blendSecondaryStyle: 'aurora', blendSecondaryAmount: 100, blendMaskType: 'gradient' },
  'blend noise': { blendSecondaryStyle: 'prism', blendSecondaryAmount: 80, blendMaskType: 'noise' },
  'blend wave': { blendSecondaryStyle: 'fire', blendSecondaryAmount: 100, blendMaskType: 'wave' },
};
TUNING_CASES.everything = Object.assign({}, ...Object.values(TUNING_CASES));
