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
  TransitionPulseL: 'template',
  LockupTrL: 'template',
  SparkleL: 'template',
  AudioFlicker: 'color',
  StripesX: 'color',
  StyleFire: 'color',
  Strobe: 'color',
  ColorSelect: 'color',
  TrConcat: 'transition',
  TrDelay: 'transition',
  TrDelayX: 'transition',
  TrExtend: 'transition',
  TrFade: 'transition',
  TrWaveX: 'transition',
  TrWipe: 'transition',
};

/** A template: numbers become plain integers, strings are written as they are. */
export function t(name: string, ...args: Arg[]): StyleNode {
  return { type: TYPES[name] ?? (/^Tr[A-Z]/.test(name) ? 'transition' : 'function'), name, args: args.map(node) };
}

function node(arg: Arg): StyleNode {
  if (typeof arg === 'number') return { type: 'integer', name: String(Math.round(arg)), args: [] };
  if (typeof arg === 'string') return { type: 'raw', name: arg, args: [] };
  if ('type' in arg) return arg;
  return { type: 'color', name: 'Rgb', args: [arg.r, arg.g, arg.b].map(node) };
}

export const FULL = 32768;
/** `Int<…>` from a fraction of the blade, brightness or turn. */
export const part = (x: number) => t('Int', x * FULL);
export const int = (x: number) => t('Int', x);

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
export const follow = (target: StyleNode, speed: StyleNode) =>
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

// ─── Hand-written blades ───
//
// Designed on a real saber first (2026-12-23), so the numbers are the ones
// that felt right in the hand. Each takes the base color and, where the
// blade has two, `gradientEnd` as the second.

const rgb = (r: number, g: number, b: number): RGB => ({ r, g, b });
const NORMAL_LOCKUP = 'SaberBase::LOCKUP_NORMAL';

/** Turn the hue by `turns` of the color wheel, like the engine's `rotateHue`. */
function turnHue(c: RGB, turns: number): RGB {
  const max = Math.max(c.r, c.g, c.b);
  const range = max - Math.min(c.r, c.g, c.b);
  const sixth = max === c.r ? (c.g - c.b) / range : max === c.g ? 2 + (c.b - c.r) / range : 4 + (c.r - c.g) / range;
  const channel = (n: number) => {
    const k = (((n + sixth + turns * 6) % 6) + 6) % 6;
    return Math.round(max - range * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return rgb(channel(5), channel(3), channel(1));
}

const hum = (color: RGB, low = 0.6) => t('AudioFlicker', color, dim(color, low));
const pointsDown = () => t('IsLessThan', t('BladeAngle'), int(FULL / 2));
const swingLevel = () => follow(t('SwingSpeed', 400), int(70000));

/** The whole blade turns from one color to the other as it is raised. */
export function duality(high: RGB, low: RGB = rgb(255, 10, 0)): StyleNode {
  return t('Mix', t('InvertF', follow(t('BladeAngle', 8000, 24000), int(60000))), hum(high), hum(low));
}

/** Sand that takes six seconds to run to the low end. */
export function hourglass(base: RGB): StyleNode {
  const poured = follow(pointsDown(), int(5500));
  const sand = () => t('BrownNoiseFlicker', base, lighten(base, 0.3), 60);
  const grain = (perMinute: number) => t('AlphaL', lighten(base, 0.4), t('Mult',
    t('Bump', t('Saw', int(perMinute),
      t('Scale', pointsDown(), int(FULL), int(0)), t('Scale', pointsDown(), int(0), int(FULL))), int(1600)),
    t('IsBetween', poured, int(500), int(32200))));
  return t('Layers', rgb(0, 6, 34), grain(70), grain(97), grain(131),
    t('AlphaL', sand(), t('SmoothStep', t('Scale', poured, int(20000), int(-1500)), int(-900))),
    t('AlphaL', sand(), t('SmoothStep', t('Scale', poured, int(34300), int(12768)), int(900))));
}

/** The harder the hit, the higher it climbs: 3 g is the bottom, 13 g rings the bell. */
export function highStriker(base: RGB): StyleNode {
  const hit = t('ClashImpactF', 300, 1000);
  const dark = dim(base, 0.03);
  const show = (color: StyleNode, holdMs: number, fadeMs: number) => t('TransitionEffectL',
    t('TrConcat', t('TrWipe', 350), color, t('TrDelay', holdMs), color, t('TrFade', fadeMs)), 'EFFECT_CLASH');
  return t('Layers',
    t('Stripes', 5000, -900, dim(base, 0.43), dim(base, 0.12), rgb(70, 30, 0)),
    t('TransitionEffectL',
      t('TrConcat', 'TrInstant', dark, t('TrDelay', 1500), dark, t('TrFade', 700)), 'EFFECT_CLASH'),
    show(t('AlphaL', t('Gradient', rgb(0, 255, 30), rgb(255, 190, 0), rgb(255, 0, 0)),
      t('SmoothStep', t('Sum', int(3500), hit), int(-900))), 1100, 700),
    show(t('AlphaL', t('Strobe', 'White', rgb(255, 0, 0), 14, 30), t('IsGreaterThan', hit, int(30000))), 1100, 500));
}

/** Five swings fill the blade; a clash lets it all go. */
export function kineticBattery(base: RGB, full: RGB = rgb(0, 255, 210)): StyleNode {
  const level = follow(t('IncrementWithReset',
    t('ThresholdPulseF', t('SwingSpeed', 300), int(FULL / 2)),
    t('EffectPulseF', 'EFFECT_CLASH'), int(FULL), int(6554)), int(50000));
  return t('Layers', dim(base, 0.09),
    t('AlphaL', t('Mix', level, base, full), t('SmoothStep', level, int(-2500))),
    t('AlphaL', t('BrownNoiseFlicker', full, 'White', 120), t('IsGreaterThan', level, int(32000))),
    t('TransitionEffectL', t('TrWaveX', 'White', int(600), int(200), int(350), int(0)), 'EFFECT_CLASH'));
}

/** Where the clashes and the blasts burn, in turn. */
const CLASH_SCARS = [0.6, 0.35, 0.8, 0.5, 0.7];
const BLAST_SCARS = [0.42, 0.75, 0.55];

/**
 * Every hit leaves a burn that cools. The saber can't tell where it was hit,
 * so each spot takes a turn; ProffieOS's own `EffectPosition` would move the
 * old burns along with the new one.
 */
export function battleScars(base: RGB): StyleNode {
  const burns = (event: string, spots: number[], hot: RGB, ember: RGB, width: number, coolMs: number) =>
    spots.map((position, i) => t('TransitionPulseL',
      t('TrConcat', 'TrInstant',
        t('AlphaL', hot, t('Bump', part(position), int(width))), t('TrFade', 500),
        t('AlphaL', ember, t('Bump', part(position), int(width + 1200))), t('TrFade', coolMs)),
      t('Mult', t('EffectPulseF', event), t('IsBetween',
        t('IncrementModuloF', t('EffectPulseF', event), int(spots.length), int(1)), int(i - 1), int(i + 1)))));
  return t('Layers', hum(base, 0.55),
    ...burns('EFFECT_CLASH', CLASH_SCARS, rgb(255, 230, 140), rgb(255, 70, 0), 4200, 7000),
    ...burns('EFFECT_BLAST', BLAST_SCARS, rgb(160, 255, 255), rgb(0, 220, 120), 3000, 4000));
}

/** Its own lockup: the contact point glows in the lockup color, spreads and goes white hot. */
export function meltdown(base: RGB, glow: RGB, contact = 0.55): StyleNode {
  const at = part(contact);
  return t('Layers', hum(base),
    t('LockupTrL', t('AlphaL', t('BrownNoiseFlicker', glow, rgb(255, 190, 60), 200), t('Bump', at, int(16000))),
      t('TrExtend', 2500, t('TrFade', 1500)), t('TrFade', 2500), NORMAL_LOCKUP),
    t('LockupTrL', t('AlphaL', t('BrownNoiseFlicker', 'White', rgb(255, 210, 120), 120), t('Bump', at, int(30000))),
      t('TrConcat', t('TrDelay', 2500), t('TrFade', 2000)), t('TrFade', 900), NORMAL_LOCKUP));
}

/** Breathes at rest; moving breaks the calm. */
export function zen(calm: RGB, disturbed: RGB = rgb(0, 70, 255)): StyleNode {
  const breath = t('SmoothStep', t('Sin', int(8), int(-6000), int(38000)), int(40000));
  return t('Mix', follow(t('SwingSpeed', 150), int(14000)),
    t('Mix', breath, dim(calm, 0.12), calm),
    t('BrownNoiseFlicker', disturbed, lighten(disturbed, 0.6), 120));
}

/** Twisting stretches and slows the bands, like tuning a radio. */
export function frequency(base: RGB, second: RGB = rgb(0, 90, 255)): StyleNode {
  const twist = follow(t('TwistAngle'), int(50000));
  const gap = dim(second, 0.2);
  return t('StripesX', t('Scale', twist, int(3500), int(22000)), t('Scale', twist, int(-3000), int(-200)),
    base, gap, second, gap);
}

/** A sharp swing throws a streak to the tip. */
export function comet(base: RGB): StyleNode {
  const flick = t('ThresholdPulseF', t('SwingSpeed', 400), int(FULL / 2), int(50));
  const streak = (color: RGB, fadeMs: number, size: number, ms: number) =>
    t('TransitionPulseL', t('TrWaveX', color, int(fadeMs), int(size), int(ms), int(0)), flick);
  return t('Layers', rgb(3, 4, 30), t('SparkleL', rgb(90, 110, 255), 40, 700),
    streak(base, 500, 350, 550), streak(rgb(255, 235, 200), 200, 110, 420));
}

/** Black with white ends; swinging makes it crackle. */
export function livingDarksaber(crackle: RGB): StyleNode {
  const end = (position: number, softness: number) => t('AlphaL', 'White', t('SmoothStep', int(position), int(softness)));
  return t('Layers', rgb(4, 4, 6),
    t('AlphaL', crackle, t('Mult', swingLevel(), t('Mult', t('BrownNoiseF', int(5000)), int(26000)))),
    t('AlphaL', 'White', t('Mult', swingLevel(), t('SparkleF', 120, 1600))),
    end(1800, -1600), end(31000, 1600));
}

/** Embers at rest; swinging feeds the fire. */
export function dragonsBreath(base: RGB, hot: RGB = rgb(210, 255, 0)): StyleNode {
  const swing = t('SwingSpeed', 350);
  const breath = follow(swing, t('Scale', swing, int(12000), int(60000)));
  const heat = t('FireConfig', 4, 2200, 4);
  return t('Layers', t('BrownNoiseFlicker', dim(base, 0.1), dim(base, 0.29), 80),
    t('AlphaL', t('StyleFire', base, hot, 0, 5, heat, heat, heat, heat),
      t('SmoothStep', t('Scale', breath, int(1500), int(37000)), int(-9000))));
}

/** Almost invisible until it moves. */
export function ghost(base: RGB): StyleNode {
  return t('Layers',
    t('Mix', swingLevel(), dim(base, 0.045), t('AudioFlicker', base, lighten(base, 0.47))),
    t('AlphaL', lighten(base, 0.6), t('Mult', t('SparkleF', 25, 1100), t('InvertF', swingLevel()))));
}

/** Colored dots that draw rings in the air. The rainbow starts at the base color. */
export function lightPainter(base: RGB): StyleNode {
  const dots = [0, 0.111, 0.321, 0.562, 0.778].flatMap((turns): Arg[] => [turnHue(withHue(base), turns), 'Black']);
  return t('StripesX', int(2000), int(0), ...dots);
}

// ─── Blades that answer to spells, tilt, combos and sound length ───
//
// Checked against ProffieOS's own code, but not yet tried on a saber.
//
// They avoid `TimeSinceEffect<EFFECT_…>` and `WavLen<EFFECT_…>`: ProffieOS
// 7.12 makes a new effect detector for those on every call and never sets its
// memory, so they can miss every effect. `Trigger<>`, and `WavLen<>` inside a
// TransitionEffectL, keep one detector and are safe.

/** Fett263 prop with FETT263_SPECIAL_ABILITIES: hold Aux and twist right or left. */
const SPELL_ICE = 'EFFECT_USER3';
const SPELL_FIRE = 'EFFECT_USER4';

/** Twist right to freeze the blade for three seconds, left to set it on fire. The last spell wins. */
export function twoSpells(base: RGB): StyleNode {
  /** Climbs from the hilt, holds, and retreats; three seconds from the cast until it lets go. */
  const spell = (event: string, color: StyleNode, wins: StyleNode) => t('AlphaL', color, t('Mult',
    t('SmoothStep', t('Scale', t('Trigger', event, int(300), int(2700), int(600)), int(-3000), int(36000)), int(-5000)),
    wins));
  const burning = () => t('IncrementWithReset',
    t('EffectPulseF', SPELL_FIRE), t('EffectPulseF', SPELL_ICE), int(FULL), int(FULL));
  const heat = t('FireConfig', 4, 2200, 4);
  return t('Layers', hum(base),
    spell(SPELL_ICE, t('Layers',
      t('Stripes', 6000, 0, rgb(60, 150, 255), rgb(170, 230, 255), rgb(90, 190, 255), rgb(20, 90, 200)),
      t('SparkleL', 'White', 60, 900)), t('InvertF', burning())),
    spell(SPELL_FIRE, t('Layers', rgb(70, 8, 0),
      t('AlphaL', t('StyleFire', rgb(255, 50, 0), rgb(255, 180, 0), 0, 5, heat, heat, heat, heat), int(28000))), burning()));
}

/** Within about 22 degrees of straight down, the blade shows the battery. */
export function fuelGauge(base: RGB): StyleNode {
  const shown = follow(t('IsLessThan', t('BladeAngle'), int(4000)), int(100000));
  const tick = (position: number) => t('AlphaL', 'Black', t('Bump', part(position), int(900)));
  const meter = t('Layers', rgb(10, 10, 14),
    t('AlphaL', t('Mix', 'BatteryLevel', rgb(255, 0, 0), rgb(255, 170, 0), rgb(0, 255, 30)),
      t('SmoothStep', t('Scale', 'BatteryLevel', int(500), int(33300)), int(-900))),
    tick(0.25), tick(0.5), tick(0.75));
  return t('Layers', hum(base), t('AlphaL', meter, shown));
}

/** Steps above the base color; the fifth crackles white. */
const COMBO_STEPS = 5;

/** Each clash moves the hue up a step. Three seconds without one and it starts over. */
export function combo(base: RGB): StyleNode {
  const color = withHue(base);
  const steps = Array.from({ length: COMBO_STEPS }, (_, i) => turnHue(color, i / 6));
  const quiet = t('IsLessThan', t('Trigger', 'EFFECT_CLASH', int(0), int(3000), int(0)), int(1));
  return t('ColorSelect',
    t('IncrementWithReset', t('EffectPulseF', 'EFFECT_CLASH'), quiet, int(COMBO_STEPS), int(1)),
    t('TrFade', 200),
    ...steps.map((c) => hum(c, 0.75)),
    t('BrownNoiseFlicker', turnHue(color, COMBO_STEPS / 6), 'White', 200));
}

/** Shimmers for as long as the clash sound lasts. */
export function echo(base: RGB, shimmer: RGB = lighten(base, 0.35)): StyleNode {
  const loudness = t('Scale', t('HoldPeakF', 'NoisySoundLevel', int(60), int(90000)), int(22000), int(FULL));
  const ring = t('AlphaL', t('BrownNoiseFlicker', shimmer, 'White', 200), loudness);
  return t('Layers', hum(dim(base, 0.6)),
    t('TransitionEffectL', t('TrConcat', 'TrInstant', ring, t('TrDelayX', t('WavLen')), ring, t('TrFade', 150)), 'EFFECT_CLASH'));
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

/** DarkSaberStyle: near black with restless white ends. Light runs along it; swings and hits make it crackle. */
export function darksaber(): StyleNode {
  const awake = () => t('ClampF', t('Sum', swingLevel(), t('Trigger', 'EFFECT_CLASH', int(0), int(250), int(1600))), 0, FULL);
  const run = t('Saw', t('Scale', swingLevel(), int(16), int(120)), part(-0.12), part(1.13));
  const strength = t('Scale', swingLevel(), t('Scale', t('SlowNoise', int(500)), int(0), int(14100)), int(FULL));
  /** From 3.4 to 8.4% of the blade at rest, 21% more in a fast swing. */
  const end = (hilt: boolean) => {
    const at = (x: number) => part(hilt ? x : 1 - x);
    const further = part(hilt ? 0.21 : -0.21);
    return t('AlphaL', 'White', t('SmoothStep',
      t('Sum', t('Scale', t('SlowNoise', int(900)), at(0.034), at(0.084)), t('Scale', swingLevel(), int(0), further)),
      int(hilt ? -1600 : 1600)));
  };
  return t('Layers', rgb(5, 5, 5),
    t('AlphaL', rgb(120, 150, 255), t('Mult', awake(), t('Mult', t('BrownNoiseF', int(5000)), int(20000)))),
    t('AlphaL', 'White', t('Mult', awake(), t('SparkleF', 120, 1600))),
    t('AlphaL', rgb(190, 205, 255), t('Mult', t('Bump', run, int(5900)), strength)),
    end(true), end(false));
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
