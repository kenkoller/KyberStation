// ─── Core Types ───

export interface RGB {
  r: number; // 0-255
  g: number;
  b: number;
}

export enum BladeState {
  OFF = 'off',
  /** ProffieOS 7+ pre-ignition flash — blade tints to preonColor before IGNITING. */
  PREON = 'preon',
  IGNITING = 'igniting',
  ON = 'on',
  RETRACTING = 'retracting',
}

// ─── Style System ───

export interface StyleContext {
  time: number;
  swingSpeed: number; // 0-1 normalized
  bladeAngle: number; // -1 to 1
  twistAngle: number; // -1 to 1
  soundLevel: number; // 0-1 normalized
  batteryLevel: number; // 0-1
  /** Clashes since the engine was reset. */
  clashCount?: number;
  /** Blasts since the engine was reset. */
  blastCount?: number;
  /** How hard the last clash was, in g. */
  clashStrength?: number;
  /** Whether a lockup is being held. */
  lockupHeld?: boolean;
  /** The last special ability used, and how many there have been. */
  ability?: { readonly id: UserAbility; readonly count: number };
  /**
   * Pre-ignition flash progress, 0..1. `0` outside the PREON state.
   * Smoothly counts up while PREON is active. The modulation sampler
   * exposes this as the `preon` modulator's raw value (T1.3, 2026-04-29).
   */
  preonProgress: number;
  /**
   * Ignition extend progress, 0..1. `0` outside the IGNITING state.
   * Mirrors `BladeEngine.extendProgress` while IGNITING — useful for
   * effects that ramp during ignition. Modulator id: `ignition`.
   */
  ignitionProgress: number;
  /**
   * Retraction progress, 0..1. `0` outside the RETRACTING state. Counts
   * UP while retracting (1 = fully retracted), so binding `target = X`
   * to `source = retraction` ramps a parameter as the blade pulls back.
   * Modulator id: `retraction`.
   */
  retractionProgress: number;
  config: BladeConfig;
}

export interface BladeStyle {
  id: string;
  name: string;
  description: string;
  /** Returns the color for a given LED position (0-1) at a given time in ms */
  getColor(position: number, time: number, context: StyleContext): RGB;
}

// ─── Effect System ───

export type EffectType =
  | 'clash'
  | 'lockup'
  | 'blast'
  | 'drag'
  | 'melt'
  | 'lightning'
  | 'stab'
  | 'force'
  | 'scatter'
  | 'fragment'
  | 'shockwave'
  | 'ripple'
  | 'freeze'
  | 'overcharge'
  | 'bifurcate'
  | 'invert'
  | 'ghostEcho'
  | 'splinter'
  | 'coronary'
  | 'glitchMatrix'
  | 'siphon'
  | 'unstableKylo'
  | 'change';

/**
 * The Fett263 prop's special abilities while the blade is on:
 * 1 and 2 are hold Power and twist right or left, 3 and 4 the same with Aux.
 */
export type UserAbility = 1 | 2 | 3 | 4;

export interface EffectParams {
  position?: number; // 0-1, where on the blade the effect occurs
  color?: RGB;
  duration?: number; // ms
  /** How hard a clash hits, in g. Left out, each clash is a little different. */
  strength?: number;
  segmentId?: string; // target segment for independent effect scoping
  /**
   * Simulated time (ms, on the engine's `update()` clock) at which the
   * effect fires. `BladeEngine.triggerEffect` stamps this from its own
   * clock; standalone callers may omit it (defaults to 0). Effects never
   * read the wall clock — mixing `performance.now()` into the simulated
   * timeline held a 400 ms clash for as long as the page had been open
   * before the engine was created.
   */
  triggerTime?: number;
}

export interface EffectContext extends StyleContext {
  elapsed: number; // ms since effect triggered
  progress: number; // 0-1, elapsed / duration
}

/** Where an effect activation is on its timeline at a given engine time. */
export interface EffectTiming {
  /** ms since the effect was triggered (simulated clock), never negative. */
  elapsed: number;
  /**
   * 0-1 animation progress. One-shots run elapsed / duration. A held
   * sustained effect parks at the fade-out knee (0.7) so it stays at full
   * strength for as long as it is held; after release it fades from the
   * knee to 1 over the remaining 30% of its duration.
   */
  progress: number;
}

export interface BladeEffect {
  id: string;
  type: EffectType;
  /** Apply effect color modification at a position */
  apply(color: RGB, position: number, context: EffectContext): RGB;
  /** Whether this effect is currently active */
  isActive(): boolean;
  /** Whether this is a sustained effect that is currently held (triggered, not released). */
  isHeld(): boolean;
  /** Trigger the effect */
  trigger(params: EffectParams): void;
  /** Release a sustained effect (lockup, drag, etc.) at simulated time `now`. */
  release(now?: number): void;
  /** Reset the effect to inactive state */
  reset(): void;
  /** Timing of the current activation at simulated time `now`. */
  timing(now: number): EffectTiming;
}

// ─── Ignition System ───

export interface IgnitionContext {
  bladeAngle: number;   // -1 to 1
  swingSpeed: number;   // 0-1
  twistAngle: number;   // -1 to 1
  config?: BladeConfig;
  /**
   * Simulated engine time in ms (the `update()` clock). Time-varying masks
   * (e.g. crackle flicker) should read this instead of the wall clock so
   * the engine stays deterministic under pause / time-scale / tests.
   */
  time?: number;
}

export interface IgnitionAnimation {
  id: string;
  name: string;
  /** Returns visibility mask (0-1) for a position at a given progress (0-1) */
  getMask(position: number, progress: number, context?: IgnitionContext): number;
}

// ─── Layer System ───

export type LayerDirection = 'hilt-to-tip' | 'tip-to-hilt' | 'center-out' | 'edges-in';
/**
 * Layer blend mode. Per `docs/HARDWARE_FIDELITY_PRINCIPLE.md`, the
 * KyberStation visualizer must not show effects the real Proffieboard
 * can't produce. Of the 5 blend modes the engine compositor previously
 * implemented (normal / add / multiply / screen / overlay), only
 * `'normal'` (alpha-over via lerp) round-trips to a ProffieOS template
 * — the codegen always emits `Mix<>` / `AlphaL<>` chains regardless of
 * mode, and ProffieOS has no native `Add` / `Multiply` / `Screen` /
 * `Overlay` color-blend primitives.
 *
 * 2026-04-29: `BlendMode` was tightened to a single literal so the
 * visualizer matches what users actually flash. Persisted layer state
 * with legacy values silently migrates to `'normal'` on load (see
 * `apps/web/stores/layerStore.ts`); glyph decoders coerce too.
 */
export type BlendMode = 'normal';

/** Legacy blend mode union — accepted on read for migration. */
export type LegacyBlendMode = 'normal' | 'add' | 'multiply' | 'screen' | 'overlay';

/**
 * Coerce a legacy blend-mode string into the current single-literal
 * `BlendMode`. Callers reading persisted state / network payloads
 * should funnel through this helper so the migration is consistent.
 *
 * Today this collapses every input to `'normal'` (the only emittable
 * mode). The signature accepts `unknown` so it stays robust against
 * `undefined`, garbage strings, or whatever a future legacy format
 * throws at it. The eslint-disable below intentionally documents that
 * the input is ignored — this function exists for the call-site
 * grep-ability + a single migration choke-point, not for branching.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function migrateBlendMode(_value: unknown): BlendMode {
  return 'normal';
}

/**
 * Coerce arbitrary persisted state into the import-preservation field
 * shape. Drops non-string code, non-number timestamps, and non-string
 * source labels. Used by the bladeStore loadPreset path + glyph
 * decoders so old snapshots without these fields don't crash.
 *
 * Returns a partial object — callers spread it into their target
 * shape rather than receiving a fully-defaulted object, so the
 * "field is absent" semantic (= treat as native) round-trips cleanly.
 */
export function migrateImportFields(value: unknown): {
  importedRawCode?: string;
  importedAt?: number;
  importedSource?: string;
} {
  if (!value || typeof value !== 'object') return {};
  const v = value as Record<string, unknown>;
  const out: { importedRawCode?: string; importedAt?: number; importedSource?: string } = {};
  if (typeof v.importedRawCode === 'string' && v.importedRawCode.length > 0) {
    out.importedRawCode = v.importedRawCode;
  }
  if (typeof v.importedAt === 'number' && Number.isFinite(v.importedAt)) {
    out.importedAt = v.importedAt;
  }
  if (typeof v.importedSource === 'string' && v.importedSource.length > 0) {
    out.importedSource = v.importedSource;
  }
  return out;
}

export interface LayerConfig {
  style: string; // style ID
  direction: LayerDirection;
  opacity: number; // 0-1
  blendMode: BlendMode;
}

// ─── Segment & Topology ───

export type SegmentRole =
  | 'main-blade'
  | 'secondary-blade'
  | 'quillon'
  | 'accent-crystal'
  | 'accent-pommel'
  | 'accent-powercell'
  | 'blade-plug'
  | 'ring';

export type EffectScoping = 'independent' | 'mirror-main' | 'ignore';

export interface SegmentAnimationConfig {
  rotationRPM?: number; // for inquisitor ring rotation
  phase?: number; // phase offset 0-1
}

export interface BladeSegment {
  id: string;
  name: string;
  startLED: number;
  endLED: number;
  direction: 'normal' | 'reverse';
  layers: LayerConfig[];
  ignition: string;
  retraction: string;
  ignitionDelay: number; // ms delay after main ignition
  mirrorOf?: string;
  role: SegmentRole;
  effectScoping: EffectScoping;
  dataPinIndex?: number; // which physical data pin (for codegen)
  /** Soldered to the main blade's data wire, so it shows what the main blade's first LEDs show. */
  copiesMain?: boolean;
  /** Which of the other blades it is, counted from 1, when that isn't its place in the list: side blades on one wire are both the first. */
  look?: number;
  animationConfig?: SegmentAnimationConfig;
}

// ─── Physical Layout (for UI rendering) ───

export interface SegmentSpatialInfo {
  segmentId: string;
  origin: { x: number; y: number }; // normalized, hilt center = 0,0
  angle: number; // degrees from vertical (0 = straight up)
  length: number; // normalized 0-1
}

export interface PhysicalLayout {
  segments: SegmentSpatialInfo[];
  hiltOrigin: { x: number; y: number };
}

// ─── Topology ───

export type TopologyPresetId =
  | 'single'
  | 'folded'
  | 'staff'
  | 'crossguard'
  | 'triple'
  | 'quad-star'
  | 'inquisitor'
  | 'split-blade'
  | 'switched'
  | 'custom';

export interface BladeTopology {
  presetId: TopologyPresetId;
  totalLEDs: number;
  segments: BladeSegment[];
  physicalLayout: PhysicalLayout;
  bladeLength?: string; // e.g., '36"'
  switchModes?: BladeTopology[]; // for "switched" topology
}

// ─── Blade Length Presets ───

export interface BladeLengthConfig {
  inches: number;
  ledCount: number;
  ledsPerInch: number;
}

// CANONICAL SOURCE OF TRUTH for blade length presets across the entire app.
// All web-side consumers (HardwarePanel, BladeHardwarePanel, BladeCanvas,
// SaberWizard, bladeRenderMetrics) derive their tables from this map via
// `apps/web/lib/bladeLengths.ts`. Editing this map is the only sanctioned
// way to change the LED-count <-> inches mapping; do not introduce new
// inline duplicates.
//
// 20" entry uses 3.65 LEDs/inch (rounding tolerance vs the 3.66 used by
// 24"-40"); 73 / 20 = 3.65. Slot kept at 73 LEDs because it was the existing
// boundary in the inferBladeInches piecewise ladder and matches Yoda-class
// shoto presets in the wizard.
// 36" entry uses the WS2812B "1m strip = 144 LEDs" community convention
// rather than strict 3.66 LEDs/inch math (which would give 132). Vendor
// blades labelled "Standard 36-inch" ship with the full 1m / 144-LED
// strip — see PR #96's reverse-direction commit. Picking 132 would mean
// the visualizer disagrees with what users actually flashed.
export const BLADE_LENGTH_PRESETS: Record<string, BladeLengthConfig> = {
  '20"': { inches: 20, ledCount: 73,  ledsPerInch: 3.65 },
  '24"': { inches: 24, ledCount: 88,  ledsPerInch: 3.66 },
  '28"': { inches: 28, ledCount: 103, ledsPerInch: 3.66 },
  '32"': { inches: 32, ledCount: 117, ledsPerInch: 3.66 },
  '36"': { inches: 36, ledCount: 144, ledsPerInch: 4.00 },
  '40"': { inches: 40, ledCount: 147, ledsPerInch: 3.66 },
};

// ─── Easing ───

export type EasingFunction = (t: number) => number;

export interface CubicBezierEasing {
  type: 'cubic-bezier';
  controlPoints: [number, number, number, number]; // [x1, y1, x2, y2]
}

export interface PresetEasing {
  type: 'preset';
  name: string;
}

export type EasingConfig = CubicBezierEasing | PresetEasing;

// ─── Render Mode ───

/**
 * Determines which style/ignition registry the engine uses.
 *
 * - `'proffie'` — full ProffieOS-grade multi-layer rendering with modulation
 *   routing. Uses `STYLE_REGISTRY` + `IGNITION_REGISTRY` / `RETRACTION_REGISTRY`.
 * - `'xenopixel'` — simplified single-style rendering matching the Xenopixel V3
 *   firmware's fixed 8-effect / 10-ignition set. Uses `XENO_STYLE_REGISTRY` +
 *   `XENO_IGNITION_REGISTRY`. Skips modulation routing and multi-layer compositing.
 * - `'template-eval'` — pixel-accurate ProffieOS template evaluation. Evaluates
 *   the raw C++ template string from `BladeConfig.importedRawCode` using the
 *   `@kyberstation/template-eval` interpreter. Produces the same per-LED output
 *   as real ProffieOS firmware. Skips the approximation engine entirely.
 */
export type RenderMode = 'proffie' | 'xenopixel' | 'template-eval';

// ─── Blade Configuration ───

/** Dots for the air, packed and as base64. Same as in codegen's air/picture.ts. */
export interface AirPicture {
  columns: number;
  rows: number;
  colors: RGB[];
  dots: string;
}

/** A word or a picture in the air. Same as in codegen's air/index.ts. */
export interface AirDesign {
  show: 'words' | 'picture';
  text?: string;
  letters?: 'bold' | 'thin' | 'aurebesh';
  drawn?: AirPicture;
  drawnWidth?: number;
  picture?: AirPicture;
  pictureDegrees?: number;
  degrees?: number;
  from?: number;
  to?: number;
  mirror?: boolean;
  starts?: 'blast' | 'swing';
  fill?: 'color' | 'two' | 'rainbow' | 'style';
  fillStyle?: string;
}

/** A style or color stacked on the blade style. Same as in codegen's composition.ts. */
export interface StyleLayer {
  id: string;
  name?: string;
  hidden?: boolean;
  kind: 'color' | 'style' | 'air';
  color: RGB;
  style?: string;
  air?: AirDesign;
  second?: RGB;
  strength: number;
  from: number;
  to: number;
  softness: number;
  moves?: 'none' | 'drift' | 'up' | 'down' | 'tilt' | 'twist' | 'swing' | 'sound';
  speed?: number;
}

/** A step of your own ignition or retraction. Same as in codegen's ignitionBuilder.ts. */
export interface IgnitionStep {
  id: string;
  kind: 'wipe' | 'fade' | 'slide' | 'flash' | 'fill' | 'wave' | 'glow' | 'sparks' | 'flicker' | 'pause';
  start: number;
  length: number;
  from?: 'hilt' | 'tip' | 'center' | 'ends';
  pace?: 'even' | 'faster' | 'slower';
  to?: number;
  color?: RGB;
}

/** "When this happens, do that." Same as in codegen's composition.ts. */
export interface Reaction {
  id: string;
  off?: boolean;
  when:
    | 'clash' | 'hardClash' | 'clashes' | 'blast' | 'stab' | 'force' | 'ignite'
    | 'swing' | 'still' | 'up' | 'down' | 'level' | 'twist'
    | 'lockup' | 'drag' | 'melt' | 'lightning'
    | 'loud' | 'on' | 'battery' | 'often' | 'random';
  amount?: number;
  gradual?: boolean;
  while?: Reaction['when'];
  whileAmount?: number;
  do: 'color' | 'dark' | 'crackle' | 'sparks' | 'flicker' | 'wave' | 'fill' | 'style'
    | 'crack' | 'rings' | 'shards' | 'bounce' | 'bell' | 'freeze' | 'implode' | 'drops';
  color: RGB;
  style?: string;
  place: 'all' | 'spot' | 'new';
  at: number;
  size: number;
  strength: number;
  holdMs: number;
  fadeMs: number;
}

/** One look of several in a preset. Same as in codegen's phases.ts. */
export interface Phase {
  id: string;
  name?: string;
  look: Record<string, unknown>;
}

export interface PhaseSwitch {
  by: 'menu' | 'ability' | Reaction['when'];
  amount?: number;
  fadeMs?: number;
}

/** The light in a crystal chamber. */
export interface CrystalLook {
  look: 'blade' | 'steady' | 'breathe' | 'heartbeat' | 'flicker' | 'off';
  /** Unset takes the blade's color. */
  color?: RGB;
  /** Keep glowing while the blade is off. */
  always?: boolean;
}

/** When a blade lights up. */
export interface BladeStart {
  /** Light up this many ms after the main blade starts. */
  delayMs?: number;
  /** Light up when the main blade is out. Goes before `delayMs`. */
  afterMain?: boolean;
}

/** What one of the other blades has for itself. Same as in codegen's bladeLooks.ts. */
export interface BladeLook {
  /** The settings of a whole look. Unset follows the main blade. */
  look?: Record<string, unknown>;
  /** Unset takes the start of `OtherBlades`. */
  start?: BladeStart;
}

/** How a staff's second blade or a crossguard's side blades differ from the main one. */
export interface OtherBlades extends BladeStart {
  /** For blades that follow the main one. Unset takes its color. */
  color?: RGB;
  /** One for all other blades, or one for each. Null follows the main blade. */
  own?: ReadonlyArray<BladeLook | null>;
  /** While one of them is being edited: which, counted from 1. The design's own fields are that blade's then. */
  editing?: number;
  /** The design as the main blade has it, while another blade is being edited. */
  main?: Record<string, unknown>;
}

export interface BladeConfig {
  name?: string;
  baseColor: RGB;
  clashColor: RGB;
  lockupColor: RGB;
  blastColor: RGB;
  dragColor?: RGB;
  meltColor?: RGB;
  lightningColor?: RGB;
  style: string; // style ID
  ignition: string; // ignition ID
  retraction: string; // retraction ID
  ignitionMs: number;
  retractionMs: number;
  ignitionEasing?: EasingConfig;
  retractionEasing?: EasingConfig;
  shimmer: number; // 0-1
  ledCount: number; // typically 144

  /** How much of the blade is used, from the hilt, 0.2-1. The rest stays dark. */
  litPart?: number;

  /** What the crystal chamber shows, on sabers that have one. Unset copies the blade. */
  crystal?: CrystalLook;

  /** On a saber with more than one blade. Unset copies the main blade. */
  otherBlades?: OtherBlades;

  /**
   * Optional hilt assembly id (graflex / mpp / dooku / etc.). Read by the
   * Saber Card renderer + MiniSaber gallery cards. Not consumed by the
   * BladeEngine itself — it's purely a display-side hint.
   */
  hiltId?: string;

  // ── Import Preservation (2026-05-02) ──
  /**
   * Original ProffieOS C++ style code captured at import time. When present,
   * the codegen path emits this verbatim (with a provenance header comment)
   * instead of regenerating from BladeConfig fields. The "Convert to native"
   * UI clears this field, at which point standard regeneration resumes.
   *
   * Why: Fett263's OS7 Style Library generates ~100+ templates beyond
   * what KyberStation's parser registry covers. Re-emitting from the
   * reconstructed BladeConfig would silently drop any unrecognized
   * structure. Preserving the raw code lets users paste a complex
   * Fett263 config, flash the same code, and tweak basic params via
   * the "Convert to native" path when they're ready to lose fidelity.
   */
  importedRawCode?: string;
  /** Unix timestamp (ms) when `importedRawCode` was captured. Surfaced in the "Imported" banner. */
  importedAt?: number;
  /**
   * Free-form provenance label shown in the import banner. Examples:
   * "Fett263 OS7 Style Library", "Pasted from config.h", "Discord snippet".
   * Optional — UI falls back to a generic "Imported" label when absent.
   */
  importedSource?: string;
  /**
   * Alternate-phase colors recovered by the parser from `ColorChange`,
   * `ColorSelect`, or `ColorChangeL` wrappers in the imported style. The
   * first color goes to `baseColor`; these are the additional phases the
   * preset cycles through on hardware. Surfaced in the import banner so
   * users can see at a glance "this preset has N alt phases" before they
   * click into the live preview. Empty array / undefined when the
   * imported style has no color-change wrapper. Future: visualizer
   * overlay to cycle the live preview between phases.
   */
  altPhaseColors?: RGB[];
  /**
   * Effect events the imported style references — recovered from
   * `TransitionEffectL<EFFECT_TYPE, ...>` and similar layer wrappers.
   * Examples: `EFFECT_PREON`, `EFFECT_BOOT`, `EFFECT_FORCE`,
   * `EFFECT_QUOTE`, `EFFECT_USER1..4`. Surfaced in the import banner so
   * users know which event hooks the preset is wired for. Future:
   * visualizer flash overlays per detected event.
   */
  detectedEffectIds?: string[];

  // ── Spatial Lockup (Edit Mode) ──
  /** Lockup centre position along the blade, 0..1. 0 = hilt, 1 = tip. Undefined = non-positional (runtime default). */
  lockupPosition?: number;
  /** Lockup radius (half-extent in each direction) as a fraction of blade length, 0..1. Default 0.12. */
  lockupRadius?: number;
  /** Drag lockup centre position along the blade (0..1). Undefined = non-positional. */
  dragPosition?: number;
  /** Drag lockup radius (fraction of blade length). Default 0.15. */
  dragRadius?: number;
  /** Melt lockup centre position along the blade (0..1). Undefined = non-positional. */
  meltPosition?: number;
  /** Melt lockup radius (fraction of blade length). Default 0.18. */
  meltRadius?: number;
  /** Stab effect centre position (0..1). Stab is usually centre-initiated. */
  stabPosition?: number;
  /** Stab effect radius (fraction of blade length). Default 0.2. */
  stabRadius?: number;

  // ── Preon (ProffieOS 7+) ──
  /** Enable the PREON effect — a short colour flash that plays BEFORE ignition. */
  preonEnabled?: boolean;
  /** Preon flash colour (falls back to baseColor when unset). */
  preonColor?: RGB;
  /** Preon flash duration in ms. Default 300. */
  preonMs?: number;

  // ── Spatial Blast (Edit Mode extension) ──
  /** When set, blast deflects appear at this position along the blade (0..1). Undefined = random position (default OS behaviour). */
  blastPosition?: number;
  /** Blast wave size as a fraction of blade length, 0..1. Default 0.5 (half blade). */
  blastRadius?: number;

  // Style-specific params
  gradientEnd?: RGB;
  edgeColor?: RGB;
  gradientInterpolation?: 'linear' | 'smooth' | 'step';

  // Blade painting
  colorPositions?: Array<{ position: number; color: RGB; width: number }>;

  // ── Noise Parameters ──
  noiseScale?: number;          // Perlin noise spatial scale (1-100, default 30)
  noiseSpeed?: number;          // Animation speed (0-100, default 20)
  noiseOctaves?: number;        // Fractal detail layers (1-6, default 2)
  noiseTurbulence?: number;     // Distortion amount (0-100, default 0)
  noiseIntensity?: number;      // How much noise affects the blade (0-100, default 0)

  // ── Motion Reactivity ──
  motionSwingSensitivity?: number;  // How much swing affects blade (0-100, default 50)
  motionAngleInfluence?: number;    // How much tilt affects blade (0-100, default 0)
  motionTwistResponse?: number;     // How much twist affects blade (0-100, default 0)
  motionSmoothing?: number;         // Smoothing factor for motion input (0-100, default 0)
  motionSwingColorShift?: RGB;      // Color to shift toward on swing
  motionSwingBrighten?: number;     // Extra light on swing (0-100, default 0)

  // ── Color Dynamics ──
  colorHueShiftSpeed?: number;      // Hue rotation speed (0-100, 0 = static)
  colorSaturationPulse?: number;    // Saturation breathing amount (0-100, default 0)
  colorBrightnessWave?: number;     // Brightness wave amplitude (0-100, default 0)
  colorFlickerRate?: number;        // Random flicker frequency (0-100, default 0)
  colorFlickerDepth?: number;       // How deep flicker dips (0-100, default 30)

  // ── Spatial Pattern ──
  spatialWaveFrequency?: number;    // Wave pattern frequency (1-20, default 3)
  spatialWaveSpeed?: number;        // Wave movement speed (0-100, default 30)
  spatialDirection?: LayerDirection; // Pattern direction
  spatialSpread?: number;           // How wide patterns spread (0-100, default 50)
  spatialPhase?: number;            // Phase offset for multi-blade sync (0-360, default 0)

  // ── Blend & Layer ──
  // 2026-04-29 (Hardware Fidelity tighten): the top-level
  // `blendMode` field on BladeConfig was retired. It was a dead
  // field — never consumed by the codegen, never read by the engine
  // compositor (LayerConfig.blendMode is the live one), only
  // surfaced through ParameterBank's UI. Of the 4 legacy values
  // ('add' / 'multiply' / 'screen' / 'overlay'), none round-tripped
  // to a ProffieOS template. Glyph decoders strip legacy
  // blendMode values silently. See docs/HARDWARE_FIDELITY_PRINCIPLE.md.
  blendSecondaryStyle?: string;     // Optional second style to blend with
  blendSecondaryAmount?: number;    // Mix amount for secondary (0-100, default 0)
  blendMaskType?: 'none' | 'gradient' | 'noise' | 'wave'; // Mask pattern between layers

  // ── Your own layers and reactions ──
  // Exported by packages/codegen/src/composition.ts, which defines the fields.
  layers?: StyleLayer[];
  reactions?: Reaction[];

  // ── Phases: several looks in one preset; see packages/codegen/src/phases.ts ──
  phases?: Phase[];
  /** The one this design holds. */
  phase?: number;
  phaseSwitch?: PhaseSwitch;

  // ── Looks for the combat effects and swings ──
  // Look ids and slider values per effect (clash, blast, stab, force, lockup,
  // drag, melt, lightning, swing). packages/codegen/src/effectLooks.ts has the
  // list; unset or unknown means the plain effect.
  effectLooks?: Partial<Record<string, string>>;
  effectLookSettings?: Partial<Record<string, Record<string, number>>>;
  forceColor?: RGB;                 // Color of a Force look (default light blue)
  swingLookColor?: RGB;             // Color of a swing look (default white)

  // ── Your own ignition and retraction ──
  // Used when `ignition` / `retraction` is 'built'. Times are % of
  // ignitionMs / retractionMs. Exported by codegen's ignitionBuilder.ts.
  ignitionSteps?: IgnitionStep[];
  retractionSteps?: IgnitionStep[];
  // Lengths that follow the sound font; see codegen's soundMatch.ts.
  matchSound?: { ignition?: boolean; retraction?: boolean; blast?: boolean; clash?: boolean };

  // ── Tip & Emitter ──
  tipColor?: RGB;                   // Different color at blade tip
  tipLength?: number;               // How far tip color extends (0-50, % of blade, default 10)
  tipFade?: number;                 // Smoothness of tip transition (0-100, default 50)
  emitterFlare?: number;            // Brightness boost at emitter end (0-100, default 0)
  emitterFlareWidth?: number;       // Width of emitter flare (0-50, default 5)

  // ── Words and pictures in the air ──
  // For a long exposure; see packages/codegen/src/air.
  air?: AirDesign;

  // ── Image Scroll (Light Painting) ──
  // What designs from before that hold. They open as a picture in the air.
  imageData?: ArrayLike<number>;    // RGB, 3 bytes per pixel, rows from hilt to tip
  imageWidth?: number;              // Image width in pixels (columns = scroll frames)
  imageHeight?: number;             // Image height in pixels (rows = blade LEDs)
  scrollSpeed?: number;             // Pixels per second (default 30)
  scrollDirection?: 'left-to-right' | 'right-to-left' | 'bidirectional';
  scrollRepeatMode?: 'once' | 'loop' | 'pingpong';

  // ── Dual-Mode Ignition ──
  dualModeIgnition?: boolean;
  ignitionUp?: string;              // ignition ID when blade angled up
  ignitionDown?: string;            // ignition ID when blade angled down
  ignitionAngleThreshold?: number;  // 0-1, default 0.3
  retractionUp?: string;
  retractionDown?: string;

  // ── Ignition/Retraction Parameters ──
  stutterFullExtend?: boolean;            // Stutter: blade always reaches full length (default true)
  stutterCount?: number;                  // Stutter: oscillation cycles (5-60, default 30)
  stutterAmplitude?: number;              // Stutter: oscillation depth (1-30%, default 10)
  glitchDensity?: number;                 // Glitch: pixel glitch probability (1-20%, default 3)
  glitchIntensity?: number;               // Glitch: glitch brightness range (10-100%, default 100)
  sparkSize?: number;                     // Spark: spark tip width (1-15%, default 5)
  sparkTrail?: number;                    // Spark: trail behind fill edge (1-20%, default 5)
  wipeSoftness?: number;                  // Wipe: edge gradient width (1-20%, default 3)
  shatterScale?: number;                  // Shatter: fragment noise scale (5-50, default 20)
  shatterDimSpeed?: number;               // Shatter: fragment fade speed (10-100%, default 100)

  // ── Effect Customization ──
  clashLocation?: number;         // Where on blade the clash hits (0-100, default 50)
  clashIntensity?: number;        // How bright/large the flash is (0-100, default 75)
  /**
   * Unstable Kylo clash variant (v0.15.x effects priority 5). When true,
   * clashes also fire the `unstableKylo` effect — bright white sparks spray
   * from the clash point in both directions. Codegen emits a second
   * `SimpleClashL<White, 60>` overlay alongside the standard clash; visualizer
   * runs the particle simulation in `UnstableKyloEffect`. Both off by default.
   */
  unstableKylo?: boolean;
  /**
   * Per-frame decay coefficient for the modulation `clash` modulator
   * after a clash event latches it to 1.0. 0–1, where 0 = instant
   * decay (clash modulator is one-frame-only), 0.92 = the established
   * default that matches the ClashEffect's brightness falloff, and
   * 1.0 = never decays (clash latches forever, which is wrong but
   * documented). When `undefined`, the sampler falls back to its
   * `DEFAULT_CLASH_DECAY_PER_FRAME` constant. Modulation routing v1.1
   * UI can surface this as a per-saber tunable.
   */
  clashDecay?: number;
  blastCount?: number;            // How many blast marks appear (1-5, default 1)
  blastSpread?: number;           // How spread out along the blade (0-100, default 50)
  stabDepth?: number;             // How far the stab effect extends (0-100, default 80)

  // ── Custom Ignition Curve ──
  ignitionCurve?: [number, number, number, number]; // cubic bezier [x1, y1, x2, y2]
  retractionCurve?: [number, number, number, number];

  // ── Blade Hardware ──
  stripType?: 'single' | 'dual-neo' | 'tri-neo' | 'quad-neo' | 'penta-neo' | 'tri-cree' | 'quad-cree' | 'penta-cree';
  bladeType?: 'neopixel' | 'in-hilt-led';
  customLedCount?: number | null; // override auto-calculated count

  // Extensible
  [key: string]: unknown;
}

// ─── Default Segment Helper ───

function makeSegment(overrides: Partial<BladeSegment> & Pick<BladeSegment, 'id' | 'name' | 'startLED' | 'endLED'>): BladeSegment {
  return {
    direction: 'normal',
    layers: [{ style: 'stable', direction: 'hilt-to-tip', opacity: 1, blendMode: 'normal' }],
    ignition: 'standard',
    retraction: 'standard',
    ignitionDelay: 0,
    role: 'main-blade',
    effectScoping: 'mirror-main',
    ...overrides,
  };
}

// ─── Topology Presets ───

export const DEFAULT_TOPOLOGY: BladeTopology = {
  presetId: 'single',
  totalLEDs: 132,
  bladeLength: '36"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.85 },
    segments: [{ segmentId: 'main', origin: { x: 0.5, y: 0.85 }, angle: 0, length: 0.7 }],
  },
  segments: [
    makeSegment({ id: 'main', name: 'Main Blade', startLED: 0, endLED: 131, role: 'main-blade', effectScoping: 'mirror-main' }),
  ],
};

/** One flat blade with a strip up one edge and back down the other. Each edge runs the style by itself, as in config.h. */
export const FOLDED_TOPOLOGY: BladeTopology = {
  ...DEFAULT_TOPOLOGY,
  presetId: 'folded',
  totalLEDs: 264,
  segments: [
    makeSegment({ id: 'main', name: 'Main Blade', startLED: 0, endLED: 131 }),
    makeSegment({ id: 'back', name: 'Back Edge', startLED: 132, endLED: 263 }),
  ],
};

export const CROSSGUARD_TOPOLOGY: BladeTopology = {
  presetId: 'crossguard',
  totalLEDs: 144,
  bladeLength: '36"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.85 },
    segments: [
      { segmentId: 'main', origin: { x: 0.5, y: 0.85 }, angle: 0, length: 0.7 },
      { segmentId: 'quillon-left', origin: { x: 0.5, y: 0.85 }, angle: -90, length: 0.1 },
      { segmentId: 'quillon-right', origin: { x: 0.5, y: 0.85 }, angle: 90, length: 0.1 },
    ],
  },
  segments: [
    makeSegment({ id: 'main', name: 'Main Blade', startLED: 0, endLED: 131, role: 'main-blade', effectScoping: 'mirror-main' }),
    makeSegment({ id: 'quillon-left', name: 'Crossguard Left', startLED: 132, endLED: 137, role: 'quillon', effectScoping: 'mirror-main', ignitionDelay: 200 }),
    makeSegment({ id: 'quillon-right', name: 'Crossguard Right', startLED: 138, endLED: 143, role: 'quillon', effectScoping: 'mirror-main', ignitionDelay: 200 }),
  ],
};

export const STAFF_TOPOLOGY: BladeTopology = {
  presetId: 'staff',
  totalLEDs: 264,
  bladeLength: '36"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.5 },
    segments: [
      { segmentId: 'blade-1', origin: { x: 0.5, y: 0.5 }, angle: 0, length: 0.4 },
      { segmentId: 'blade-2', origin: { x: 0.5, y: 0.5 }, angle: 180, length: 0.4 },
    ],
  },
  segments: [
    makeSegment({ id: 'blade-1', name: 'Blade 1', startLED: 0, endLED: 131, role: 'main-blade', effectScoping: 'independent', dataPinIndex: 0 }),
    makeSegment({ id: 'blade-2', name: 'Blade 2', startLED: 132, endLED: 263, role: 'secondary-blade', effectScoping: 'independent', dataPinIndex: 1 }),
  ],
};

export const TRIPLE_TOPOLOGY: BladeTopology = {
  presetId: 'triple',
  totalLEDs: 396,
  bladeLength: '36"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.65 },
    segments: [
      { segmentId: 'blade-1', origin: { x: 0.5, y: 0.65 }, angle: 0, length: 0.5 },
      { segmentId: 'blade-2', origin: { x: 0.5, y: 0.65 }, angle: 120, length: 0.35 },
      { segmentId: 'blade-3', origin: { x: 0.5, y: 0.65 }, angle: -120, length: 0.35 },
    ],
  },
  segments: [
    makeSegment({ id: 'blade-1', name: 'Main Blade', startLED: 0, endLED: 131, role: 'main-blade', effectScoping: 'independent', dataPinIndex: 0 }),
    makeSegment({ id: 'blade-2', name: 'Blade 2', startLED: 132, endLED: 263, role: 'secondary-blade', effectScoping: 'independent', dataPinIndex: 1 }),
    makeSegment({ id: 'blade-3', name: 'Blade 3', startLED: 264, endLED: 395, role: 'secondary-blade', effectScoping: 'independent', dataPinIndex: 2 }),
  ],
};

export const QUAD_STAR_TOPOLOGY: BladeTopology = {
  presetId: 'quad-star',
  totalLEDs: 288,
  bladeLength: '24"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.5 },
    segments: [
      { segmentId: 'blade-1', origin: { x: 0.5, y: 0.5 }, angle: 0, length: 0.35 },
      { segmentId: 'blade-2', origin: { x: 0.5, y: 0.5 }, angle: 90, length: 0.35 },
      { segmentId: 'blade-3', origin: { x: 0.5, y: 0.5 }, angle: 180, length: 0.35 },
      { segmentId: 'blade-4', origin: { x: 0.5, y: 0.5 }, angle: -90, length: 0.35 },
    ],
  },
  segments: [
    makeSegment({ id: 'blade-1', name: 'Blade N', startLED: 0, endLED: 71, role: 'main-blade', effectScoping: 'independent', dataPinIndex: 0 }),
    makeSegment({ id: 'blade-2', name: 'Blade E', startLED: 72, endLED: 143, role: 'secondary-blade', effectScoping: 'mirror-main', dataPinIndex: 1 }),
    makeSegment({ id: 'blade-3', name: 'Blade S', startLED: 144, endLED: 215, role: 'secondary-blade', effectScoping: 'mirror-main', dataPinIndex: 2 }),
    makeSegment({ id: 'blade-4', name: 'Blade W', startLED: 216, endLED: 287, role: 'secondary-blade', effectScoping: 'mirror-main', dataPinIndex: 3 }),
  ],
};

export const INQUISITOR_TOPOLOGY: BladeTopology = {
  presetId: 'inquisitor',
  totalLEDs: 156,
  bladeLength: '36"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.85 },
    segments: [
      { segmentId: 'main', origin: { x: 0.5, y: 0.85 }, angle: 0, length: 0.7 },
      { segmentId: 'ring', origin: { x: 0.5, y: 0.85 }, angle: 0, length: 0.12 },
    ],
  },
  segments: [
    makeSegment({ id: 'main', name: 'Main Blade', startLED: 0, endLED: 131, role: 'main-blade', effectScoping: 'mirror-main' }),
    makeSegment({ id: 'ring', name: 'Spinning Ring', startLED: 132, endLED: 155, role: 'ring', effectScoping: 'ignore', animationConfig: { rotationRPM: 120, phase: 0 } }),
  ],
};

export const SPLIT_BLADE_TOPOLOGY: BladeTopology = {
  presetId: 'split-blade',
  totalLEDs: 144,
  bladeLength: '32"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.85 },
    segments: [
      { segmentId: 'base', origin: { x: 0.5, y: 0.85 }, angle: 0, length: 0.3 },
      { segmentId: 'split-left', origin: { x: 0.5, y: 0.55 }, angle: -15, length: 0.4 },
      { segmentId: 'split-right', origin: { x: 0.5, y: 0.55 }, angle: 15, length: 0.4 },
    ],
  },
  segments: [
    makeSegment({ id: 'base', name: 'Base Blade', startLED: 0, endLED: 47, role: 'main-blade', effectScoping: 'mirror-main' }),
    makeSegment({ id: 'split-left', name: 'Split Left', startLED: 48, endLED: 95, role: 'secondary-blade', effectScoping: 'mirror-main' }),
    makeSegment({ id: 'split-right', name: 'Split Right', startLED: 96, endLED: 143, role: 'secondary-blade', effectScoping: 'mirror-main' }),
  ],
};

export const ACCENT_TOPOLOGY: BladeTopology = {
  presetId: 'custom',
  totalLEDs: 148,
  bladeLength: '36"',
  physicalLayout: {
    hiltOrigin: { x: 0.5, y: 0.85 },
    segments: [
      { segmentId: 'main', origin: { x: 0.5, y: 0.85 }, angle: 0, length: 0.7 },
      { segmentId: 'crystal', origin: { x: 0.48, y: 0.88 }, angle: 0, length: 0.02 },
      { segmentId: 'pommel', origin: { x: 0.5, y: 0.95 }, angle: 0, length: 0.02 },
    ],
  },
  segments: [
    makeSegment({ id: 'main', name: 'Main Blade', startLED: 0, endLED: 131, role: 'main-blade', effectScoping: 'mirror-main' }),
    makeSegment({ id: 'crystal', name: 'Crystal Chamber', startLED: 132, endLED: 139, role: 'accent-crystal', effectScoping: 'ignore' }),
    makeSegment({ id: 'pommel', name: 'Pommel Accent', startLED: 140, endLED: 147, role: 'accent-pommel', effectScoping: 'ignore' }),
  ],
};

/** All topology presets indexed by ID */
export const TOPOLOGY_PRESETS: Record<string, BladeTopology> = {
  single: DEFAULT_TOPOLOGY,
  crossguard: CROSSGUARD_TOPOLOGY,
  staff: STAFF_TOPOLOGY,
  triple: TRIPLE_TOPOLOGY,
  'quad-star': QUAD_STAR_TOPOLOGY,
  inquisitor: INQUISITOR_TOPOLOGY,
  'split-blade': SPLIT_BLADE_TOPOLOGY,
  accent: ACCENT_TOPOLOGY,
};
