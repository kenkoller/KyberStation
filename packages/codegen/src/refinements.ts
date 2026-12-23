// ─── Fine tuning for any style ───
//
// The Advanced sliders. Each one adds a ProffieOS layer or function to
// whatever style is chosen, so the preview (which runs this code) and the
// saber follow it together. A slider at rest adds nothing: no code, no flash.
// A slider with a route takes its value from `routes.ts` instead.

import type { BladeConfig } from './ASTBuilder.js';
import { FULL, int, part, t } from './motionStyles.js';
import { dial, isOn, live } from './routes.js';
import type { StyleNode } from './types.js';

/** A 0-100 slider as 0-1. Anything that is not a number is a slider at rest. */
function amount(value: unknown): number {
  return typeof value === 'number' && value > 0 ? Math.min(1, value / 100) : 0;
}

function setting(value: unknown, whenUnset: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : whenUnset;
}

const upTo = (f: StyleNode, strength: StyleNode) => t('Scale', f, int(0), strength);
const shade = (f: StyleNode, strength: StyleNode) => t('AlphaL', 'Black', upTo(f, strength));

/** How strong a 0-100 slider makes something, `most` at 100. Follows its route. */
const strength = (config: BladeConfig, key: string, most: number) =>
  dial(config, key, (v) => amount(v) * most * FULL);

/** The strongest any shading gets, so a blade never goes fully dark. */
const DEEPEST = 0.85;

// ─── The style itself: a second style mixed in, and its hue ───

function mixAmount(config: BladeConfig, k: StyleNode): StyleNode {
  switch (config.blendMaskType) {
    case 'gradient': // none at the hilt, full at the tip
      return upTo(t('SmoothStep', part(0.5), part(1)), k);
    case 'noise':
      return upTo(t('BrownNoiseF', int(6000)), k);
    case 'wave': // a patch that wanders up and down the blade
      return upTo(t('Bump', t('Sin', int(12)), part(0.6)), k);
    default:
      return k;
  }
}

export function refineBase(config: BladeConfig, buildStyle: (config: BladeConfig) => StyleNode): StyleNode {
  let style = buildStyle(config);

  const second = config.blendSecondaryStyle;
  if (isOn(config, 'blendSecondaryAmount') && typeof second === 'string' && second !== '' && second !== config.style) {
    style = t('Mix', mixAmount(config, strength(config, 'blendSecondaryAmount', 1)), style, buildStyle({ ...config, style: second }));
  }

  // 32768 is once around the color wheel.
  const turns: StyleNode[] = [];
  const rpm = (speed: number) => Math.round(speed * 0.3);
  if (live(config, 'colorHueShiftSpeed') || rpm(setting(config.colorHueShiftSpeed, 0)) > 0) {
    turns.push(t('Saw', dial(config, 'colorHueShiftSpeed', rpm)));
  }
  if (isOn(config, 'motionTwistResponse')) {
    turns.push(upTo(t('TwistAngle', 2), strength(config, 'motionTwistResponse', 0.5)));
  }
  if (turns.length > 0) {
    style = t('RotateColorsX', turns.length > 1 ? t('Sum', ...turns) : turns[0]!, style);
  }
  return style;
}

// ─── Shading over the style ───

/** Patches of shade that drift along the blade at speeds that never line up. */
function noiseLayer(config: BladeConfig): StyleNode | null {
  if (!isOn(config, 'noiseIntensity')) return null;
  const turbulent = live(config, 'noiseTurbulence');
  const turbulence = amount(config.noiseTurbulence);
  const detail = live(config, 'noiseOctaves')
    ? 6
    : Math.max(1, Math.min(6, Math.round(setting(config.noiseOctaves, 2))));
  const patches = Array.from({ length: detail + 1 }, (_, i) => {
    const speed = (k: number) =>
      dial(config, 'noiseSpeed', (v) => Math.max(1, Math.max(1, (1 + v * 0.3) * (1 + i * 0.37)) * k));
    // Turbulence makes each patch speed up and slow down at random.
    const wander = (slowest: StyleNode, fastest: StyleNode) => t('Scale', t('SlowNoise', int(400)), slowest, fastest);
    const turnsPerMinute = turbulent
      ? wander(t('Scale', turbulent, speed(1), int(1)), t('Scale', turbulent, speed(1), speed(3)))
      : turbulence > 0
        ? wander(speed(1 - turbulence), speed(1 + 2 * turbulence))
        : speed(1);
    // Each has its own stretch of the blade; finer ones are narrower.
    const from = i % 2 === 0 ? 0 : 1;
    const patch = t(
      'Bump',
      t('Sin', turnsPerMinute, part(Math.abs(from - 0.12 * i)), part(Math.abs(1 - from - 0.07 * i))),
      dial(config, 'noiseScale', (v) => ((0.12 + 0.6 * (v / 100)) / (1 + i * 0.45)) * FULL),
    );
    // With a route on the detail, finer patches come and go.
    const finer = i > 1 ? live(config, 'noiseOctaves') : null;
    return finer ? t('Mult', patch, t('IsGreaterThan', finer, part((i - 1.5) / 5))) : patch;
  });
  return shade(t('LayerFunctions', ...patches), strength(config, 'noiseIntensity', DEEPEST));
}

/** Bands of shade that travel along the blade. */
function waveLayer(config: BladeConfig): StyleNode | null {
  if (!isOn(config, 'colorBrightnessWave')) return null;
  const width = (v: number) => 0.1 + 0.8 * (v / 100);
  /** A place that depends on how wide the bands are. */
  const place = (f: (width: number) => number) => dial(config, 'spatialSpread', (v) => f(width(v)) * FULL);
  const speed = () => dial(config, 'spatialWaveSpeed', (v) => Math.max(1, Math.round(v)));

  // Starts and ends just off the blade, so a band never pops in or out.
  const before = (w: number) => -w / 2;
  const after = (w: number) => 1 + w / 2;
  const middle = () => 0.5;
  const paths: Array<[(w: number) => number, (w: number) => number]> =
    config.spatialDirection === 'tip-to-hilt' ? [[after, before]]
    : config.spatialDirection === 'center-out' ? [[middle, after], [middle, before]]
    : config.spatialDirection === 'edges-in' ? [[after, middle], [before, middle]]
    : [[before, after]];

  const phase = (((setting(config.spatialPhase, 0) % 360) + 360) % 360) / 360;
  const shifted = live(config, 'spatialPhase');
  const first = ([a, b]: (typeof paths)[number]) => t('Saw', speed(), place(a), place(b));
  /** The same path, ahead of the first band by the phase. */
  const second = ([a, b]: (typeof paths)[number]) => {
    const length = (k: number) => place((w) => Math.abs(b(w) - a(w)) * k);
    const ahead = shifted ? t('Scale', shifted, int(0), length(1)) : length(phase);
    const gone = t('ModF', t('Sum', t('Saw', speed(), int(0), length(1)), ahead), length(1));
    return b(1) > a(1) ? t('Sum', place(a), gone) : t('Subtract', place(a), gone);
  };
  const bands = [...paths.map(first), ...(shifted || phase > 0 ? paths.map(second) : [])]
    .map((position) => t('Bump', position, place((w) => w)));
  return shade(bands.length > 1 ? t('LayerFunctions', ...bands) : bands[0]!, strength(config, 'colorBrightnessWave', DEEPEST));
}

function flickerLayer(config: BladeConfig): StyleNode | null {
  if (!isOn(config, 'colorFlickerRate')) return null;
  if (!live(config, 'colorFlickerDepth') && !(setting(config.colorFlickerDepth, 30) > 0)) return null;
  const depth = strength(config, 'colorFlickerDepth', DEEPEST);
  const rate = live(config, 'colorFlickerRate');
  return shade(
    t('SlowNoise', dial(config, 'colorFlickerRate', (v) => 100 + 2400 * amount(v))),
    // No flicker while a route has the rate at 0.
    rate ? t('Scale', t('IsGreaterThan', rate, part(0.01)), int(0), depth) : depth,
  );
}

/** Layers right above the style, below swings and effects. */
export function shadingLayers(config: BladeConfig): StyleNode[] {
  return [
    noiseLayer(config),
    waveLayer(config),
    flickerLayer(config),
    isOn(config, 'colorSaturationPulse')
      ? t('AlphaL', 'White', upTo(t('Sin', int(15)), strength(config, 'colorSaturationPulse', 0.7)))
      : null,
    // Brightest pointing up, dimmest pointing down.
    isOn(config, 'motionAngleInfluence')
      ? t('AlphaL', 'Black', t('Scale', t('BladeAngle', 0, FULL), strength(config, 'motionAngleInfluence', DEEPEST), int(0)))
      : null,
  ].filter((layer): layer is StyleNode => layer !== null);
}

// ─── The two ends ───

export function endLayers(config: BladeConfig): StyleNode[] {
  const layers: StyleNode[] = [];
  const length = Math.min(0.5, setting(config.tipLength, 10) / 100);
  const longer = live(config, 'tipLength');
  if (config.tipColor && (longer || length > 0)) {
    const start = dial(config, 'tipLength', (v) => (1 - Math.min(0.5, v / 100)) * FULL);
    // As wide as the fade says, up to twice the tip.
    const widest = (long: number) =>
      dial(config, 'tipFade', (v) => Math.max(0.01, Math.min(1, Math.max(0, v / 100)) * long * 2) * FULL);
    const fade = longer ? t('Scale', longer, int(FULL * 0.01), widest(0.5)) : widest(length);
    layers.push(t('AlphaL', config.tipColor, t('SmoothStep', start, fade)));
  }
  if (isOn(config, 'emitterFlare')) {
    const width = (k: number) =>
      dial(config, 'emitterFlareWidth', (v) => Math.max(0.02, Math.min(0.5, v / 100)) * k * FULL);
    layers.push(t('AlphaL', 'White', upTo(t('SmoothStep', width(1), width(-2)), strength(config, 'emitterFlare', 0.8))));
  }
  return layers;
}

// ─── Swings ───

/**
 * How far a swing has gone, 0 to full. Sensitivity 50 is full at 400°/s; more
 * sensitive reacts to gentler swings. Smoothing lets it fade instead of stop.
 */
export function swingAmount(config: BladeConfig): StyleNode {
  const swing = swingSpeed(config);
  const smoothing = live(config, 'motionSmoothing');
  if (smoothing) {
    // Speed is per second: half of 32768 over the slider, so 0 drops at once.
    const speed = t('Divide', int((FULL * FULL) / 2), t('Sum', smoothing, int(1)));
    return t('HoldPeakF', swing, t('Scale', smoothing, int(0), int(150)), speed);
  }
  const smooth = amount(config.motionSmoothing);
  if (smooth === 0) return swing;
  // Speed is per second: at 100 a full swing takes two seconds to fade.
  return t('HoldPeakF', swing, int(150 * smooth), int(FULL / (2 * smooth)));
}

function swingSpeed(config: BladeConfig): StyleNode {
  const sensitivity = live(config, 'motionSwingSensitivity');
  if (sensitivity) {
    // Two straight lines that meet in the middle, as below.
    const [gentle, eager] = [t('Scale', sensitivity, int(800), int(0)), t('Scale', sensitivity, int(700), int(100))];
    return t('SwingSpeedX', t('Scale', t('IsLessThan', sensitivity, part(0.5)), eager, gentle));
  }
  const s = Math.max(0, Math.min(100, setting(config.motionSwingSensitivity, 50)));
  return t('SwingSpeed', s <= 50 ? 400 + (50 - s) * 8 : 400 - (s - 50) * 6);
}

/** True when any slider here adds something to the design. */
export function hasFineTuning(config: BladeConfig): boolean {
  const probe: StyleNode = t('Int', 0);
  return refineBase(config, () => probe) !== probe || shadingLayers(config).length > 0 || endLayers(config).length > 0;
}
