// ─── AST Builder ───
// Converts a BladeConfig into a ProffieOS style AST (StyleNode tree).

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
function bandsNode(config: BladeConfig, colors: RGB[], cycles: number, seconds: number): StyleNode {
  const run = 341 * colors.length;
  const leds = config.ledCount > 0 ? config.ledCount : DEFAULT_LED_COUNT;
  const width = Math.max(1, Math.round((50000 * leds) / (run * Math.max(0.1, cycles))));
  const speed = Number.isFinite(seconds) ? Math.round((run * 1024 * 333) / (seconds * 1e6)) : 0;
  return templateNode('color', 'Stripes', intNode(width), intNode(speed), ...colors.map(rgbNode));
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
        intNode(4),
        templateNode('template', 'FireConfig', intNode(200), intNode(2500), intNode(6)),
      );

    case 'fire':
      // StyleFire<Rgb, Rgb<255,200,50>, 0, 3, FireConfig<100,2000,5>>
      return templateNode(
        'color',
        'StyleFire',
        base,
        rgbNode({ r: 255, g: 200, b: 50 }),
        intNode(0),
        intNode(3),
        templateNode('template', 'FireConfig', intNode(100), intNode(2000), intNode(5)),
      );

    case 'pulse':
      // Pulsing<Rgb, Mix<Int<8000>, Rgb, White>, 3000>
      return templateNode(
        'color',
        'Pulsing',
        base,
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(8000),
          rgbNode(config.baseColor),
          rawNode('White'),
        ),
        intNode(3000),
      );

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
      // Gradient<Rgb, Rgb_end>, or the user's own stops. The engine's slow
      // drift along the blade has no ProffieOS equivalent; this one holds.
      const stops = gradientStopColors(config);
      return stops
        ? templateNode('color', 'Gradient', ...stops.map(rgbNode))
        : templateNode('color', 'Gradient', base, gradEnd);
    }

    case 'darksaber':
      // Mandalorian Darksaber — 1D-hardware-accurate approximation of the
      // 2D-outlined blade. Canonical ProffieOS shape (see Fett263 libraries):
      //   Gradient<White, Rgb<5,5,5>, Rgb<5,5,5>, White>
      // Gradient<> interpolates between 4 color stops across the blade:
      // white at position 0 (emitter), near-black at 1/3 and 2/3, white at
      // position 1 (tip). That's the Darksaber on real Neopixel hardware —
      // see docs/HARDWARE_FIDELITY_PRINCIPLE.md.
      return templateNode(
        'color',
        'Gradient',
        rawNode('White'),
        rgbNode({ r: 5, g: 5, b: 5 }),
        rgbNode({ r: 5, g: 5, b: 5 }),
        rawNode('White'),
      );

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
      const brightTip = brighten(config.baseColor, 0.6);
      const dimHilt = {
        r: Math.round(config.baseColor.r * 0.6),
        g: Math.round(config.baseColor.g * 0.6),
        b: Math.round(config.baseColor.b * 0.6),
      };
      const chargedGradient = templateNode(
        'color',
        'Gradient',
        rgbNode(dimHilt),
        rgbNode(brightTip),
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
      return templateNode(
        'color',
        'StyleFire',
        base,
        edge,
        intNode(0),
        intNode(5),
        templateNode('template', 'FireConfig', intNode(4), intNode(2500), intNode(8)),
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

    case 'imageScroll': {
      // Sample image at evenly-spaced columns, emit as multi-stop Gradient<>
      const imgData = config.imageData as Uint8Array | undefined;
      const imgW = (config.imageWidth as number) ?? 0;
      const imgH = (config.imageHeight as number) ?? 0;
      if (!imgData || imgW === 0 || imgH === 0) {
        return templateNode('color', 'Gradient', base, gradEnd);
      }
      // Sample ~12 evenly-spaced columns at the blade midpoint row
      const sampleCount = Math.min(12, imgW);
      const midRow = Math.floor(imgH / 2);
      const sampleColors: StyleNode[] = [];
      for (let i = 0; i < sampleCount; i++) {
        const col = Math.floor((i / Math.max(1, sampleCount - 1)) * (imgW - 1));
        const idx = (midRow * imgW + col) * 3;
        const color: RGB = {
          r: imgData[idx] ?? 0,
          g: imgData[idx + 1] ?? 0,
          b: imgData[idx + 2] ?? 0,
        };
        sampleColors.push(rgbNode(color));
      }
      if (sampleColors.length === 1) return sampleColors[0]!;
      return templateNode('color', 'Gradient', ...sampleColors);
    }

    case 'painted': {
      // Map colorPositions to a multi-stop Gradient<>
      const colorPositions = (config.colorPositions as Array<{ position: number; color: RGB; width: number }>) ?? [];
      if (colorPositions.length === 0) {
        return templateNode('color', 'Gradient', base, gradEnd);
      }
      const sorted = [...colorPositions].sort((a, b) => a.position - b.position);
      const gradientArgs: StyleNode[] = sorted.map((cp) => rgbNode(cp.color));
      if (gradientArgs.length === 1) {
        // Single region — solid color
        return gradientArgs[0];
      }
      return templateNode('color', 'Gradient', ...gradientArgs);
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
      // Candle — warm gradient with per-pixel noise flicker that
      // intensifies near the tip. ProffieOS shape:
      //   BrownNoiseFlicker<
      //     Gradient<Rgb<255,140,40>, Rgb<255,80,10>>,  // base candle gradient
      //     White,                                       // flicker top
      //     50>                                          // intensity
      // BrownNoiseFlicker<> is a documented ProffieOS template that
      // produces 1/f-style "brown-noise" intensity wobble — perfect
      // candle-flame proxy on real hardware. Color hardcodes warm
      // candle palette (the canvas style does the same internally).
      return templateNode(
        'color',
        'BrownNoiseFlicker',
        templateNode(
          'color',
          'Gradient',
          rgbNode({ r: 255, g: 140, b: 40 }),
          rgbNode({ r: 255, g: 80, b: 10 }),
        ),
        rawNode('White'),
        intNode(50),
      );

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
      // Data Stream — pseudo-random packets racing hilt→tip over a dim
      // base. ProffieOS shape:
      //   Stripes<2000, -3000, Mix<Int<8000>, Black, baseColor>, brightAccent>
      // 2000-pixel stripe period scrolling at -3000 ms/cycle (negative =
      // hilt-to-tip direction) creates the packet effect. Dim base
      // (8000/32768 ≈ 25% brightness) over the accent stripes gives the
      // characteristic "data flowing on a faded backbone" look.
      return templateNode(
        'color',
        'Stripes',
        intNode(2000),
        intNode(-3000),
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(8000),
          rawNode('Black'),
          rgbNode(config.baseColor),
        ),
        rgbNode(brighten(config.baseColor, 0.7)),
      );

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
      // Neutron — fast bright point bouncing along the blade with
      // phosphor-persistence trail. ProffieOS shape:
      //   Mix<Sin<Int<90>>, Mix<Int<8000>, Black, baseColor>, White>
      // NeutronStyle crosses the blade `neutronSpeed` (1.5) times a second,
      // so 90 RPM pulses once per crossing; outer Mix toggles
      // between dim base (8000/32768 ≈ 25%) and white at sin peaks
      // for the "neutron passing through" highlight. Real-hardware
      // approximation of the 1D-canvas neutron — the canvas style's
      // moving "point" maps to the sin-driven brightness peak.
      return templateNode(
        'mix',
        'Mix',
        sinNode(((config.neutronSpeed as number | undefined) ?? 1.5) * 60),
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(8000),
          rawNode('Black'),
          rgbNode(config.baseColor),
        ),
        rawNode('White'),
      );

    case 'cascade':
      // Cascade — waterfall of bright bands flowing tip-to-hilt over a
      // dim base. The canvas style runs 8 random gravity-accelerated
      // Gaussians; the 1D-Neopixel approximation is a scrolling stripe
      // pattern with negative direction (= tip-to-hilt motion):
      //   Stripes<2500, -2000, Mix<Int<3300>, Black, base>, brightenedBase>
      // 2500-pixel stripe period; dim-base background (3300/32768 ≈ 10%)
      // mirrors the canvas's 10% dim BG; -2000 scroll = waterfall direction.
      return templateNode(
        'color',
        'Stripes',
        intNode(2500),
        intNode(-2000),
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(3300),
          rawNode('Black'),
          rgbNode(config.baseColor),
        ),
        rgbNode(brighten(config.baseColor, 0.7)),
      );

    case 'gravity':
      // Gravity — color pools toward the down-pointing end of the blade.
      // ProffieOS shape uses BladeAngle<> as the modulator:
      //   Mix<BladeAngle<>, GradientTipBright, GradientHiltBright>
      // BladeAngle<> is 0 pointing straight down and 32768 straight up
      // (functions/blade_angle.h). Pointing down picks Mix's first color
      // (pool at the tip), pointing up its second (pool at the hilt).
      // This is the same composer pattern used by
      // `bladeCharge`. Sigma + EMA smoothing in the canvas style aren't
      // representable here; the approximation is "directional pool"
      // without the smoothing.
      {
        const bright = brighten(config.baseColor, 0.6);
        const dim = {
          r: Math.round(config.baseColor.r * 0.3),
          g: Math.round(config.baseColor.g * 0.3),
          b: Math.round(config.baseColor.b * 0.3),
        };
        return templateNode(
          'mix',
          'Mix',
          templateNode('function', 'BladeAngle'),
          templateNode('color', 'Gradient', rgbNode(dim), rgbNode(bright)),
          templateNode('color', 'Gradient', rgbNode(bright), rgbNode(dim)),
        );
      }

    case 'moire':
      // Moiré — interference pattern from two overlapping frequency
      // grids. The canvas style multiplies two sines at slightly
      // different frequencies. ProffieOS shape:
      //   Mix<Sin<Int<6>>, dimBase, Mix<Sin<Int<5>>, base, brightenedBase>>
      // MoireStyle drifts its two grids at 0.5x and 0.4x of the wave speed
      // (0.1 and 0.08 Hz by default): slow beating interference.
      // The nested Mix multiplies (not literally — ProffieOS Mix is
      // linear) but the resulting visual pattern is the honest moiré
      // approximation for 1D Neopixel hardware.
      {
        const drift = ((config.spatialWaveSpeed as number | undefined) ?? 20) / 100;
        const dim = {
          r: Math.round(config.baseColor.r * 0.06),
          g: Math.round(config.baseColor.g * 0.06),
          b: Math.round(config.baseColor.b * 0.06),
        };
        return templateNode(
          'mix',
          'Mix',
          sinNode(drift * 0.5 * 60),
          rgbNode(dim),
          templateNode(
            'mix',
            'Mix',
            sinNode(drift * 0.4 * 60),
            rgbNode(config.baseColor),
            rgbNode(brighten(config.baseColor, 0.5)),
          ),
        );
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
      // Vortex — swirling spiral with two interlocked helices, twist-
      // modulated rotation. ProffieOS shape uses Stripes<> with the
      // edge color (defaulting to a brightened base) as the secondary
      // strand. The canvas's two 180°-offset spirals reduce on 1D
      // hardware to a two-color stripe alternation:
      //   Stripes<1800, 1500, base, edgeColor>
      // Twist-modulated speed isn't representable here without a
      // TwistAngle wrapper — left as constant 1500 ms/cycle.
      return templateNode(
        'color',
        'Stripes',
        intNode(1800),
        intNode(1500),
        base,
        edge,
      );

    case 'tidal':
      // Tidal — ocean waves with foam crests, swing-modulated wave
      // behavior. ProffieOS shape uses Mix<SwingSpeed,...> to switch
      // between calm and choppy stripes, with white "foam" peaks:
      //   Mix<SwingSpeed<500>,
      //       Stripes<6000, 2500, base, Mix<Int<24000>, base, White>>,
      //       Stripes<2500, 4000, base, White>>
      // Calm (idle): long 6000-pixel wave period scrolling 2500 ms,
      // foam peaks at 75% white (24000/32768). Choppy (high swing):
      // short 2500-pixel period at 4000 ms with full white crests.
      return templateNode(
        'mix',
        'Mix',
        templateNode('function', 'SwingSpeed', intNode(500)),
        templateNode(
          'color',
          'Stripes',
          intNode(6000),
          intNode(2500),
          base,
          templateNode(
            'mix',
            'Mix',
            intTemplateNode(24000),
            rgbNode(config.baseColor),
            rawNode('White'),
          ),
        ),
        templateNode(
          'color',
          'Stripes',
          intNode(2500),
          intNode(4000),
          base,
          rawNode('White'),
        ),
      );

    case 'mirage':
      // Mirage — desert heat haze with shimmering distortion. The canvas
      // style multiplies two perpendicular noise fields. ProffieOS shape
      // approximates the shimmer with BrownNoiseFlicker<> over a warm
      // gradient:
      //   BrownNoiseFlicker<Gradient<baseColor, brightenedBase>, White, 30>
      // 30/255 intensity gives the subtle wobble characteristic of heat
      // haze without overwhelming the base color.
      return templateNode(
        'color',
        'BrownNoiseFlicker',
        templateNode(
          'color',
          'Gradient',
          base,
          rgbNode(brighten(config.baseColor, 0.4)),
        ),
        rawNode('White'),
        intNode(30),
      );

    case 'nebula':
      // Nebula — churning interstellar gas with star-birth flares. The
      // canvas style multi-layers noise + sparkle. ProffieOS shape:
      //   AudioFlicker<
      //     Mix<Int<16000>, baseColor, brightenedBase>,
      //     White>
      // Audio-driven flicker over a mid-bright nebula base color gives
      // the "churning gas" feel; AudioFlicker<>'s default behavior
      // sparkles brighter peaks (the star-birth flares) when sound is
      // active. 1D-Neopixel-accurate approximation of the canvas
      // 2D-cloud illusion.
      return templateNode(
        'color',
        'AudioFlicker',
        templateNode(
          'mix',
          'Mix',
          intTemplateNode(16000),
          rgbNode(config.baseColor),
          rgbNode(brighten(config.baseColor, 0.6)),
        ),
        rawNode('White'),
      );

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
 * they get no layer and cost no flash.
 */
function buildShimmerLayer(config: BladeConfig): StyleNode | null {
  const amount = Math.round(clamp01(config.shimmer) * 32768);
  if (!(amount > 0)) return null;

  let toward: StyleNode;
  if (SHIMMER_DIMS.has(config.style)) {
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
      intTemplateNode(amount),
    ),
  );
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

const DEFAULT_DRAG_COLOR: RGB = { r: 255, g: 150, b: 0 };
const DEFAULT_LIGHTNING_COLOR: RGB = { r: 100, g: 100, b: 255 };
const DEFAULT_MELT_COLOR: RGB = { r: 255, g: 200, b: 0 };

function buildEffectLayers(config: BladeConfig): StyleNode[] {
  const layers: StyleNode[] = [];

  // ── Stab layer (v0.10.0) ──
  // Stab is not emitted in the baseline preset output. When `stabPosition`
  // is set the user has opted into a spatial stab flash, so we emit a
  // TransitionEffectL that fires on EFFECT_STAB with a Bump-masked flash.
  // Uses clashColor as the stab flash tint (matches ProffieOS convention —
  // stab is a localised "impact" feel, visually close to clash).
  if (typeof config.stabPosition === 'number') {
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
  if (typeof config.blastPosition === 'number') {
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
  layers.push(
    templateNode('template', 'SimpleClashL', rgbNode(config.clashColor), intNode(40)),
  );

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
  if (config.unstableKylo === true) {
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
  if (typeof config.lockupPosition === 'number') {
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
  if (typeof config.dragPosition === 'number') {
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
  layers.push(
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
  if (typeof config.meltPosition === 'number') {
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

import { ignitionFromID, retractionFromID } from './transitionMap.js';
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

function buildIgnitionTransition(config: BladeConfig): StyleNode {
  if (config.dualModeIgnition && (config.ignitionUp || config.ignitionDown)) {
    const up = ignitionFromID(
      config.ignitionUp ?? config.ignition,
      config.ignitionMs,
    );
    const down = ignitionFromID(
      config.ignitionDown ?? config.ignition,
      config.ignitionMs,
    );
    return templateNode(
      'transition',
      'TrSelect',
      buildUpDownSelector(config),
      down,
      up,
    );
  }
  return ignitionFromID(config.ignition, config.ignitionMs);
}

function buildRetractionTransition(config: BladeConfig): StyleNode {
  if (config.dualModeIgnition && (config.retractionUp || config.retractionDown)) {
    const up = retractionFromID(
      config.retractionUp ?? config.retraction,
      config.retractionMs,
    );
    const down = retractionFromID(
      config.retractionDown ?? config.retraction,
      config.retractionMs,
    );
    return templateNode(
      'transition',
      'TrSelect',
      buildUpDownSelector(config),
      down,
      up,
    );
  }
  return retractionFromID(config.retraction, config.retractionMs);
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
}

export function buildAST(config: BladeConfig, options?: BuildOptions): StyleNode {
  const baseStyle = buildBaseStyle(config);
  const effectLayers = buildEffectLayers(config);
  const ignitionTr = buildIgnitionTransition(config);
  const retractionTr = buildRetractionTransition(config);

  // InOutTrL layer
  const inOutLayer = templateNode(
    'wrapper',
    'InOutTrL',
    ignitionTr,
    retractionTr,
  );

  const shimmerLayer = buildShimmerLayer(config);
  const preonLayer = buildPreonLayer(config);

  // Layers<base, shimmer?, effects..., InOutTrL, preon?>
  const layersNode = templateNode(
    'template',
    'Layers',
    baseStyle,
    ...(shimmerLayer ? [shimmerLayer] : []),
    ...effectLayers,
    inOutLayer,
    ...(preonLayer ? [preonLayer] : []),
  );

  // StylePtr<Layers<...>>(), with colors as RgbArg in Edit Mode
  return {
    type: 'wrapper',
    name: 'StylePtr',
    args: [options?.editMode ? wrapEditModeArgs(layersNode, config) : layersNode],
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
