// ─── Styles built from motion, sound and moving spots ───
//
// The generated code draws the same picture as the engine style of the same
// name, using ProffieOS functions of the swing, tilt, twist and sound.
// Checked against ProffieOS by `scripts/preview-check`.

import type { RGB } from './ASTBuilder.js';
import type { StyleNode } from './types.js';

type Arg = StyleNode | RGB | number | string;

const TYPES: Readonly<Record<string, StyleNode['type']>> = {
  Mix: 'mix',
  Gradient: 'color',
  RotateColorsX: 'color',
  BrownNoiseFlicker: 'color',
  Stripes: 'color',
  Layers: 'template',
  AlphaL: 'template',
  TransitionEffectL: 'template',
  TrWaveX: 'transition',
};

/** A template: numbers become plain integers, strings are written as they are. */
function t(name: string, ...args: Arg[]): StyleNode {
  return { type: TYPES[name] ?? 'function', name, args: args.map(node) };
}

function node(arg: Arg): StyleNode {
  if (typeof arg === 'number') return { type: 'integer', name: String(Math.round(arg)), args: [] };
  if (typeof arg === 'string') return { type: 'raw', name: arg, args: [] };
  if ('type' in arg) return arg;
  return { type: 'color', name: 'Rgb', args: [arg.r, arg.g, arg.b].map(node) };
}

const FULL = 32768;
/** `Int<…>` from a fraction of the blade, brightness or turn. */
const part = (x: number) => t('Int', x * FULL);
const int = (x: number) => t('Int', x);

const dim = (c: RGB, k: number): RGB => ({ r: Math.round(c.r * k), g: Math.round(c.g * k), b: Math.round(c.b * k) });
const mix = (a: RGB, b: RGB, k: number): RGB => ({
  r: Math.round(a.r + (b.r - a.r) * k),
  g: Math.round(a.g + (b.g - a.g) * k),
  b: Math.round(a.b + (b.b - a.b) * k),
});
const WHITE: RGB = { r: 255, g: 255, b: 255 };
const lighten = (c: RGB, k: number) => mix(c, WHITE, k);

/** Same rule as the engine: grays have no hue to turn, so start from red. */
const withHue = (c: RGB): RGB =>
  (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 64 ? { r: 255, g: 0, b: 0 } : c);

/** A soft spot of color, `width` wide. */
const spot = (color: Arg, position: StyleNode, width: number) =>
  t('AlphaL', color, t('Bump', position, part(width)));

/** Color from the hilt up to `position`, with a soft edge. */
const fillTo = (color: Arg, position: StyleNode, softness: number) =>
  t('AlphaL', color, t('SmoothStep', position, part(-softness)));

/**
 * `ChangeSlowly` with a fast start. ProffieOS leaves its first value unset
 * (functions/change_slowly.h), so it has to reach the target during ignition
 * instead of crawling there from an arbitrary number.
 */
const follow = (target: StyleNode, speed: StyleNode) =>
  t('ChangeSlowly', target, t('Sum', speed,
    t('IntSelect', t('Trigger', 'EFFECT_IGNITION', int(0), int(250), int(0)), 0, 0, 2000000000)));

/** Something that crosses the blade `perMinute` times a minute. */
const crossing = (perMinute: Arg, from = 0, to = 1) => t('Saw', perMinute, part(from), part(to));

// ─── New styles ───

export function rollingStar(base: RGB): StyleNode {
  const down = t('IsLessThan', t('BladeAngle'), int(FULL / 2));
  const steepness = t('Sum',
    t('Scale', t('BladeAngle', 0, FULL / 2), part(1), int(0)),
    t('BladeAngle', FULL / 2, FULL));
  const star = follow(t('Scale', down, part(0.06), part(0.94)), t('Scale', steepness, int(0), part(1.8)));
  return t('Layers', dim(base, 0.12), spot(base, star, 0.7), spot('White', star, 0.14));
}

export function fury(base: RGB, hot: RGB = { r: 255, g: 60, b: 0 }): StyleNode {
  const swing = t('SwingSpeed', 200);
  const heat = follow(swing, t('Scale', swing, part(0.12), part(0.33)));
  return t('Layers', base,
    fillTo(t('BrownNoiseFlicker', hot, lighten(hot, 0.5), 50), t('Scale', heat, part(-0.12), part(1.1)), 0.18));
}

export function kyberDial(base: RGB): StyleNode {
  const twist = t('TwistAngle', 1);
  const color = withHue(base);
  return t('Gradient',
    t('RotateColorsX', twist, color),
    t('RotateColorsX', follow(twist, part(0.45)), color));
}

export function soundMeter(base: RGB, edge: RGB = lighten(base, 0.5)): StyleNode {
  const level = t('HoldPeakF', t('NoisySoundLevelCompat'), int(0), part(3));
  const peak = t('HoldPeakF', t('NoisySoundLevelCompat'), int(400), part(0.45));
  return t('Layers', dim(base, 0.08), fillTo(t('Gradient', base, edge), level, 0.08), spot('White', peak, 0.1));
}

export function storm(base: RGB): StyleNode {
  const flash = lighten(base, 0.8);
  const strike = t('HoldPeakF', t('ThresholdPulseF', t('SwingSpeed', 300)), int(40), part(2.4));
  const flicker = t('IsLessThan', t('SlowNoise', int(1500)), int(700));
  const where = t('SlowNoise', int(2500));
  return t('Layers',
    t('Stripes', 14000, -500, dim(base, 0.27), dim(base, 0.05), dim(base, 0.18)),
    t('AlphaL', flash, t('Mult', flicker, t('Bump', where, part(0.5)))),
    t('AlphaL', flash, t('Mult', strike, t('BrownNoiseF', int(6000)))),
    t('AlphaL', flash, t('Mult', strike, t('Bump', where, part(0.9)))));
}

export function resonance(base: RGB): StyleNode {
  const color = withHue(base);
  const hue = follow(t('EffectIncrementF', 'EFFECT_CLASH', int(FULL), int(Math.floor(FULL / 6))), part(0.9));
  return t('Layers',
    t('RotateColorsX', hue, t('Gradient', lighten(color, 0.18), color, color, color)),
    t('TransitionEffectL', t('TrWaveX', 'White', int(300), int(100), int(400), t('EffectPosition')), 'EFFECT_CLASH'));
}

export function heartbeat(base: RGB): StyleNode {
  const effort = follow(t('SwingSpeed', 300), part(0.3));
  const beat = crossing(t('Scale', effort, int(55), int(170)), -0.2, 1.75);
  return t('Layers', dim(base, 0.18), spot(base, beat, 0.5),
    spot(lighten(base, 0.5), t('Subtract', beat, part(0.42)), 0.3));
}

// ─── Exports for existing engine styles ───

/** NeutronStyle: a point bouncing end to end, faster with the swing. */
export function neutron(base: RGB, speed: number): StyleNode {
  // One Sin cycle is a trip there and back.
  const point = t('Sin', t('Scale', t('SwingSpeed', 500), int(speed * 30), int(speed * 105)));
  return t('Layers', dim(base, 0.04), spot(base, point, 0.25), spot({ r: 255, g: 255, b: 240 }, point, 0.07));
}

/** GravityStyle: light pools at the low end. */
export function gravity(base: RGB): StyleNode {
  const pool = follow(t('Scale', t('BladeAngle'), part(1), int(0)), part(1.2));
  return t('Layers', dim(base, 0.08), spot(base, pool, 1.2));
}

/** DarkSaberStyle: a near-black blade with white ends. */
export function darksaber(): StyleNode {
  const end = (position: number, softness: number) =>
    t('AlphaL', 'White', t('SmoothStep', part(position), part(softness)));
  return t('Layers', { r: 5, g: 5, b: 5 }, end(0.055, -0.05), end(0.945, 0.05));
}

/** DataStreamStyle: packets racing to the tip at different speeds. */
export function dataStream(base: RGB, accent: RGB = WHITE): StyleNode {
  return t('Layers', dim(base, 0.15), ...[19, 31, 43, 59, 71].map((rate) => spot(accent, crossing(int(rate)), 0.04)));
}

/** TidalStyle: foam-topped waves over deep water, choppier with the swing. */
export function tidal(base: RGB): StyleNode {
  const waves = ([[7, 28], [11, 47]] as const).flatMap(([calm, rough]) => {
    const crest = crossing(t('Scale', t('SwingSpeed', 500), int(calm), int(rough)), -0.2, 1.3);
    return [
      spot({ r: 30, g: 150, b: 170 }, t('Subtract', crest, part(0.08)), 0.4),
      spot({ r: 200, g: 235, b: 250 }, crest, 0.13),
    ];
  });
  return t('Layers', mix({ r: 15, g: 42, b: 70 }, base, 0.3), ...waves);
}

/** CandleStyle: a flame that is brightest at the hilt and wavers slowly. */
export function candle(): StyleNode {
  const flame = (hilt: number, middle: number, tip: number) => t('Gradient',
    dim({ r: 255, g: 240, b: 180 }, hilt),
    dim({ r: 255, g: 100, b: 10 }, middle),
    dim({ r: 180, g: 20, b: 5 }, tip));
  return t('Mix', t('SlowNoise', int(1200)), flame(0.74, 0.5, 0.2), flame(0.85, 0.7, 0.5));
}

/** NebulaStyle: drifting gas in its own palette, with new stars flaring up. */
export function nebula(base: RGB, bands: (colors: RGB[], cycles: number, seconds: number) => StyleNode): StyleNode {
  const gas = [{ r: 118, g: 98, b: 82 }, { r: 174, g: 70, b: 148 }, { r: 180, g: 39, b: 208 }];
  return t('Layers', bands(gas.map((c) => mix(c, base, 0.35)), 1.3, 9),
    t('AlphaL', { r: 255, g: 250, b: 200 }, t('SparkleF', 28, 1600)));
}

/** AutomataStyle: cells that switch on and off, eight generations a second. */
export function automata(base: RGB, perSecond: number): StyleNode {
  return t('Mix', t('RandomBlinkF', int(perSecond * 1000)), base, dim(base, 0.08));
}

interface Region {
  position: number;
  color: RGB;
  width: number;
}

/** PaintedStyle: every region where it was painted, blending into the next. */
export function painted(regions: Region[]): StyleNode {
  const [first, ...rest] = [...regions].sort((a, b) => a.position - b.position);
  // The engine's weight of a region at a point (PaintedStyle.samplePainted).
  const weight = ({ position, width }: Region, x: number) => {
    const outside = Math.max(0, Math.abs(x - position) - width / 2);
    return Math.max(0, 1 - outside * 4);
  };
  let previous = first;
  const layers = rest.map((next) => {
    const share = (x: number) => {
      const [a, b] = [weight(previous, x), weight(next, x)];
      if (a + b > 0) return b / (a + b);
      return (x - previous.position) / Math.max(1e-6, next.position - previous.position);
    };
    const steps = Array.from({ length: 201 }, (_, i) =>
      previous.position + ((next.position - previous.position) * i) / 200);
    const reaches = (level: number) => steps.find((x) => share(x) >= level) ?? next.position;
    const [from, to] = [reaches(0.25), reaches(0.75)];
    previous = next;
    // A smooth step passes 25% and 75% at 0.326 and 0.674 of its width.
    return t('AlphaL', next.color,
      t('SmoothStep', part((from + to) / 2), part(Math.max(0.005, (to - from) / 0.348))));
  });
  return layers.length > 0 ? t('Layers', first.color, ...layers) : node(first.color);
}
