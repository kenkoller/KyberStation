// ─── What each slider in Advanced does, in one place ───
//
// Quick Controls, Blade Style and the reference on /docs all read from here.
// A new slider without a text doesn't compile, and tests/controlHelp.test.tsx
// checks `whatItNeeds` against the exported code.

import { describeRoutes, whatRouteNeeds, type BladeConfig } from '@kyberstation/codegen';

export const SLIDER_HELP = {
  shimmer: 'Small, uneven changes in brightness, so the blade looks alive instead of flat. Stable, Unstable, Rotoscope, Gradient, Prism and Painted use it.',

  noiseIntensity: 'Dark patches that drift along the blade like smoke. This sets how dark they get; the other Noise sliders shape them.',
  noiseScale: 'The size of the patches: low for fine ones, high for big clouds.',
  noiseSpeed: 'How fast the patches drift. Low looks like smoke, high makes a restless blade.',
  noiseOctaves: 'More, finer patches between the big ones. Each step makes the exported style a little bigger.',
  noiseTurbulence: 'Patches speed up and slow down at random, so the movement never looks regular.',

  motionSwingBrighten: 'The blade gets brighter while you swing. Held still, it looks the same as before.',
  motionSwingColorShift: 'The blade turns to this color while you swing, and back when you stop. Pick one to turn it on.',
  motionSwingSensitivity: 'How hard you have to swing for Swing Brighten and Swing Color. Low needs a real swing, high answers to a gentle one.',
  motionSmoothing: 'How slowly Swing Brighten and Swing Color fade after a swing. At 0 they stop when you do, at 100 they take two seconds.',
  motionAngleInfluence: 'The blade gets dimmer as you lower it: brightest pointing up, darkest pointing down.',
  motionTwistResponse: 'Twisting the hilt turns the color around the color wheel. White has no hue, so it stays white.',

  colorHueShiftSpeed: 'Runs the blade through all the colors of the rainbow, up to 30 times a minute. White has no hue, so it stays white.',
  colorSaturationPulse: 'The color pales and comes back 15 times a minute, like slow breathing. This sets how pale it gets.',
  colorBrightnessWave: 'Bands of shade that travel along the blade. This sets how dark they get. Their speed, width and direction are under Spatial Pattern.',
  colorFlickerRate: 'The whole blade dims at random, like a bad connection. This sets how often.',
  colorFlickerDepth: 'How dark the blade gets each time Flicker Rate dims it.',

  spatialWaveFrequency: 'How many waves fit on the blade. Only the styles Moiré and Vortex use it.',
  spatialWaveSpeed: 'How fast the bands of Brightness Wave travel. The style Moiré uses it for its own waves.',
  spatialDirection: 'Where the bands of Brightness Wave travel: to the tip, to the hilt, or between the center and the ends.',
  spatialSpread: 'How wide a band of Brightness Wave is.',
  spatialPhase: 'Adds a second band behind the first one of Brightness Wave. At 180° they are evenly spaced, at 0 there is only one.',

  blendSecondaryStyle: 'Another style mixed into yours, for example Fire inside Aurora. Your export holds both, so it takes about twice the space.',
  blendSecondaryAmount: 'How much of the second style shows. At 100% you no longer see the first.',
  blendMaskType: 'Where the second style shows: everywhere, more toward the tip, in random specks, or in a patch that wanders along the blade.',

  tipColor: 'Gives the tip a color of its own. Pick one to turn it on. Reset group takes it away again.',
  tipLength: 'How much of the blade the tip color covers, up to half.',
  tipFade: 'How softly the tip color runs into the rest. 0 is a hard edge.',
  emitterFlare: 'A white glow where the blade leaves the hilt. This sets how bright it is.',
  emitterFlareWidth: 'How far the white glow reaches up the blade.',
} as const;

export type SliderKey = keyof typeof SLIDER_HELP;

const SHIMMERS = new Set(['stable', 'unstable', 'rotoscope', 'gradient', 'prism', 'painted']);
const COUNTS_WAVES = new Set(['moire', 'vortex']);

const isRouted = (config: BladeConfig, key: SliderKey) => describeRoutes(config).some((r) => r.target === key && r.live);
const isOn = (config: BladeConfig, key: SliderKey) => Number(config[key]) > 0 || isRouted(config, key);

/** Why a slider changes nothing right now, or null when it does. */
export function whatItNeeds(config: BladeConfig, key: SliderKey): string | null {
  const second = typeof config.blendSecondaryStyle === 'string' ? config.blendSecondaryStyle : '';
  const mixed = isOn(config, 'blendSecondaryAmount') ? [config.style, second] : [config.style];
  switch (key) {
    case 'shimmer':
      return SHIMMERS.has(config.style) || isRouted(config, 'shimmer')
        ? null
        : 'Your blade style doesn’t use Shimmer. Noise does something similar on every style.';
    case 'spatialWaveFrequency':
      return mixed.some((style) => COUNTS_WAVES.has(style)) ? null : 'Your blade style doesn’t use it. Moiré and Vortex do.';
    case 'spatialWaveSpeed':
      return mixed.includes('moire') ? null : whatRouteNeeds(config, key);
    case 'spatialDirection':
      return whatRouteNeeds(config, 'spatialSpread');
    case 'blendSecondaryStyle':
      return isOn(config, 'blendSecondaryAmount') ? null : 'Turn up Mix Amount to see it.';
    case 'blendMaskType':
      return isOn(config, 'blendSecondaryAmount')
        ? whatRouteNeeds(config, 'blendSecondaryAmount')
        : 'Pick a second style and turn up Mix Amount first.';
    default:
      return whatRouteNeeds(config, key);
  }
}
