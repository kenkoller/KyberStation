// ─── Fine tuning for any style ───
//
// The Advanced sliders. Each one adds a ProffieOS layer or function to
// whatever style is chosen, so the preview (which runs this code) and the
// saber follow it together. A slider at rest adds nothing: no code, no flash.

import type { BladeConfig } from './ASTBuilder.js';
import { FULL, int, part, t } from './motionStyles.js';
import type { StyleNode } from './types.js';

/** A 0-100 slider as 0-1. Anything that is not a number is a slider at rest. */
function amount(value: unknown): number {
  return typeof value === 'number' && value > 0 ? Math.min(1, value / 100) : 0;
}

function setting(value: unknown, whenUnset: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : whenUnset;
}

const upTo = (f: StyleNode, k: number) => t('Scale', f, int(0), part(k));
const shade = (f: StyleNode, k: number) => t('AlphaL', 'Black', upTo(f, k));

/** The strongest any shading gets, so a blade never goes fully dark. */
const DEEPEST = 0.85;

// ─── The style itself: a second style mixed in, and its hue ───

function mixAmount(config: BladeConfig, k: number): StyleNode {
  switch (config.blendMaskType) {
    case 'gradient': // none at the hilt, full at the tip
      return upTo(t('SmoothStep', part(0.5), part(1)), k);
    case 'noise':
      return upTo(t('BrownNoiseF', int(6000)), k);
    case 'wave': // a patch that wanders up and down the blade
      return upTo(t('Bump', t('Sin', int(12)), part(0.6)), k);
    default:
      return part(k);
  }
}

export function refineBase(config: BladeConfig, buildStyle: (config: BladeConfig) => StyleNode): StyleNode {
  let style = buildStyle(config);

  const blend = amount(config.blendSecondaryAmount);
  const second = config.blendSecondaryStyle;
  if (blend > 0 && typeof second === 'string' && second !== '' && second !== config.style) {
    style = t('Mix', mixAmount(config, blend), style, buildStyle({ ...config, style: second }));
  }

  // 32768 is once around the color wheel.
  const turns: StyleNode[] = [];
  const rpm = Math.round(setting(config.colorHueShiftSpeed, 0) * 0.3);
  if (rpm > 0) turns.push(t('Saw', int(rpm)));
  const twist = amount(config.motionTwistResponse);
  if (twist > 0) turns.push(upTo(t('TwistAngle', 2), twist / 2));
  if (turns.length > 0) {
    style = t('RotateColorsX', turns.length > 1 ? t('Sum', ...turns) : turns[0]!, style);
  }
  return style;
}

// ─── Shading over the style ───

/** Patches of shade that drift along the blade at speeds that never line up. */
function noiseLayer(config: BladeConfig): StyleNode | null {
  const k = amount(config.noiseIntensity);
  if (k === 0) return null;
  const width = 0.12 + 0.6 * (setting(config.noiseScale, 30) / 100);
  const rpm = 1 + setting(config.noiseSpeed, 20) * 0.3;
  const turbulence = amount(config.noiseTurbulence);
  const detail = Math.max(1, Math.min(6, Math.round(setting(config.noiseOctaves, 2))));
  const patches = Array.from({ length: detail + 1 }, (_, i) => {
    const turnsPerMinute = Math.max(1, rpm * (1 + i * 0.37));
    // Turbulence makes each patch speed up and slow down at random.
    const speed =
      turbulence > 0
        ? t('Scale', t('SlowNoise', int(400)), int(Math.max(1, turnsPerMinute * (1 - turbulence))), int(turnsPerMinute * (1 + 2 * turbulence)))
        : int(turnsPerMinute);
    // Each has its own stretch of the blade; finer ones are narrower.
    const from = i % 2 === 0 ? 0 : 1;
    return t('Bump', t('Sin', speed, part(Math.abs(from - 0.12 * i)), part(Math.abs(1 - from - 0.07 * i))), part(width / (1 + i * 0.45)));
  });
  return shade(t('LayerFunctions', ...patches), k * DEEPEST);
}

/** A place that runs from `a` to `b` over and over, `ahead` of the start by 0-1. */
function runner(rpm: number, a: number, b: number, ahead: number): StyleNode {
  if (ahead === 0) return t('Saw', int(rpm), part(a), part(b));
  const span = Math.abs(b - a);
  const gone = t('ModF', t('Sum', t('Saw', int(rpm), int(0), part(span)), part(span * ahead)), part(span));
  return b > a ? t('Sum', part(a), gone) : t('Subtract', part(a), gone);
}

/** Bands of shade that travel along the blade. */
function waveLayer(config: BladeConfig): StyleNode | null {
  const k = amount(config.colorBrightnessWave);
  if (k === 0) return null;
  const width = 0.1 + 0.8 * (setting(config.spatialSpread, 50) / 100);
  const rpm = Math.max(1, Math.round(setting(config.spatialWaveSpeed, 30)));
  // Starts and ends just off the blade, so a band never pops in or out.
  const before = -width / 2;
  const after = 1 + width / 2;
  const paths: Array<[number, number]> =
    config.spatialDirection === 'tip-to-hilt' ? [[after, before]]
    : config.spatialDirection === 'center-out' ? [[0.5, after], [0.5, before]]
    : config.spatialDirection === 'edges-in' ? [[after, 0.5], [before, 0.5]]
    : [[before, after]];
  const phase = (((setting(config.spatialPhase, 0) % 360) + 360) % 360) / 360;
  const starts = phase > 0 ? [0, phase] : [0];
  const bands = starts.flatMap((ahead) => paths.map(([a, b]) => t('Bump', runner(rpm, a, b, ahead), part(width))));
  return shade(bands.length > 1 ? t('LayerFunctions', ...bands) : bands[0]!, k * DEEPEST);
}

function flickerLayer(config: BladeConfig): StyleNode | null {
  const rate = amount(config.colorFlickerRate);
  const depth = setting(config.colorFlickerDepth, 30) / 100;
  if (rate === 0 || depth <= 0) return null;
  return shade(t('SlowNoise', int(100 + 2400 * rate)), Math.min(1, depth) * DEEPEST);
}

/** Layers right above the style, below swings and effects. */
export function shadingLayers(config: BladeConfig): StyleNode[] {
  const pale = amount(config.colorSaturationPulse);
  const tilt = amount(config.motionAngleInfluence);
  return [
    noiseLayer(config),
    waveLayer(config),
    flickerLayer(config),
    pale > 0 ? t('AlphaL', 'White', upTo(t('Sin', int(15)), pale * 0.7)) : null,
    // Brightest pointing up, dimmest pointing down.
    tilt > 0 ? t('AlphaL', 'Black', t('Scale', t('BladeAngle', 0, FULL), part(tilt * DEEPEST), int(0))) : null,
  ].filter((layer): layer is StyleNode => layer !== null);
}

// ─── The two ends ───

export function endLayers(config: BladeConfig): StyleNode[] {
  const layers: StyleNode[] = [];
  const length = Math.min(0.5, setting(config.tipLength, 10) / 100);
  if (config.tipColor && length > 0) {
    const fade = Math.min(1, Math.max(0, setting(config.tipFade, 50) / 100));
    layers.push(t('AlphaL', config.tipColor, t('SmoothStep', part(1 - length), part(Math.max(0.01, fade * length * 2)))));
  }
  const flare = amount(config.emitterFlare);
  if (flare > 0) {
    const width = Math.max(0.02, Math.min(0.5, setting(config.emitterFlareWidth, 5) / 100));
    layers.push(t('AlphaL', 'White', upTo(t('SmoothStep', part(width), part(-width * 2)), flare * 0.8)));
  }
  return layers;
}

// ─── Swings ───

/**
 * How far a swing has gone, 0 to full. Sensitivity 50 is full at 400°/s; more
 * sensitive reacts to gentler swings. Smoothing lets it fade instead of stop.
 */
export function swingAmount(config: BladeConfig): StyleNode {
  const s = Math.max(0, Math.min(100, setting(config.motionSwingSensitivity, 50)));
  const swing = t('SwingSpeed', s <= 50 ? 400 + (50 - s) * 8 : 400 - (s - 50) * 6);
  const smooth = amount(config.motionSmoothing);
  if (smooth === 0) return swing;
  // Speed is per second: at 100 a full swing takes two seconds to fade.
  return t('HoldPeakF', swing, int(150 * smooth), int(FULL / (2 * smooth)));
}

/** True when any slider here adds something to the design. */
export function hasFineTuning(config: BladeConfig): boolean {
  const probe: StyleNode = t('Int', 0);
  return refineBase(config, () => probe) !== probe || shadingLayers(config).length > 0 || endLayers(config).length > 0;
}
