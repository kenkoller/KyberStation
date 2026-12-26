// ─── AST Builder ───
// Converts a BladeConfig into a ProffieOS style AST (StyleNode tree).

import { airOf, airStyle, waitsInTheDark, type AirDesign } from './air/index.js';
import * as motion from './motionStyles.js';
import { customLayers, reactionLayers, type Reaction, type StyleLayer } from './composition.js';
import { phaseLayers, type Phase, type PhaseSwitch } from './phases.js';
import {
  DEFAULT_FORCE_COLOR, DEFAULT_SWING_COLOR, lookLayerRole, lookLayers,
  type EffectLooks, type EffectLookSettings, type LookEffect,
} from './effectLooks.js';
import { BUILT, buildSteps, onlyWhen, usesSteps, type IgnitionStep } from './ignitionBuilder.js';
import type { CrystalLook } from './crystal.js';
import type { OtherBlades } from './bladeLooks.js';
import { litPartOf, shortenStyle } from './litPart.js';
import { endLayers, refineBase, shadingLayers, swingAmount } from './refinements.js';
import { dial, isOn, live, withColorRoutes } from './routes.js';
import { matchEffectSounds, readSoundMatch, stretchToSound, type SoundMatch } from './soundMatch.js';
import type { StyleNode } from './types.js';
import { editColorArgName, type EditColorKey } from './EditArgManager.js';
import { readStops, sampleStops } from './emitters/runtimeVerbs.js';

// ─── Local BladeConfig / RGB types ───
// These are a subset mirror of the canonical types in @kyberstation/engine.
// Cross-package rootDir constraints + `node-linker=hoisted` prevent us from
// importing them here at compile time. A structural-identity test in
// tests/typeIdentity.test.ts guarantees this subset stays assignment-compatible
// with the engine's source of truth; if a field is added in engine, add it
// here too or the test will fail to typecheck.

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface BladeConfig {
  name?: string;
  baseColor: RGB;
  clashColor: RGB;
  lockupColor: RGB;
  blastColor: RGB;
  dragColor?: RGB;
  meltColor?: RGB;
  lightningColor?: RGB;
  style: string;
  ignition: string;
  retraction: string;
  ignitionMs: number;
  retractionMs: number;
  shimmer: number;
  ledCount: number;
  // Spatial lockup (mirrors engine types — keep in sync; see typeIdentity.test.ts)
  lockupPosition?: number;
  lockupRadius?: number;
  dragPosition?: number;
  dragRadius?: number;
  meltPosition?: number;
  meltRadius?: number;
  stabPosition?: number;
  stabRadius?: number;
  // Preon — ProffieOS 7+ pre-ignition flash
  preonEnabled?: boolean;
  preonColor?: RGB;
  preonMs?: number;
  // Spatial blast placement (Edit Mode)
  blastPosition?: number;
  blastRadius?: number;
  // Fett263 dual-mode ignition (mirrors engine types)
  dualModeIgnition?: boolean;
  ignitionUp?: string;
  ignitionDown?: string;
  retractionUp?: string;
  retractionDown?: string;
  gradientEnd?: RGB;
  edgeColor?: RGB;
  // Swing reaction (mirrors engine types)
  motionSwingColorShift?: RGB;
  motionSwingBrighten?: number;
  // Advanced sliders, 0-100 unless noted; see refinements.ts
  tipColor?: RGB;
  // Your own layers and reactions; see composition.ts
  layers?: StyleLayer[];
  reactions?: Reaction[];
  // Words and pictures in the air; see air/index.ts
  air?: AirDesign;
  // Several looks in one preset; see phases.ts
  phases?: Phase[];
  phase?: number;
  phaseSwitch?: PhaseSwitch;
  // Chosen looks for the combat effects and swings; see effectLooks.ts
  effectLooks?: EffectLooks;
  effectLookSettings?: EffectLookSettings;
  forceColor?: RGB;
  swingLookColor?: RGB;
  // Your own ignition and retraction, used when `ignition` / `retraction`
  // is 'built'; see ignitionBuilder.ts
  ignitionSteps?: IgnitionStep[];
  retractionSteps?: IgnitionStep[];
  // How it gets going, and the curve of 'custom-curve'; see pace.ts
  ignitionEasing?: Easing;
  retractionEasing?: Easing;
  ignitionCurve?: CurvePoints;
  retractionCurve?: CurvePoints;
  // Lengths that follow the sound font; see soundMatch.ts
  matchSound?: SoundMatch;
  // ── v0.15.x effects priority 5 — Unstable Kylo clash variant ──
  // When true, codegen emits a SimpleClashL<White, 60> overlay alongside
  // the standard clash. See engine `BladeConfig.unstableKylo`.
  unstableKylo?: boolean;
  // ── Import preservation (mirrors engine types — keep in sync) ──
  // When `importedRawCode` is present, generateStyleCode emits it verbatim
  // with a provenance header instead of regenerating from BladeConfig.
  importedRawCode?: string;
  importedAt?: number;
  importedSource?: string;
  // How much of the blade lights up, 0.2-1; see litPart.ts
  litPart?: number;
  // The crystal chamber's own light; see crystal.ts
  crystal?: CrystalLook;
  // A second blade or crossguard blades that differ from the main one; see bladeLooks.ts
  otherBlades?: OtherBlades;
  [key: string]: unknown;
}

// ─── AST Node Helpers ───

function rawNode(value: string): StyleNode {
  return { type: 'raw', name: value, args: [] };
}

function intNode(value: number): StyleNode {
  return { type: 'integer', name: String(Math.round(value)), args: [] };
}

function intTemplateNode(value: number): StyleNode {
  return {
    type: 'function',
    name: 'Int',
    args: [intNode(value)],
  };
}

function rgbNode(color: RGB): StyleNode {
  return {
    type: 'color',
    name: 'Rgb',
    args: [intNode(color.r), intNode(color.g), intNode(color.b)],
  };
}

function templateNode(
  type: StyleNode['type'],
  name: string,
  ...args: StyleNode[]
): StyleNode {
  return { type, name, args };
}

// ─── Brighten Utility ───

function brighten(color: RGB, factor: number): RGB {
  return {
    r: Math.min(255, Math.round(color.r + (255 - color.r) * factor)),
    g: Math.min(255, Math.round(color.g + (255 - color.g) * factor)),
    b: Math.min(255, Math.round(color.b + (255 - color.b) * factor)),
  };
}

function dimmed({ r, g, b }: RGB, k: number): RGB {
  return { r: Math.round(r * k), g: Math.round(g * k), b: Math.round(b * k) };
}

function blendRgb(a: RGB, b: RGB, k: number): RGB {
  const at = (from: number, to: number) => Math.round(from + (to - from) * k);
  return { r: at(a.r, b.r), g: at(a.g, b.g), b: at(a.b, b.b) };
}

// ─── Sin rate ───

/** `Sin<Int<RPM>>`: ProffieOS counts cycles per MINUTE, not a period in ms. */
function sinNode(cyclesPerMinute: number): StyleNode {
  return templateNode('function', 'Sin', intTemplateNode(Math.max(1, Math.round(cyclesPerMinute))));
}

// ─── Moving color bands (aurora, prism) ───

const DEFAULT_LED_COUNT = 144;
const PRISM_HUES = [0, 120, 240];

/** h 0-360, s and l 0-1. */
function hslToRgb(h: number, s: number, l: number): RGB {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return { r: channel(0), g: channel(8), b: channel(4) };
}

/**
 * `Stripes<WIDTH, SPEED, …>` showing `cycles` runs of the color list along
 * the blade, each moving one run toward the hilt per `seconds`. Constants
 * from `styles/stripes.h`: a color is 341 units wide, an LED is
 * 50000 / WIDTH units, and SPEED / 333 / 1024 units pass per microsecond.
 */
function bandsNode(config: BladeConfig, colors: Array<RGB | StyleNode>, cycles: number, seconds: number): StyleNode {
  const run = 341 * colors.length;
  const leds = config.ledCount > 0 ? config.ledCount : DEFAULT_LED_COUNT;
  const width = Math.max(1, Math.round((50000 * leds) / (run * Math.max(0.1, cycles))));
  const speed = Number.isFinite(seconds) ? Math.round((run * 1024 * 333) / (seconds * 1e6)) : 0;
  return templateNode('color', 'Stripes', intNode(width), intNode(speed),
    ...colors.map((c) => ('type' in c ? c : rgbNode(c))));
}

/** Most colors a stop list is resampled to; ProffieOS nests a Mix per color. */
const MAX_GRADIENT_SAMPLES = 9;

/**
 * Colors for `Gradient<>`, which spaces them evenly from hilt to tip. Uses
 * the fewest evenly spaced samples that land on every stop, else the most.
 */
function gradientStopColors(config: BladeConfig): RGB[] | null {
  const stops = readStops(config, 'gradientStops');
  if (stops.length < 2) return null;
  const interpolation =
    config.gradientInterpolation === 'smooth' || config.gradientInterpolation === 'step'
      ? config.gradientInterpolation
      : 'linear';
  let samples = MAX_GRADIENT_SAMPLES;
  if (interpolation === 'linear') {
    for (let n = 2; n < MAX_GRADIENT_SAMPLES; n++) {
      if (stops.every(({ position: p }) => Math.abs(p * (n - 1) - Math.round(p * (n - 1))) < 0.02)) {
        samples = n;
        break;
      }
    }
  }
  return Array.from({ length: samples }, (_, i) => {
    const c = sampleStops(stops, i / (samples - 1), interpolation);
    return { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) };
  });
}

// ─── Base Style Mapping ───

/** A style's own slider, held between its ends; `atRest` when it was never moved. */
function slider(value: unknown, atRest: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : atRest;
}

/**
 * `FireConfig<steady heat, random extra heat, cooling>`. `speed` is LEDs per
 * 10 ms. Heat cools once per step, so a faster flame gets proportionally more
 * cooling and still reaches equally far. `random(1)` is 0: 2 is the least.
 */
function fireNode(steady: number, extra: number, cooling: number, speed: number, normalSpeed: number): StyleNode[] {
  return [
    intNode(speed),
    templateNode('template', 'FireConfig', intNode(steady), intNode(extra),
      intNode(Math.max(2, Math.round((cooling * speed) / normalSpeed)))),
  ];
}

function buildBaseStyle(config: BladeConfig): StyleNode {
  const base = rgbNode(config.baseColor);
  const edge = config.edgeColor
    ? rgbNode(config.edgeColor)
    : rgbNode(brighten(config.baseColor, 0.5));
  const gradEnd = config.gradientEnd
    ? rgbNode(config.gradientEnd)
    : rgbNode(brighten(config.baseColor, 0.4));

  switch (config.style) {
    case 'stable':
      // AudioFlicker<Rgb, Mix<Int<16384>, Rgb, White>>
      return templateNode(
        'color',
        'AudioFlicker',
        base,
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(16384),
          rgbNode(config.baseColor),
          rawNode('White'),
        ),
      );

    // FireConfig is <heat, random extra heat, cooling>, fed in at the hilt.
    // Steady heat keeps the blade lit; the random part makes the flames.
    case 'unstable':
      // StyleFire<Rgb, Mix<Int<10000>, Rgb, White>, 0, 4, FireConfig<200,2500,6>>
      // Flicker: more of the heat comes in bursts instead of steadily.
      return templateNode(
        'color',
        'StyleFire',
        base,
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(10000),
          rgbNode(config.baseColor),
          rawNode('White'),
        ),
        intNode(0),
        ...fireNode(300 - 200 * slider(config.flicker, 0.5, 0, 1), 5000 * slider(config.flicker, 0.5, 0, 1), 6, 4, 4),
      );

    case 'fire': {
      // StyleFire<Rgb, Rgb<255,200,50>, 0, 3, FireConfig<100,2000,5>>
      // Size: how slowly the heat cools on its way to the tip.
      // Sparks: random heat. Speed: LEDs per step, 1 to 5.
      const extra = 500 + 5000 * slider(config.sparkRate, 0.3, 0, 1);
      const cooling = 10 - 10 * slider(config.fireSize, 0.5, 0, 1);
      const speed = Math.round(1 + 4 * slider(config.heatSpread, 0.5, 0, 1));
      return templateNode(
        'color',
        'StyleFire',
        base,
        rgbNode({ r: 255, g: 200, b: 50 }),
        intNode(0),
        ...fireNode(100, extra, cooling, speed, 3),
      );
    }

    case 'pulse': {
      // Pulsing<Rgb, Mix<Int<8000>, Rgb, White>, 3000>, from a dimmed color
      // when the low point is below full brightness.
      const low = slider(config.pulseMinBright, 1, 0, 1);
      return templateNode(
        'color',
        'Pulsing',
        low < 1 ? templateNode('mix', 'Mix', intTemplateNode(Math.round((1 - low) * 32768)), base, rawNode('Black')) : base,
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(8000),
          rgbNode(config.baseColor),
          rawNode('White'),
        ),
        intNode(3000 / slider(config.pulseSpeed, 1, 0.5, 5)),
      );
    }

    case 'rotoscope':
      // Mix<SwingSpeed<400>, Rgb, Mix<Sin<Int<19>>, Rgb, Rgb<brightened>>>
      // 19 RPM: RotoscopeStyle's sin(t * 2), one cycle per 3.14 s.
      return templateNode(
        'mix',
        'Mix',
        templateNode('function', 'SwingSpeed', intNode(400)),
        base,
        templateNode(
          'mix',
          'Mix',
          sinNode((2 * 60) / (2 * Math.PI)),
          rgbNode(config.baseColor),
          rgbNode(brighten(config.baseColor, 0.6)),
        ),
      );

    case 'gradient': {
      // Gradient<Rgb, Rgb_end>, or the user's own stops. Gradient<> cannot
      // move, so scrolling uses Stripes of the same colors: one blade length
      // from the first color to the last, then back round to the first.
      const stops = gradientStopColors(config);
      const scroll = slider(config.gradientSpeed, 0, 0, 3);
      if (scroll > 0) {
        const colors = stops ?? [config.baseColor, config.gradientEnd ?? brighten(config.baseColor, 0.4)];
        const run = colors.length / (colors.length - 1); // blade lengths
        return bandsNode(config, colors, 1 / run, run / (scroll * 0.1));
      }
      return stops
        ? templateNode('color', 'Gradient', ...stops.map(rgbNode))
        : templateNode('color', 'Gradient', base, gradEnd);
    }

    case 'darksaber':
      return motion.darksaber();

    case 'sithFlicker': {
      // Sith Flicker — Vader / Inquisitor unstable-weapon flicker.
      // ProffieOS shape:
      //   Mix<Sin<rpm>, Mix<Int<floor>, Black, baseRgb>, baseRgb>
      // Sin<> outputs a 0..32768 sine; Mix<Sin, dim, full> blends between
      // the dim "floor" color and the full base color once per cycle.
      // rpm = flickerRate (Hz) * 60. floor = minBright * 32768.
      // Hardware-fidelity check (per docs/HARDWARE_FIDELITY_PRINCIPLE.md):
      // this template runs natively on real Proffieboard ProffieOS — no
      // visualizer-only fakes. The visualizer's `SithFlickerStyle` mirrors
      // the same sin-gated brightness math so what the user sees on the
      // canvas is what they get on hardware.
      const rate =
        (config.flickerRate as number | undefined) ?? 5;
      const minBright =
        (config.flickerMinBright as number | undefined) ?? 0.1;
      const floorScalar = Math.round(
        Math.max(0, Math.min(1, minBright)) * 32768,
      );
      return templateNode(
        'mix',
        'Mix',
        sinNode(Math.max(0.1, rate) * 60),
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(floorScalar),
          rawNode('Black'),
          rgbNode(config.baseColor),
        ),
        rgbNode(config.baseColor),
      );
    }

    case 'bladeCharge': {
      // Blade Charge — color pools toward tip on swing. ProffieOS shape:
      //   Mix<Scale<SwingSpeed<400>, Int<0>, Int<32768>>,
      //       baseGradient,
      //       brightTipGradient>
      // SwingSpeed<400> outputs 0..32768 with 400 ms decay. Scale clamps;
      // the outer Mix interpolates between the idle "even base color"
      // gradient and the "bright tip / dim hilt" gradient.
      // Hardware-fidelity: same composer pattern as modulation v1.1
      // shimmer routing — proven live on real Proffieboard hardware.
      const baseGradient = templateNode(
        'color',
        'Gradient',
        base,
        rgbNode(config.baseColor),
      );
      const boost = slider(config.chargeBoost, 0.6, 0, 1);
      const pooling = slider(config.chargeExponent, 1, 1, 3);
      const brightTip = brighten(config.baseColor, boost);
      const dimHilt = dimmed(config.baseColor, 1 - (boost * 2) / 3);
      // Gradient<> spaces its colors evenly, so a curve needs more of them.
      const steps = pooling > 1 ? 4 : 1;
      const chargedGradient = templateNode(
        'color',
        'Gradient',
        ...Array.from({ length: steps + 1 }, (_, i) => rgbNode(blendRgb(dimHilt, brightTip, (i / steps) ** pooling))),
      );
      return templateNode(
        'mix',
        'Mix',
        templateNode(
          'function',
          'Scale',
          templateNode('function', 'SwingSpeed', intNode(400)),
          intTemplateNode(0),
          intTemplateNode(32768),
        ),
        baseGradient,
        chargedGradient,
      );
    }

    case 'tempoLock': {
      // Tempo Lock — BPM-locked brightness pulse. ProffieOS shape:
      //   Mix<Sin<BPM>, Mix<Int<floor>, Black, baseRgb>, baseRgb>
      // Sin<> counts cycles per minute: one full cycle per beat.
      // floor = (1 - depth) * 32768 — dim color at trough.
      // Hardware-fidelity: same template family as Sith Flicker; just a
      // different rate mapping. Static-BPM only (modulation-driven BPM
      // is v1.2+ per the v0.15.x effects proposal open question 1).
      const bpm = (config.tempoBpm as number | undefined) ?? 120;
      const depth = (config.tempoDepth as number | undefined) ?? 0.5;
      const clampedBpm = Math.max(1, Math.min(300, bpm));
      const floorScalar = Math.round(
        Math.max(0, Math.min(1, 1 - depth)) * 32768,
      );
      return templateNode(
        'mix',
        'Mix',
        sinNode(clampedBpm),
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(floorScalar),
          rawNode('Black'),
          rgbNode(config.baseColor),
        ),
        rgbNode(config.baseColor),
      );
    }

    case 'photon':
      // Stripes<5000,-1500,Rgb,Mix<Int<14000>,Black,Rgb>,Pulsing<Rgb,White,1200>>
      return templateNode(
        'color',
        'Stripes',
        intNode(5000),
        intNode(-1500),
        base,
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(14000),
          rawNode('Black'),
          rgbNode(config.baseColor),
        ),
        templateNode('color', 'Pulsing', rgbNode(config.baseColor), rawNode('White'), intNode(1200)),
      );

    case 'plasma':
      // StyleFire<Rgb, EdgeRgb, 0, 5, FireConfig<4,2500,8>>
      // Flow speed: LEDs per step, 1 to 15.
      return templateNode(
        'color',
        'StyleFire',
        base,
        edge,
        intNode(0),
        ...fireNode(4, 2500, 8, Math.max(1, Math.round(5 * slider(config.phaseSpeed, 1, 0, 3))), 5),
      );

    case 'crystalShatter':
      // Stripes<3000,-2000,Rgb,Mix<Sin<Int<60>>,Rgb,White>,Rgb>
      // 60 RPM: CrystalShatterStyle re-rolls its facets twice a second, so
      // a bright-dim pair takes a second.
      return templateNode(
        'color',
        'Stripes',
        intNode(3000),
        intNode(-2000),
        base,
        templateNode(
          'mix',
          'Mix',
          sinNode(60),
          rgbNode(config.baseColor),
          rawNode('White'),
        ),
        rgbNode(config.baseColor),
      );

    case 'aurora': {
      // Base color blended half-and-half with an 80% / 55% hue that swings
      // over a 100-degree arc from `base.r`, as AuroraStyle does. Its main
      // wave is sin(pos * waves * 2 + t * drift * 3).
      const waves = (config.waveCount as number | undefined) ?? 3;
      const drift = (config.driftSpeed as number | undefined) ?? 0.5;
      const [low, mid, high] = [15, 50, 85].map((offset) => {
        const hue = hslToRgb((config.baseColor.r + offset) % 360, 0.8, 0.55);
        return {
          r: Math.round((config.baseColor.r + hue.r) / 2),
          g: Math.round((config.baseColor.g + hue.g) / 2),
          b: Math.round((config.baseColor.b + hue.b) / 2),
        };
      });
      return bandsNode(config, [low, mid, high, mid], waves / Math.PI, (2 * Math.PI) / (drift * 3));
    }

    case 'cinder':
      // Mix<SwingSpeed<300>,StyleFire<Rgb,Rgb<255,100,0>,0,2>,Rgb>
      return templateNode(
        'mix',
        'Mix',
        templateNode('function', 'SwingSpeed', intNode(300)),
        templateNode(
          'color',
          'StyleFire',
          base,
          rgbNode({ r: 255, g: 100, b: 0 }),
          intNode(0),
          intNode(2),
        ),
        rgbNode(config.baseColor),
      );

    case 'prism': {
      // PrismStyle's hue wheel (90% / 55%), `facets / 6` turns along the
      // blade, one turn per 6 s. ProffieOS's own Rainbow takes 0.34 s.
      const facets = (config.facets as number | undefined) ?? 6;
      const rotation = (config.rotationSpeed as number | undefined) ?? 1;
      const wheel = PRISM_HUES.map((hue) => hslToRgb(hue, 0.9, 0.55));
      return bandsNode(config, wheel, facets / 6, 6 / rotation);
    }

    // Words and pictures for a long exposure; see air/. `imageScroll` is what
    // older designs call it.
    case 'imageScroll':
    case 'inTheAir':
      return airStyle(airOf(config), {
        first: base, second: gradEnd, style: (style) => buildBaseStyle({ ...config, style }),
      });

    case 'painted': {
      const regions = (config.colorPositions as Array<{ position: number; color: RGB; width: number }>) ?? [];
      return regions.length > 0 ? motion.painted(regions) : templateNode('color', 'Gradient', base, gradEnd);
    }

    case 'helix':
      // Helix — two interleaved color strands spiraling along the blade.
      // ProffieOS shape (1D-hardware-accurate approximation of the 2D
      // canvas helix per docs/HARDWARE_FIDELITY_PRINCIPLE.md):
      //   Stripes<3500, 1000, baseColor, brightenedBase>
      // 3500 px stripe period scrolling at +1000 ms/cycle creates the
      // primary strand. The brightened base color forms the secondary
      // strand; the negative-vs-positive direction would split them
      // visually, but real Proffie's Stripes<> is single-direction —
      // this is the honest approximation.
      return templateNode(
        'color',
        'Stripes',
        intNode(3500),
        intNode(1000),
        base,
        rgbNode(brighten(config.baseColor, 0.5)),
      );

    case 'candle':
      return motion.candle();

    case 'ember':
      // Ember — glowing embers drifting up a dying fire:
      //   StyleFire<Rgb<30,5,0>, Rgb<255,80,20>, 0, 1, FireConfig<0,4000,4>>
      // Speed 1 drifts slowly. No steady heat, so the blade is dark between
      // embers, but enough of it at random for them to reach the tip.
      return templateNode(
        'color',
        'StyleFire',
        rgbNode({ r: 30, g: 5, b: 0 }),
        rgbNode({ r: 255, g: 80, b: 20 }),
        intNode(0),
        intNode(1),
        templateNode('template', 'FireConfig', intNode(0), intNode(4000), intNode(4)),
      );

    case 'dataStream':
      return motion.dataStream(config.baseColor, config.edgeColor);

    case 'shatter':
      // Shatter — blade split into independent pulsing segments with
      // bright crack lines at boundaries. ProffieOS shape (similar to
      // CrystalShatter but with longer period + sin-gated brightness
      // instead of static-white crack):
      //   Stripes<2000,-1500, baseColor,
      //          Mix<Sin<Int<54>>, baseColor, brightenedBase>,
      //          baseColor>
      // 54 RPM is the middle of ShatterStyle's 0.3-1.5 Hz per-shard rates;
      // it synchronously pulses every "shard" segment;
      // negative scroll direction gives the crack-lines-at-boundaries
      // look without needing per-segment noise.
      return templateNode(
        'color',
        'Stripes',
        intNode(2000),
        intNode(-1500),
        base,
        templateNode(
          'mix',
          'Mix',
          sinNode(0.9 * 60),
          rgbNode(config.baseColor),
          rgbNode(brighten(config.baseColor, 0.7)),
        ),
        rgbNode(config.baseColor),
      );

    case 'neutron':
      return motion.neutron(config.baseColor, (config.neutronSpeed as number | undefined) ?? 1.5);

    case 'cascade':
      // Cascade: bands of light falling to the hilt over a 10% background.
      return bandsNode(config, [config.baseColor, dimmed(config.baseColor, 0.1), dimmed(config.baseColor, 0.1)], 3, 0.75);

    case 'gravity':
      return motion.gravity(config.baseColor);

    case 'moire':
      // Moiré: two grids of slightly different pitch drift against each other.
      // Stripes of stripes multiplies them, as MoireStyle does.
      {
        const drift = ((config.spatialWaveSpeed as number | undefined) ?? 20) / 100;
        const pitch = (config.spatialWaveFrequency as number | undefined) ?? 7;
        const dark = dimmed(config.baseColor, 0.06);
        const grid = bandsNode(config, [config.baseColor, dark], pitch, 1 / (drift * 0.5));
        return bandsNode(config, [grid, dark], pitch + 0.5, -1 / (drift * 0.4));
      }

    case 'torrent':
      // Torrent — rapid cascading streams of light, hilt-to-tip with
      // swing modulation. ProffieOS shape uses Stripes<> + SwingSpeed
      // for the swing-boosted speed:
      //   Mix<SwingSpeed<400>,
      //       Stripes<1500, 1500, dimBase, base>,
      //       Stripes<800, 3000, dimBase, brightenedBase>>
      // Slow stream at idle (1500-period scrolling 1500 ms/cycle)
      // morphs to fast stream on swing (800-period at 3000 ms/cycle).
      // SwingSpeed<400> = 400-ms decay window — same as `cinder`.
      {
        const dim = {
          r: Math.round(config.baseColor.r * 0.08),
          g: Math.round(config.baseColor.g * 0.08),
          b: Math.round(config.baseColor.b * 0.08),
        };
        return templateNode(
          'mix',
          'Mix',
          templateNode('function', 'SwingSpeed', intNode(400)),
          templateNode(
            'color',
            'Stripes',
            intNode(1500),
            intNode(1500),
            rgbNode(dim),
            rgbNode(config.baseColor),
          ),
          templateNode(
            'color',
            'Stripes',
            intNode(800),
            intNode(3000),
            rgbNode(dim),
            rgbNode(brighten(config.baseColor, 0.6)),
          ),
        );
      }

    case 'vortex':
      // Vortex: two strands with dark gaps between them, turning twice a second.
      {
        const gap = dimmed(config.baseColor, 0.06);
        const turns = (config.spatialWaveFrequency as number | undefined) ?? 4;
        return bandsNode(config, [base, rgbNode(gap), edge, rgbNode(gap)], turns, 0.5);
      }

    case 'tidal':
      return motion.tidal(config.baseColor);

    case 'mirage':
      // Mirage: heat haze ripples that dim the color a little.
      return templateNode('color', 'BrownNoiseFlicker', base, rgbNode(dimmed(config.baseColor, 0.7)), intNode(30));

    case 'nebula':
      return motion.nebula(config.baseColor, (colors, cycles, seconds) => bandsNode(config, colors, cycles, seconds));

    case 'automata':
      return motion.automata(config.baseColor, (config.generationSpeed as number | undefined) ?? 8);

    case 'rollingStar':
      return motion.rollingStar(config.baseColor);

    case 'fury':
      return motion.fury(config.baseColor, config.gradientEnd);

    case 'kyberDial':
      return motion.kyberDial(config.baseColor);

    case 'soundMeter':
      return motion.soundMeter(config.baseColor, config.edgeColor);

    case 'storm':
      return motion.storm(config.baseColor);

    case 'resonance':
      return motion.resonance(config.baseColor);

    case 'heartbeat':
      return motion.heartbeat(config.baseColor);

    case 'duality':
      return motion.duality(config.baseColor, config.gradientEnd);

    case 'hourglass':
      return motion.hourglass(config.baseColor);

    case 'highStriker':
      return motion.highStriker(config.baseColor);

    case 'kineticBattery':
      return motion.kineticBattery(config.baseColor, config.gradientEnd);

    case 'battleScars':
      return motion.battleScars(config.baseColor);

    case 'meltdown':
      return motion.meltdown(config.baseColor, config.lockupColor, config.lockupPosition);

    case 'zen':
      return motion.zen(config.baseColor, config.gradientEnd);

    case 'frequency':
      return motion.frequency(config.baseColor, config.gradientEnd);

    case 'comet':
      return motion.comet(config.baseColor);

    case 'livingDarksaber':
      return motion.livingDarksaber(config.baseColor);

    case 'dragonsBreath':
      return motion.dragonsBreath(config.baseColor, config.gradientEnd);

    case 'ghost':
      return motion.ghost(config.baseColor);

    case 'twoSpells':
      return motion.twoSpells(config.baseColor);

    case 'fuelGauge':
      return motion.fuelGauge(config.baseColor);

    case 'combo':
      return motion.combo(config.baseColor);

    case 'echo':
      return motion.echo(config.baseColor, config.gradientEnd);

    case 'lightPainter':
      return motion.lightPainter(config.baseColor);

    default:
      // Default to stable style
      return templateNode(
        'color',
        'AudioFlicker',
        base,
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(16384),
          rgbNode(config.baseColor),
          rawNode('White'),
        ),
      );
  }
}

// ─── Shimmer ───

/**
 * Largest LED-to-LED step of the shimmer noise (32768 = full range). Gives
 * ripples of about 15 LEDs, like the engine styles; smaller steps make the
 * whole blade flicker at once.
 */
const SHIMMER_GRADE = 12000;

/** Engine styles that dim each LED by up to `shimmer`. */
const SHIMMER_DIMS: ReadonlySet<string> = new Set([
  'stable',
  'unstable',
  'gradient',
  'painted',
  'prism',
]);

/**
 * `AlphaL<Color, Scale<BrownNoiseF<Int<grade>>, Int<0>, Int<shimmer>>>` right
 * above the base style, or null when the style shows no shimmer. The other
 * engine styles ignore `shimmer` (gravity's ±12% of it is not visible), so
 * they get no layer and cost no flash, unless a route drives it.
 */
function buildShimmerLayer(config: BladeConfig): StyleNode | null {
  const amount = Math.round(clamp01(config.shimmer) * 32768);
  const routed = live(config, 'shimmer') !== null;
  if (!(amount > 0) && !routed) return null;

  let toward: StyleNode;
  if (SHIMMER_DIMS.has(config.style) || (routed && config.style !== 'rotoscope')) {
    toward = rawNode('Black');
  } else if (config.style === 'rotoscope') {
    // RotoscopeStyle shimmers toward its brighter core instead.
    const { r, g, b } = config.baseColor;
    toward = rgbNode({ r: Math.min(255, r + 80), g: Math.min(255, g + 80), b: Math.min(255, b + 80) });
  } else {
    return null;
  }
  return templateNode(
    'template',
    'AlphaL',
    toward,
    templateNode(
      'function',
      'Scale',
      templateNode('function', 'BrownNoiseF', intTemplateNode(SHIMMER_GRADE)),
      intTemplateNode(0),
      dial(config, 'shimmer', (v) => clamp01(v) * 32768),
    ),
  );
}

// ─── Swing reaction ───

/**
 * What a swing adds to any style, right above it and below the effects:
 * a second color (`motionSwingColorShift`) and extra light
 * (`motionSwingBrighten`, 0-100).
 */
function buildSwingLayers(config: BladeConfig): StyleNode[] {
  const swing = swingAmount(config);
  const layers: StyleNode[] = [];
  if (config.motionSwingColorShift) {
    layers.push(templateNode('template', 'AlphaL', rgbNode(config.motionSwingColorShift), swing));
  }
  if (isOn(config, 'motionSwingBrighten')) {
    const light = dial(config, 'motionSwingBrighten', (v) => clamp01(v / 100) * 32768);
    layers.push(
      templateNode(
        'template',
        'AlphaL',
        rawNode('White'),
        templateNode('function', 'Scale', swing, intTemplateNode(0), light),
      ),
    );
  }
  layers.push(...(lookLayers(config, 'swing', config.swingLookColor ?? DEFAULT_SWING_COLOR) ?? []));
  return layers;
}

// ─── Preon ───

/**
 * Preon flash, fired by ProffieOS on EFFECT_PREON just before ignition:
 *   TransitionEffectL<TrConcat<TrInstant, Rgb<preon>, TrFade<ms>>, EFFECT_PREON>
 *
 * Goes ABOVE InOutTrL: the blade is still off during preon, and InOutTrL
 * paints everything below it black.
 */
function buildPreonLayer(config: BladeConfig): StyleNode | null {
  if (!config.preonEnabled) return null;
  return templateNode(
    'template',
    'TransitionEffectL',
    templateNode(
      'transition',
      'TrConcat',
      rawNode('TrInstant'),
      rgbNode(config.preonColor ?? config.baseColor),
      templateNode('transition', 'TrFade', intNode(config.preonMs ?? 300)),
    ),
    rawNode('EFFECT_PREON'),
  );
}

// ─── Effect Layers ───

export const DEFAULT_DRAG_COLOR: RGB = { r: 255, g: 150, b: 0 };
export const DEFAULT_LIGHTNING_COLOR: RGB = { r: 100, g: 100, b: 255 };
export const DEFAULT_MELT_COLOR: RGB = { r: 255, g: 200, b: 0 };

function buildEffectLayers(config: BladeConfig): StyleNode[] {
  const layers: StyleNode[] = [];
  // Light painting: the blast button starts it, and the jolt at the end of a
  // swing can count as a clash. Their flashes would be in the photo.
  const dark = waitsInTheDark(config);
  /** Adds the look chosen for this effect; false means: build the plain one. */
  const chosen = (effect: LookEffect, color: RGB): boolean => {
    if (dark && (effect === 'blast' || effect === 'clash' || effect === 'stab')) return true;
    const look = lookLayers(config, effect, color);
    if (look) layers.push(...look);
    return look !== null;
  };
  chosen('force', config.forceColor ?? DEFAULT_FORCE_COLOR);

  // ── Stab layer (v0.10.0) ──
  // Stab is not emitted in the baseline preset output. When `stabPosition`
  // is set the user has opted into a spatial stab flash, so we emit a
  // TransitionEffectL that fires on EFFECT_STAB with a Bump-masked flash.
  // Uses clashColor as the stab flash tint (matches ProffieOS convention —
  // stab is a localised "impact" feel, visually close to clash).
  if (chosen('stab', config.clashColor)) {
    // Drawn by the chosen look.
  } else if (typeof config.stabPosition === 'number') {
    const pos = positionToProffie(clamp01(config.stabPosition));
    const size = positionToProffie(clamp01(config.stabRadius ?? 0.2));
    layers.push(
      templateNode(
        'template',
        'TransitionEffectL',
        templateNode(
          'transition',
          'TrConcat',
          rawNode('TrInstant'),
          templateNode(
            'template',
            'AlphaL',
            rgbNode(config.clashColor),
            templateNode(
              'function',
              'Bump',
              intTemplateNode(pos),
              intTemplateNode(size),
            ),
          ),
          templateNode('transition', 'TrFade', intNode(200)),
        ),
        rawNode('EFFECT_STAB'),
      ),
    );
  }

  // ── Blast layer ──
  // When `blastPosition` is set, wrap BlastL in AlphaL<..., Bump<Int<pos>, Int<16384>>>
  // so deflects concentrate around the placed position rather than spreading
  // uniformly. 16384 = half a blade — wide enough to feel punchy but still
  // localised. Without blastPosition, emit the bare BlastL (byte-identical to
  // pre-v0.3.0 output so existing presets don't see a diff).
  if (chosen('blast', config.blastColor)) {
    // Drawn by the chosen look.
  } else if (typeof config.blastPosition === 'number') {
    const pos = positionToProffie(clamp01(config.blastPosition));
    const waveSize = positionToProffie(clamp01(config.blastRadius ?? 0.5));
    layers.push(
      templateNode(
        'template',
        'AlphaL',
        templateNode('template', 'BlastL', rgbNode(config.blastColor)),
        templateNode(
          'function',
          'Bump',
          intTemplateNode(pos),
          intTemplateNode(waveSize),
        ),
      ),
    );
  } else {
    layers.push(
      templateNode('template', 'BlastL', rgbNode(config.blastColor)),
    );
  }

  // Clash layer
  if (!chosen('clash', config.clashColor)) {
    layers.push(
      templateNode('template', 'SimpleClashL', rgbNode(config.clashColor), intNode(40)),
    );
  }

  // Unstable Kylo clash overlay (v0.15.x effects priority 5)
  // Adds a second SimpleClashL emitting bright white with extended duration
  // (60ms vs the standard 40ms) on top of the standard clash. Reads as the
  // crossguard "white spark spray" Kylo signature on real ProffieOS hardware
  // — a longer-fade white flash overlays the colored clash flash.
  // Hardware-fidelity (per docs/HARDWARE_FIDELITY_PRINCIPLE.md): the 1D LED
  // strip can't render actual particle motion in 2D space, so the canonical
  // approximation is the extended-duration white clash. The visualizer's
  // `UnstableKyloEffect` simulates the spark trajectories for richer preview
  // but the physically-flashed config is this template.
  if (config.unstableKylo === true && !dark) {
    layers.push(
      templateNode(
        'template',
        'SimpleClashL',
        rawNode('White'),
        intNode(60),
      ),
    );
  }

  // Lockup Normal
  // When `lockupPosition` is set the user has placed the lockup spatially
  // (Edit Mode), so emit the real OS7 `ResponsiveLockupL<>` primitive with
  // TOP/BOTTOM/SIZE args. Otherwise emit the non-positional LockupTrL so
  // existing presets continue to produce identical byte-for-byte output.
  if (config.style === 'meltdown') {
    // The style draws its own lockup.
  } else if (chosen('lockup', config.lockupColor)) {
    // Drawn by the chosen look.
  } else if (typeof config.lockupPosition === 'number') {
    const pos = positionToProffie(clamp01(config.lockupPosition));
    const size = positionToProffie(clamp01(config.lockupRadius ?? 0.12));
    const half = Math.round(size / 2);
    // TOP/BOTTOM are emitted symmetrically around `pos` without clamping to
    // [0, 32768]; ProffieOS handles out-of-range at render time, and keeping
    // them symmetric is what makes the round-trip
    // `(top+bottom)/2 → position` recovery work at the edges (position=0 or 1).
    const top = pos + half;
    const bottom = pos - half;
    layers.push(
      templateNode(
        'template',
        'ResponsiveLockupL',
        templateNode('template', 'AudioFlickerL', rgbNode(config.lockupColor)),
        rawNode('TrInstant'),
        templateNode('transition', 'TrFade', intNode(300)),
        intTemplateNode(top),
        intTemplateNode(bottom),
        intTemplateNode(size),
      ),
    );
  } else {
    layers.push(
      templateNode(
        'template',
        'LockupTrL',
        templateNode('template', 'AudioFlickerL', rgbNode(config.lockupColor)),
        rawNode('TrInstant'),
        templateNode('transition', 'TrFade', intNode(300)),
        rawNode('SaberBase::LOCKUP_NORMAL'),
      ),
    );
  }

  // Drag lockup
  // When `dragPosition` is set, wrap the LockupTrL in AlphaL<..., Bump<>>
  // so drag energy concentrates at the placed position rather than
  // covering the entire blade contact zone.
  const dragColor = config.dragColor ?? DEFAULT_DRAG_COLOR;
  const dragLayer = templateNode(
    'template',
    'LockupTrL',
    templateNode('template', 'AudioFlickerL', rgbNode(dragColor)),
    rawNode('TrInstant'),
    templateNode('transition', 'TrFade', intNode(400)),
    rawNode('SaberBase::LOCKUP_DRAG'),
  );
  if (chosen('drag', dragColor)) {
    // Drawn by the chosen look.
  } else if (typeof config.dragPosition === 'number') {
    const pos = positionToProffie(clamp01(config.dragPosition));
    const size = positionToProffie(clamp01(config.dragRadius ?? 0.15));
    layers.push(
      templateNode(
        'template',
        'AlphaL',
        dragLayer,
        templateNode(
          'function',
          'Bump',
          intTemplateNode(pos),
          intTemplateNode(size),
        ),
      ),
    );
  } else {
    layers.push(dragLayer);
  }

  // Lightning block lockup
  const lightningColor = config.lightningColor ?? DEFAULT_LIGHTNING_COLOR;
  if (!chosen('lightning', lightningColor)) layers.push(
    templateNode(
      'template',
      'LockupTrL',
      templateNode(
        'color',
        'Stripes',
        intNode(3000),
        intNode(-3500),
        rgbNode(lightningColor),
        rawNode('White'),
        rgbNode({ r: 50, g: 50, b: 200 }),
      ),
      rawNode('TrInstant'),
      templateNode('transition', 'TrFade', intNode(500)),
      rawNode('SaberBase::LOCKUP_LIGHTNING_BLOCK'),
    ),
  );

  // Melt lockup
  const meltColor = config.meltColor ?? DEFAULT_MELT_COLOR;
  const meltLayer = templateNode(
    'template',
    'LockupTrL',
    // Only the tip melts. AlphaL leaves the rest of the blade showing; a
    // Mix with Black would blank it.
    templateNode(
      'template',
      'AlphaL',
      templateNode(
        'mix',
        'Mix',
        templateNode('function', 'NoisySoundLevel'),
        rgbNode(meltColor),
        rawNode('White'),
      ),
      templateNode(
        'function',
        'SmoothStep',
        intTemplateNode(26000),
        intTemplateNode(4000),
      ),
    ),
    rawNode('TrInstant'),
    templateNode('transition', 'TrFade', intNode(500)),
    rawNode('SaberBase::LOCKUP_MELT'),
  );
  if (chosen('melt', meltColor)) {
    // Drawn by the chosen look.
  } else if (typeof config.meltPosition === 'number') {
    const pos = positionToProffie(clamp01(config.meltPosition));
    const size = positionToProffie(clamp01(config.meltRadius ?? 0.18));
    layers.push(
      templateNode(
        'template',
        'AlphaL',
        meltLayer,
        templateNode(
          'function',
          'Bump',
          intTemplateNode(pos),
          intTemplateNode(size),
        ),
      ),
    );
  } else {
    layers.push(meltLayer);
  }

  return layers;
}

// ─── Ignition / Retraction Transitions ───
// Delegates to the canonical table in transitionMap.ts so forward and inverse
// paths stay collocated. Unknown IDs fall through to `TrWipe<ms>` for
// ignition (hilt → tip) and `TrWipeIn<ms>` for retraction (tip → hilt).

import { CUSTOM_CURVE, ignitionFromID, retractionFromID, takesPace } from './transitionMap.js';
import { readCurve, readPace, type CurvePoints, type Easing, type Pace } from './pace.js';
import { positionToProffie, clamp01 } from './astBinding.js';

/**
 * Fett263 dual-mode ignition/retraction: if `dualModeIgnition` is set, the
 * blade picks between two transitions based on `BladeAngle<>`. Otherwise
 * fall back to the single-mode transition map lookup.
 *
 * Emitted shape (dual mode):
 *   TrSelect<Scale<IsLessThan<BladeAngle<>,Int<T>>,Int<1>,Int<0>>, down, up>
 *
 * Where `down` is used when the blade is pointed below the threshold and
 * `up` above it. TrSelect takes an index (value % count), so the angle has
 * to be turned into 0 or 1 first: a raw BladeAngle<> would pick whichever
 * transition matched the angle's lowest bit.
 */

/** Same default as `BladeEngine.resolveSegmentIgnition`. */
const DEFAULT_ANGLE_THRESHOLD = 0.3;

/** 0 while the blade points below the configured threshold, 1 above it. */
function buildUpDownSelector(config: BladeConfig): StyleNode {
  // Editor angle -1 (down) … 1 (up) → BladeAngle<> 0 … 32768.
  const configured = config.ignitionAngleThreshold;
  const angle = typeof configured === 'number' ? configured : DEFAULT_ANGLE_THRESHOLD;
  const threshold = Math.round(clamp01((angle + 1) / 2) * 32768);
  return templateNode(
    'function',
    'Scale',
    templateNode(
      'function',
      'IsLessThan',
      templateNode('function', 'BladeAngle'),
      intTemplateNode(threshold),
    ),
    intTemplateNode(1),
    intTemplateNode(0),
  );
}

/** The pace one of the design's ignitions (or retractions) runs at, null for an even one. */
export function paceOf(config: BladeConfig, direction: 'ignition' | 'retraction', id: string): Pace | null {
  if (id === CUSTOM_CURVE) return readCurve(config[`${direction}Curve`]);
  const pace = readPace(config[`${direction}Easing`]);
  const takes = takesPace(id, direction);
  return takes.any && (takes.bounce || pace?.kind !== 'bounce') ? pace : null;
}

interface OnOff {
  transition: StyleNode;
  /** Flashes and sparks of the user's own steps, above `InOutTrL`. */
  layers: StyleNode[];
}

/** How the blade comes on or goes out: one way, or one per hilt direction. */
function buildOnOff(config: BladeConfig, direction: 'ignition' | 'retraction'): OnOff {
  const igniting = direction === 'ignition';
  const [id, up, down, ms, steps] = igniting
    ? [config.ignition, config.ignitionUp, config.ignitionDown, config.ignitionMs, config.ignitionSteps]
    : [config.retraction, config.retractionUp, config.retractionDown, config.retractionMs, config.retractionSteps];
  const fromID = igniting ? ignitionFromID : retractionFromID;
  const pace = (choice: string) => paceOf(config, direction, choice);
  const built = usesSteps(config, direction) ? buildSteps(steps, direction, ms) : null;
  const make = (choice: string) => (choice === BUILT && built ? built.transition : fromID(choice, ms, pace(choice)));

  let transition: StyleNode;
  let layers = built?.layers ?? [];
  if (config.dualModeIgnition && (up || down)) {
    const selector = buildUpDownSelector(config);
    const [whenDown, whenUp] = [down ?? id, up ?? id];
    transition = templateNode('transition', 'TrSelect', selector, make(whenDown), make(whenUp));
    if (whenDown !== whenUp) layers = onlyWhen(layers, selector, whenDown === BUILT ? 0 : 1);
  } else {
    transition = make(id);
  }

  if (!readSoundMatch(config)[direction]) return { transition, layers };
  const effect = igniting ? 'EFFECT_IGNITION' : 'EFFECT_RETRACTION';
  return {
    transition: stretchToSound(transition, effect, ms),
    layers: layers.map((layer) => ({ ...stretchToSound(layer, 'this layer', ms), editRole: null })),
  };
}

// ─── Main Builder ───

/**
 * Build a complete ProffieOS style AST from a BladeConfig.
 *
 * The resulting tree structure is:
 *   StylePtr<
 *     Layers<
 *       BaseStyle,
 *       AlphaL<...>       (shimmer, when the style has any)
 *       BlastL<...>,
 *       SimpleClashL<...>,
 *       LockupTrL<...>  (normal)
 *       LockupTrL<...>  (drag)
 *       LockupTrL<...>  (lightning)
 *       LockupTrL<...>  (melt)
 *       InOutTrL<ignition, retraction>
 *       TransitionEffectL<..., EFFECT_PREON>  (when preon is on)
 *     >
 *   >()
 */
export interface BuildOptions {
  /** Wrap the editable colors in RgbArg for Fett263 Edit Mode. */
  editMode?: boolean;
  /** For the app's own blade: start with the phase being edited. */
  preview?: boolean;
}

/** A blade that is on: base, own layers?, shimmer?, shading?, swing?, ends?, reactions?, effects... */
function bladeLayers(config: BladeConfig): StyleNode[] {
  const shimmer = buildShimmerLayer(config);
  return [
    refineBase(config, withColorRoutes(buildBaseStyle)),
    ...customLayers(config, buildBaseStyle),
    ...(shimmer ? [shimmer] : []),
    ...shadingLayers(config),
    ...buildSwingLayers(config),
    ...endLayers(config),
    ...reactionLayers(config, buildBaseStyle),
    ...matchEffectSounds(buildEffectLayers(config), config),
  ];
}

export function buildAST(config: BladeConfig, options?: BuildOptions): StyleNode {
  const phases = phaseLayers(config, bladeLayers, options?.preview ?? false);
  const ignition = buildOnOff(config, 'ignition');
  const retraction = buildOnOff(config, 'retraction');

  // InOutTrL layer
  const inOutLayer = templateNode(
    'wrapper',
    'InOutTrL',
    ignition.transition,
    retraction.transition,
  );

  const preonLayer = buildPreonLayer(config);

  // Layers<blade or phases, InOutTrL, own steps?, preon?>
  const layersNode = templateNode(
    'template',
    'Layers',
    ...(phases ?? bladeLayers(config)),
    inOutLayer,
    ...ignition.layers,
    ...retraction.layers,
    ...(preonLayer ? [preonLayer] : []),
  );

  // StylePtr<Layers<...>>(), with colors as RgbArg in Edit Mode
  return {
    type: 'wrapper',
    name: 'StylePtr',
    // Edit Mode has one set of colors, so with phases they stay as designed.
    args: [shortenStyle(options?.editMode && !phases ? wrapEditModeArgs(layersNode, config) : layersNode, litPartOf(config))],
  };
}

// ─── Edit Mode Wrapping ───
//
// Every use of an editable color becomes `RgbArg<X_COLOR_ARG, Rgb<…>>`.
// Which argument depends on the layer the color sits in, not on its value:
// two roles may share a color, and one role may use its color many times.

type EditableColor = readonly [color: RGB | undefined, configKey: EditColorKey];

const LOCKUP_ROLES: Readonly<Record<string, EditColorKey>> = {
  'SaberBase::LOCKUP_NORMAL': 'lockupColor',
  'SaberBase::LOCKUP_DRAG': 'dragColor',
  'SaberBase::LOCKUP_LIGHTNING_BLOCK': 'lightningColor',
  'SaberBase::LOCKUP_MELT': 'meltColor',
};

/** The editable role of an effect layer, or null if it has none. */
function editRoleOf(layer: StyleNode): EditColorKey | null {
  if (layer.editRole !== undefined) return layer.editRole;
  const look = lookLayerRole(layer);
  if (look) return look;
  switch (layer.name) {
    case 'BlastL':
      return 'blastColor';
    case 'SimpleClashL':
      return 'clashColor';
    case 'ResponsiveLockupL':
      return 'lockupColor';
    case 'LockupTrL':
      return LOCKUP_ROLES[layer.args[3]?.name ?? ''] ?? null;
    case 'TransitionEffectL':
      return layer.args[1]?.name === 'EFFECT_PREON' ? 'preonColor' : 'stabColor';
    case 'AlphaL': // spatial placement wraps the layer proper
      return layer.args[0] ? editRoleOf(layer.args[0]) : null;
    default:
      return null;
  }
}

/** Wrap every `Rgb<>` below `node` that shows one of `colors`. */
function wrapColors(node: StyleNode, colors: readonly EditableColor[]): StyleNode {
  if (node.name === 'Rgb' && node.args.length === 3) {
    const shown = node.args.map((a) => a.name).join(',');
    const match = colors.find(([c]) => c && `${c.r},${c.g},${c.b}` === shown);
    return match
      ? templateNode('color', 'RgbArg', rawNode(editColorArgName(match[1])), node)
      : node;
  }
  if (node.args.length === 0) return node;
  return { ...node, args: node.args.map((a) => wrapColors(a, colors)) };
}

/** Wrap all colors of an effect layer; its fixed accents stay literal. */
function wrapEffectLayer(layer: StyleNode, config: BladeConfig): StyleNode {
  const role = editRoleOf(layer);
  if (role === null) return layer;
  const roleColors: Record<string, RGB | undefined> = {
    blastColor: config.blastColor,
    clashColor: config.clashColor,
    lockupColor: config.lockupColor,
    dragColor: config.dragColor ?? DEFAULT_DRAG_COLOR,
    lightningColor: config.lightningColor ?? DEFAULT_LIGHTNING_COLOR,
    meltColor: config.meltColor ?? DEFAULT_MELT_COLOR,
    preonColor: config.preonColor ?? config.baseColor,
    stabColor: config.clashColor, // the stab flash borrows the clash color
  };
  return wrapColors(layer, [[roleColors[role], role]]);
}

/** `layers` is the `Layers<>` node built by `buildAST`. */
function wrapEditModeArgs(layers: StyleNode, config: BladeConfig): StyleNode {
  const [base, ...rest] = layers.args;
  if (!base) return layers;
  const baseColors: EditableColor[] = [
    [config.baseColor, 'baseColor'],
    [config.gradientEnd, 'gradientEnd'],
  ];
  return {
    ...layers,
    args: [wrapColors(base, baseColors), ...rest.map((l) => wrapEffectLayer(l, config))],
  };
}

export type { BladeConfig, RGB };
