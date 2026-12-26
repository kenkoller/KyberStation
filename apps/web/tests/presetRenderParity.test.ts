// ─── Differential render gate — every gallery preset ─────────────────
//
// The editor renders every preset by generating its ProffieOS style code
// and evaluating that template per LED (template-eval, the default render
// mode since v0.23.0). Nothing in CI exercised that pipeline across the
// gallery, and three shipped bugs would each have tripped one of the
// invariants below:
//
//   • v0.23.1 white-out (#357) — every blade rendered pure white
//     → "an ignited blade is not a white-out"
//   • lockup rendered nothing under template-eval
//     → "a lockup trigger changes pixels"
//   • ignition / retraction styles were never drawn (blade snapped fully
//     lit, stayed fully lit through retraction)
//     → "ignition / retraction are drawn"
//
// For each of the ALL_PRESETS entries the sweep: generates the style code,
// renders it through a BladeEngine in template-eval mode (asserting it
// really took the template path rather than silently falling back to the
// parameter engine), ignites, holds a lockup, releases it, and retracts.
// A second engine runs in lockstep — same seeded Math.random, same frames —
// so the lockup comparison is exact rather than fighting flicker noise.
//
// For solid `stable` presets the template-eval colour is also compared
// against the parameter engine (the pre-v0.23 approximation) within a
// documented tolerance.
//
// Allowlists: a preset that legitimately violates an invariant is listed
// by id with the reason, never by weakening the check for everyone. Each
// allowlist states its premise and the suite verifies that premise still
// holds, so entries cannot silently rot.
//
// Runtime: one sweep in beforeAll (~4–5 s locally for 500 presets); the
// individual invariant tests only read the recorded measurements and list
// every offending preset in their failure message.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ALL_PRESETS, type Preset } from '@kyberstation/presets';
import { generateStyleCode } from '@kyberstation/codegen';
import { BladeEngine, type BladeConfig, type EngineRenderPath } from '@kyberstation/engine';
import type { ModulationPayload } from '@kyberstation/engine';
import {
  bladeStats,
  hueDistance,
  installSeededRandom,
  presetBladeConfig,
  singleBladeTopology,
  toHsv,
  type BladeStats,
  type SeededRandom,
} from './presetRenderHarness';

// ─── Allowlists ───────────────────────────────────────────────────────

/**
 * `neutron` style: a single travelling particle over a dark blade. Whole-
 * blade brightness is dominated by where the particle happens to be, so
 * "mostly lit" and brightness ratios between states say nothing about the
 * ignition / retraction mask. (The mask itself is pinned for every
 * ignition and retraction by the engine's templateEvalIgnition test.)
 */
const SPARSE_PARTICLE_PRESETS: ReadonlySet<string> = new Set([
  'creative-astral-projection',
  'creative-shooting-star',
  'creative-neutron-drift',
  'showcase-neutron-star',
  'pop-myth-cu-chulainn-stream',
  'interactive-ghost', // a few random glints on a nearly dark blade
]);

/** Near-white base colour — a (near-)white blade is the intended look. */
const NEAR_WHITE_PRESETS: ReadonlySet<string> = new Set([
  'pop-anime-tengen-nichirin',
  'pop-harry-potter-lumos-maxima',
]);

// ─── Tolerances ───────────────────────────────────────────────────────

/** Ignited-blade share of LEDs that must be visibly lit. */
const MIN_LIT_FRACTION = 0.5;
/** Styles that are dark in places by design, as in the engine preview. */
const LIT_FRACTION: Readonly<Record<string, number>> = {
  ember: 0.2, // between its embers
  darksaber: 0.1, // only the ends are white
  livingDarksaber: 0.1, // the same until it is swung
  vortex: 0.3, // between its two strands
  cascade: 0.35, // between its falling bands
};
/**
 * Candle light and the ends of the Darksaber wander at random, so two blades
 * that heard different events stay a little apart (RGB steps per LED). Each end
 * of the Darksaber moves over 5% of the blade: at most 2 × 0.05 × 765. A lockup
 * that stayed would be hundreds per LED.
 */
const DRIFT_PER_LED: Readonly<Record<string, number>> = { candle: 6, darksaber: 76 };
/** Candle light can brighten while retracting. */
const CANDLE_FLARE = 1.25;
/** Transitions with a light of their own, which can outshine the blade halfway. */
const TRANSITION_GLOW: Readonly<Record<string, number>> = {
  collision: 1.1, // the two halves meet in a flash
  smoulder: 1.35, // the blade burns down to embers
  sever: 1.15, // the cut ends glow
};
/** White sparks and flashes: over a black blade they are brighter than the lit blade itself. */
const WHITE_TRANSITIONS: ReadonlySet<string> = new Set(['sparks-first', 'ping-pong', 'squeeze']);
const outshinesTheBlade = (m: Measurement, transition: string) => m.config.style === 'darksaber' && WHITE_TRANSITIONS.has(transition);
/**
 * Collider's sparks meet every four seconds, and Statues changes color at
 * random. Two of them drift apart, and one can flash while it turns off.
 */
const CHANGES_BY_ITSELF: ReadonlySet<string> = new Set(['original-collider', 'original-statues']);
/** A design written as code: its style field says nothing about the look, and most of them act by themselves. */
const isCode = (m: Measurement) => Boolean(m.config.importedRawCode);
/** Share of pure-white LEDs that counts as a white-out. */
const WHITE_OUT_FRACTION = 0.9;
/** Brightness (vs. steady ON) above which a mid-transition frame looks "fully lit". */
const MID_TRANSITION_MAX_RATIO = 0.9;
/** Brightness (vs. ON) allowed at 10% remaining extension during retraction. */
const LATE_RETRACTION_MAX_RATIO = 0.6;
/**
 * LEDs that must change when a lockup is held. The two lockstep engines
 * are bit-identical apart from the held lockup (same seeded randomness,
 * same frames, and triggering the lockup consumes no randomness), so ANY
 * per-channel difference is lockup output — a false positive is
 * impossible, and the shipped bug produced exactly zero change. A larger
 * threshold would wrongly flag presets whose lockup colour is deliberately
 * close to the base: creative-dark-mode locks up in 50,50,60 over a
 * 30,30,40 blade (~3–5 per channel), legends-corran-horn-silver in
 * 200,210,230 over 220,225,240.
 */
const MIN_LOCKUP_CHANGED_LEDS = 3;
const LOCKUP_CHANNEL_THRESHOLD = 1;

/**
 * Template-eval vs parameter engine, solid `stable` presets. The codegen
 * emits `AudioFlicker<base, Mix<Int<16384>, base, White>>`, which flickers
 * TOWARD WHITE (less saturated, brighter), while the engine's StableStyle
 * shimmer DARKENS the base colour. So the two agree on hue but differ
 * systematically in saturation and value. Observed across all 152 stable
 * presets on 2026-09-28: max hue Δ 0.6°, max |Δsat| 0.22, max |Δvalue| 45.
 */
const STABLE_PARITY = {
  maxHueDelta: 3, // degrees
  maxSaturationDelta: 0.3,
  maxValueDelta: 60, // 0-255
  /** Hue is meaningless for near-grey colours; skip the hue check below this saturation. */
  minSaturationForHue: 0.25,
} as const;

// ─── Sweep ────────────────────────────────────────────────────────────

const DT = 20; // ms per frame
const SETTLE_FRAMES = 10; // after reaching ON
const LOCKUP_FRAMES = 20;
const RELEASE_FRAMES = 40; // 800 ms: a 300 ms fade, then hotter lockup flames leave the blade
const SLOW_RELEASE = ['ember', 'cinder', 'meltdown']; // flames that drift, and a blade that cools for 2.5 s
const SLOW_RELEASE_FRAMES = 160;
const SIPHON_RELEASE_FRAMES = 440; // it keeps the stolen color for 8.5 s
const MAX_FRAMES = 500; // guard against a state machine that never settles

interface Measurement {
  preset: Preset;
  config: BladeConfig;
  codegenError: string | null;
  /** Render path at steady ON. */
  path: EngineRenderPath;
  on: BladeStats | null;
  /** Mean ON colour averaged over the settle frames. */
  onMean: [number, number, number] | null;
  /** Brightness at the first IGNITING frame with extension ≥ 0.4, vs ON. */
  midIgnitionRatio: number | null;
  /** Lit LEDs in that same frame, vs ON. */
  midIgnitionLitRatio: number | null;
  lockupChangedLeds: number;
  /** Sum of |Δ| between the lockup engine and the reference after release + fade. */
  lockupResidue: number;
  /** Brightness at the first RETRACTING frame with extension ≤ 0.5, vs ON. */
  midRetractionRatio: number | null;
  /** Brightness at the first RETRACTING frame with extension ≤ 0.1, vs ON. */
  lateRetractionRatio: number | null;
  reachedOff: boolean;
  offBrightness: number;
}

function changedLeds(a: Uint8Array, b: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 3) {
    const d = Math.max(
      Math.abs(a[i]! - b[i]!),
      Math.abs(a[i + 1]! - b[i + 1]!),
      Math.abs(a[i + 2]! - b[i + 2]!),
    );
    if (d >= LOCKUP_CHANNEL_THRESHOLD) n++;
  }
  return n;
}

function absDiff(a: Uint8Array, b: Uint8Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i]! - b[i]!);
  return d;
}

function measure(preset: Preset, presetIndex: number, rng: SeededRandom): Measurement {
  const config = presetBladeConfig(preset);
  const m: Measurement = {
    preset,
    config,
    codegenError: null,
    path: 'off',
    on: null,
    onMean: null,
    midIgnitionRatio: null,
    midIgnitionLitRatio: null,
    lockupChangedLeds: 0,
    lockupResidue: 0,
    midRetractionRatio: null,
    lateRetractionRatio: null,
    reachedOff: false,
    offBrightness: -1,
  };

  let code: string;
  try {
    code = generateStyleCode(config, { comments: false });
  } catch (err) {
    m.codegenError = err instanceof Error ? err.message : String(err);
    return m;
  }

  const topology = singleBladeTopology(config.ledCount ?? 144);
  const ref = new BladeEngine(topology);
  const lock = new BladeEngine(topology);
  ref.setPreviewTemplate(code);
  lock.setPreviewTemplate(code);

  let frame = 0;
  const seedFor = (f: number) => presetIndex * 100_003 + f;
  const stepBoth = () => {
    rng.seed(seedFor(frame));
    ref.update(DT, config);
    rng.seed(seedFor(frame));
    lock.update(DT, config);
    frame++;
  };

  // ── Ignition ──
  ref.ignite(config);
  lock.ignite(config);
  let midIgnition: BladeStats | null = null;
  while (ref.state !== 'on' && frame < MAX_FRAMES) {
    stepBoth();
    if (midIgnition === null && ref.state === 'igniting' && ref.extendProgress >= 0.4) {
      midIgnition = bladeStats(ref.getPixels());
    }
  }
  const mean: [number, number, number] = [0, 0, 0];
  let onBrightness = 1; // the brightest settled frame: flicker dims others
  for (let i = 0; i < SETTLE_FRAMES; i++) {
    stepBoth();
    const s = bladeStats(ref.getPixels());
    onBrightness = Math.max(onBrightness, s.brightness);
    mean[0] += s.mean[0] / SETTLE_FRAMES;
    mean[1] += s.mean[1] / SETTLE_FRAMES;
    mean[2] += s.mean[2] / SETTLE_FRAMES;
  }
  m.path = ref.lastRenderPath;
  m.on = bladeStats(ref.getPixels());
  m.onMean = mean;
  if (midIgnition) {
    m.midIgnitionRatio = midIgnition.brightness / onBrightness;
    m.midIgnitionLitRatio = midIgnition.lit / Math.max(1, m.on.lit);
  }

  // ── Lockup (held on `lock` only) ──
  lock.triggerEffect('lockup', { position: 0.5 });
  // Flicker follows the sound, so it is off in some frames: keep the most.
  for (let i = 0; i < LOCKUP_FRAMES; i++) {
    stepBoth();
    m.lockupChangedLeds = Math.max(m.lockupChangedLeds, changedLeds(ref.getPixels(), lock.getPixels()));
  }
  lock.releaseEffect('lockup');
  const releaseFrames = preset.id === 'original-siphon' ? SIPHON_RELEASE_FRAMES
    : SLOW_RELEASE.includes(config.style) ? SLOW_RELEASE_FRAMES : RELEASE_FRAMES;
  for (let i = 0; i < releaseFrames; i++) stepBoth();
  m.lockupResidue = absDiff(ref.getPixels(), lock.getPixels());

  // ── Retraction (reference engine only) ──
  ref.retract();
  const retractStart = frame;
  while (ref.state !== 'off' && frame - retractStart < MAX_FRAMES) {
    rng.seed(seedFor(frame));
    ref.update(DT, config);
    frame++;
    if (ref.state !== 'retracting') continue;
    const p = ref.extendProgress;
    if (m.midRetractionRatio === null && p <= 0.5) {
      m.midRetractionRatio = bladeStats(ref.getPixels()).brightness / onBrightness;
    }
    if (m.lateRetractionRatio === null && p <= 0.1) {
      m.lateRetractionRatio = bladeStats(ref.getPixels()).brightness / onBrightness;
    }
  }
  m.reachedOff = ref.state === 'off';
  m.offBrightness = bladeStats(ref.getPixels()).brightness;
  return m;
}

/** Steady-ON mean colour of a preset rendered by the parameter engine. */
function parameterEngineMean(m: Measurement, presetIndex: number, rng: SeededRandom): [number, number, number] {
  const engine = new BladeEngine(singleBladeTopology(m.config.ledCount ?? 144));
  engine.setRenderMode('proffie');
  engine.ignite(m.config);
  let frame = 0;
  while (engine.state !== 'on' && frame < MAX_FRAMES) {
    rng.seed(presetIndex * 100_003 + frame++);
    engine.update(DT, m.config);
  }
  const mean: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < SETTLE_FRAMES; i++) {
    rng.seed(presetIndex * 100_003 + frame++);
    engine.update(DT, m.config);
    const s = bladeStats(engine.getPixels());
    mean[0] += s.mean[0] / SETTLE_FRAMES;
    mean[1] += s.mean[1] / SETTLE_FRAMES;
    mean[2] += s.mean[2] / SETTLE_FRAMES;
  }
  return mean;
}

let measurements: Measurement[] = [];
const parameterMeans = new Map<string, [number, number, number]>();
let restoreRandom: (() => void) | null = null;
let sweepMs = 0;
let sweepCpuMs = 0;

beforeAll(() => {
  const { rng, restore } = installSeededRandom();
  restoreRandom = restore;
  const t0 = performance.now();
  const cpu0 = process.cpuUsage();
  measurements = ALL_PRESETS.map((preset, i) => measure(preset, i, rng));
  measurements.forEach((m, i) => {
    if (m.config.style === 'stable' && m.onMean) {
      parameterMeans.set(m.preset.id, parameterEngineMean(m, i, rng));
    }
  });
  sweepMs = performance.now() - t0;
  const cpu = process.cpuUsage(cpu0);
  sweepCpuMs = (cpu.user + cpu.system) / 1000;
}, 120_000);

afterAll(() => {
  restoreRandom?.();
});

function offenders(pred: (m: Measurement) => string | null): string[] {
  const out: string[] = [];
  for (const m of measurements) {
    const why = pred(m);
    if (why) out.push(`${m.preset.id} (${m.config.style}): ${why}`);
  }
  return out;
}

const fmt = (x: number | null) => (x === null ? 'n/a' : x.toFixed(2));

// ─── Invariants ───────────────────────────────────────────────────────

describe(`preset render gate — ${ALL_PRESETS.length} presets through codegen → template-eval`, () => {
  it('swept every preset', () => {
    expect(measurements.length).toBe(ALL_PRESETS.length);
    // Visible in the test output for CI-time tracking.
    console.info(
      `[presetRenderParity] swept ${measurements.length} presets in ${sweepMs.toFixed(0)} ms ` +
        `(${sweepCpuMs.toFixed(0)} ms CPU)`,
    );
  });

  it('every preset generates code that parses and renders through template-eval', () => {
    const bad = offenders((m) => {
      if (m.codegenError) return `codegen threw: ${m.codegenError}`;
      if (m.path !== 'template-eval') return `rendered via '${m.path}' (template did not parse or was not used)`;
      return null;
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('an ignited blade is not black', () => {
    const bad = offenders((m) => {
      if (!m.on) return 'never reached ON';
      // Ghost's glow at rest is below the "lit" level, and it can be between glints.
      // Glow Stick lights dark, until you hit something.
      if (m.preset.id === 'coded-glow-stick') return null;
      // Words in the air show in a swing only. fullLength.test.ts swings them.
      if (m.config.style === 'inTheAir') return m.on.lit === 0 ? null : `${m.on.lit} LEDs lit while it is held still`;
      if (m.config.style === 'ghost' ? m.on.brightness === 0 : m.on.lit === 0) return 'no LED lit';
      if (!isCode(m) && !SPARSE_PARTICLE_PRESETS.has(m.preset.id) && m.on.lit < m.on.count * (LIT_FRACTION[m.config.style] ?? MIN_LIT_FRACTION)) {
        return `only ${m.on.lit}/${m.on.count} LEDs lit`;
      }
      return null;
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('an ignited blade is not a white-out', () => {
    const bad = offenders((m) => {
      if (!m.on || NEAR_WHITE_PRESETS.has(m.preset.id)) return null;
      return m.on.white >= m.on.count * WHITE_OUT_FRACTION
        ? `${m.on.white}/${m.on.count} LEDs pure white (base ${JSON.stringify(m.config.baseColor)})`
        : null;
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('the ignition is drawn (mid-ignition blade is not fully lit)', () => {
    const bad = offenders((m) => {
      if (SPARSE_PARTICLE_PRESETS.has(m.preset.id) || outshinesTheBlade(m, m.config.ignition)) return null;
      if (m.midIgnitionRatio === null) return `no mid-ignition frame observed (ignitionMs=${m.config.ignitionMs})`;
      // Both must look fully lit: a pulsing style can be brighter with half
      // its LEDs on than it is, lit end to end, at the bottom of a pulse.
      const fullyLit = Math.min(m.midIgnitionRatio, m.midIgnitionLitRatio ?? 1);
      return fullyLit >= MID_TRANSITION_MAX_RATIO * (TRANSITION_GLOW[m.config.ignition] ?? 1)
        ? `mid-ignition brightness ${fmt(m.midIgnitionRatio)}× ON (ignition '${m.config.ignition}')`
        : null;
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('a lockup trigger changes pixels', () => {
    const bad = offenders((m) =>
      m.lockupChangedLeds < MIN_LOCKUP_CHANGED_LEDS
        ? `lockup changed only ${m.lockupChangedLeds} LEDs`
        : null,
    );
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('a released lockup fades out completely', () => {
    // A hue that turns with the sound keeps where it got to. The two blades
    // heard different (random) sound during the lockup, so they stay apart.
    const hueFollowsSound = (m: Measurement) =>
      (m.config.modulation as ModulationPayload | undefined)?.bindings.some((b) => b.source === 'sound' && b.target === 'colorHueShiftSpeed') ?? false;
    const bad = offenders((m) =>
      !isCode(m) && !hueFollowsSound(m) && !CHANGES_BY_ITSELF.has(m.preset.id) && m.lockupResidue > (m.on?.count ?? 0) * (DRIFT_PER_LED[m.config.style] ?? 0) ? `lockup residue ${m.lockupResidue} after ${RELEASE_FRAMES * DT} ms` : null,
    );
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('the retraction is drawn and reaches dark', () => {
    const bad = offenders((m) => {
      if (!m.reachedOff) return 'never reached OFF';
      if (m.offBrightness !== 0) return `OFF blade not dark (brightness ${m.offBrightness})`;
      if (isCode(m) || SPARSE_PARTICLE_PRESETS.has(m.preset.id) || CHANGES_BY_ITSELF.has(m.preset.id) || outshinesTheBlade(m, m.config.retraction)) return null;
      const flare = Math.max(m.config.style === 'candle' ? CANDLE_FLARE : 1, TRANSITION_GLOW[m.config.retraction] ?? 1);
      if (m.midRetractionRatio === null || m.midRetractionRatio >= MID_TRANSITION_MAX_RATIO * flare) {
        return `mid-retraction brightness ${fmt(m.midRetractionRatio)}× ON (retraction '${m.config.retraction}')`;
      }
      if (m.lateRetractionRatio === null || m.lateRetractionRatio >= LATE_RETRACTION_MAX_RATIO * flare) {
        return `late-retraction brightness ${fmt(m.lateRetractionRatio)}× ON (retraction '${m.config.retraction}')`;
      }
      return null;
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('stable presets match the parameter engine within the documented tolerance', () => {
    expect(parameterMeans.size).toBeGreaterThan(100);
    const bad = offenders((m) => {
      const paramMean = parameterMeans.get(m.preset.id);
      if (!paramMean || !m.onMean || isCode(m)) return null;
      const t = toHsv(m.onMean);
      const p = toHsv(paramMean);
      const problems: string[] = [];
      if (
        t.s >= STABLE_PARITY.minSaturationForHue &&
        p.s >= STABLE_PARITY.minSaturationForHue &&
        hueDistance(t.h, p.h) > STABLE_PARITY.maxHueDelta
      ) {
        problems.push(`hue ${t.h.toFixed(1)}° vs ${p.h.toFixed(1)}°`);
      }
      if (Math.abs(t.s - p.s) > STABLE_PARITY.maxSaturationDelta) {
        problems.push(`saturation ${t.s.toFixed(2)} vs ${p.s.toFixed(2)}`);
      }
      if (Math.abs(t.v - p.v) > STABLE_PARITY.maxValueDelta) {
        problems.push(`value ${t.v.toFixed(0)} vs ${p.v.toFixed(0)}`);
      }
      return problems.length ? `template-eval vs parameter engine: ${problems.join(', ')}` : null;
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('allowlist entries exist and still match their stated premise', () => {
    const byId = new Map(ALL_PRESETS.map((p) => [p.id, p]));
    const stale: string[] = [];
    for (const id of SPARSE_PARTICLE_PRESETS) {
      const p = byId.get(id);
      if (!p) stale.push(`${id}: not in ALL_PRESETS`);
      else if (!['neutron', 'ghost'].includes(p.config.style)) stale.push(`${id}: style is '${p.config.style}', not 'neutron' or 'ghost'`);
    }
    for (const id of NEAR_WHITE_PRESETS) {
      const p = byId.get(id);
      const c = p?.config.baseColor;
      if (!p || !c) stale.push(`${id}: not in ALL_PRESETS`);
      else if (Math.min(c.r, c.g, c.b) < 235) stale.push(`${id}: base ${JSON.stringify(c)} is not near-white`);
    }
    expect(stale, stale.join('\n')).toEqual([]);
  });
});
