import type {
  BladeConfig,
  BladeEffect,
  BladeSegment,
  BladeStyle,
  BladeTopology,
  BlendMode,
  EffectContext,
  EffectParams,
  EffectType,
  IgnitionAnimation,
  IgnitionContext,
  LayerDirection,
  RenderMode,
  RGB,
  StyleContext,
  EffectScoping,
  UserAbility,
} from './types.js';
import { BladeState, DEFAULT_TOPOLOGY } from './types.js';
import { LEDArray, lerpColor, scaleColor, clampColor } from './LEDArray.js';
import { MotionSimulator } from './motion/MotionSimulator.js';
import { createStyle, XENO_STYLE_REGISTRY } from './styles/index.js';
import { createEffect } from './effects/index.js';
import { createIgnition, createRetraction, paceFor, runsAsCode } from './ignition/index.js';
import { XENO_IGNITION_REGISTRY } from './ignition/xenopixel/index.js';
import {
  sampleModulators,
  emptySamplerState,
  applyBindings,
  type SamplerState,
  type ModulationBinding,
  type ModulationPayload,
  type ParameterClampRanges,
} from './modulation/index.js';
import { TemplateEvalBridge } from './templateEval/TemplateEvalBridge.js';
import { litPartOfSegment, otherBladesDelay } from './litPart.js';

// ─── Direction transform helpers ───

/**
 * Apply a layer direction transform to a normalized position (0-1).
 */
function transformPosition(pos: number, direction: LayerDirection): number {
  switch (direction) {
    case 'hilt-to-tip':
      return pos;
    case 'tip-to-hilt':
      return 1.0 - pos;
    case 'center-out':
      return Math.abs(pos - 0.5) * 2.0;
    case 'edges-in':
      return 1.0 - Math.abs(pos - 0.5) * 2.0;
    default:
      return pos;
  }
}

/**
 * Normalized position of an LED within its segment (0 = segment start,
 * 1 = segment end), flipped for reversed segments.
 */
function segmentPosition(segment: BladeSegment, led: number, segmentLength: number): number {
  const pos = segmentLength > 1 ? (led - segment.startLED) / (segmentLength - 1) : 0;
  return segment.direction === 'reverse' ? 1.0 - pos : pos;
}

/** A staff's second blade, or a side blade of a crossguard. */
interface OtherBlade {
  bridge: TemplateEvalBridge;
  leds: LEDArray;
  /** Its ignition or retraction still runs as code. */
  live: boolean;
}

/** What a second blade or a side blade runs. Whatever is unset is as on the main blade. */
export interface OtherBladeStyle {
  /** Its ProffieOS code. */
  code?: string;
  /** Its own look, for what the engine draws itself: the older ignitions, the preon and the approximate preview. */
  design?: BladeConfig;
  /** How long after the main blade it lights up; unset asks the main design. */
  delayMs?: number;
}

/** How far out a blade with a look of its own is. */
interface OwnTurn {
  progress: number;
  /** This ignition or retraction runs as code, and whether that has begun. */
  live: boolean;
  running: boolean;
}

const DARK: IgnitionAnimation = { id: 'dark', name: 'Dark', getMask: () => 0 };

/** Enough for a style to vary; the preview shows their average. */
const CRYSTAL_LEDS = 8;

function averageColor(leds: LEDArray, count: number): RGB {
  const n = Math.max(1, Math.min(count, leds.count));
  const sum = { r: 0, g: 0, b: 0 };
  for (let i = 0; i < n; i++) {
    sum.r += leds.getR(i);
    sum.g += leds.getG(i);
    sum.b += leds.getB(i);
  }
  return { r: sum.r / n, g: sum.g / n, b: sum.b / n };
}

/**
 * Blend an overlay color onto a base color. Only the `'normal'` mode
 * is supported per `docs/HARDWARE_FIDELITY_PRINCIPLE.md` — the visualizer
 * must match what ProffieOS actually emits, which is alpha-over via
 * `Mix<>` / `AlphaL<>` (a linear interpolation between base + overlay
 * weighted by opacity). Legacy `add` / `multiply` / `screen` / `overlay`
 * modes were dropped 2026-04-29; persisted state coerces to `'normal'`
 * on load via `migrateBlendMode` in `packages/engine/src/types.ts`.
 *
 * The `_mode` parameter is retained on the signature for migration
 * safety — callers may still pass `BlendMode` values in flight; the
 * implementation collapses to lerp regardless.
 */
function applyBlendMode(base: RGB, overlay: RGB, opacity: number, _mode: BlendMode): RGB {
  if (opacity <= 0) return base;
  return lerpColor(base, overlay, opacity);
}

/**
 * Which pipeline produced the engine's current LED buffer.
 *
 * - `'off'`           — blade fully off, buffer cleared
 * - `'preon'`         — preon flash tint
 * - `'template-eval'` — the ProffieOS template interpreter
 * - `'parameter'`     — the parameter-engine approximation (also the
 *                       fallback when template-eval has no / an
 *                       unparseable template)
 * - `'xenopixel'`     — the Xenopixel registries
 */
export type EngineRenderPath = 'off' | 'preon' | 'template-eval' | 'parameter' | 'xenopixel';

/**
 * BladeEngine — the core simulation engine for KyberStation.
 *
 * Manages the full blade lifecycle: ignition/retraction state machine,
 * per-LED style rendering with multi-layer compositing, segment topology,
 * motion simulation, and effect triggering.
 *
 * Usage:
 *   const engine = new BladeEngine();
 *   engine.ignite();
 *   // each frame:
 *   engine.update(deltaMs, config);
 *   const pixels = engine.getPixels();
 *   // render pixels to canvas...
 */
export class BladeEngine {
  // ─── Public state ───
  readonly leds: LEDArray;
  readonly motion: MotionSimulator;

  // ─── Private state ───
  private _state: BladeState = BladeState.OFF;
  private _extendProgress: number = 0;
  private _topology: BladeTopology;
  // ─── Visualizer Phase 3 Step 2 (2026-05-16) ───
  // Default render mode is now 'template-eval' — codegen→template-eval
  // round-trip covers 455/455 gallery presets after the registry gap
  // fix in PR #352, and per-preset p95 stays under 0.07ms (250×
  // headroom vs the 16.67ms / 60fps budget). When the engine is in
  // 'template-eval' mode but no template code is available (neither
  // `config.importedRawCode` nor a preview template), the render path
  // at update() falls through to the parameter-engine pipeline —
  // preserving the original behavior as a safety net.
  // See docs/research/TEMPLATE_EVAL_PERF_BENCHMARK_2026-05-16.md.
  private _renderMode: RenderMode = 'template-eval';
  private _lastRenderPath: EngineRenderPath = 'off';
  private _elapsedTime: number = 0;
  private _clashCount = 0;
  private _blastCount = 0;
  private _clashStrength = 8;
  private _ability: StyleContext['ability'];
  /** Steps of the hilt's color change since the design last changed. */
  private _variation = 0;
  /** Battery charge, 0-1. The preview is full unless the UI says otherwise. */
  batteryLevel = 1;
  /** Preon elapsed ms — counts up while in PREON state, resets on leave. */
  private _preonElapsed: number = 0;
  /** Time-scale multiplier for slow-motion / fast-forward inspection.
   *  1.0 = real-time. 0.25 = quarter-speed. Clamped to [0.1, 4.0].
   *  Independent of the pause system (pause stops calling update()
   *  entirely; timeScale scales the delta when update() IS called). */
  private _timeScale: number = 1.0;

  // ─── Modulation routing (v1.0 Preview) ───
  /** Persistent sampler state for one-pole smoothing + clash latching. */
  private _samplerState: SamplerState = emptySamplerState();
  /** Parameter clamp ranges — populated by the web layer via setParameterClampRanges().
   *  When empty (default), applyBindings falls back to permissive sanitization. */
  private _parameterClampRanges: ParameterClampRanges = new Map();
  /**
   * Effect types reported to the modulation sampler (`lockup` / `clash`
   * modulators). Sustained effects are present while held — trigger to
   * release. One-shots are a single-frame pulse: present on the first
   * frame after their trigger, because the sampler latches `clash` on that
   * rising edge (a 400 ms presence would re-latch every time the decayed
   * value dropped below 0.5).
   */
  private _activeEffectTypes: Set<EffectType> = new Set();
  /** One-shot types added to `_activeEffectTypes` that retire after this frame. */
  private _oneShotPulses: Set<EffectType> = new Set();

  // ─── Template-eval bridge (pixel-accurate ProffieOS rendering) ───
  private _templateEvalBridge: TemplateEvalBridge | null = null;
  /**
   * On a saber with more than one blade every other blade runs a style of its
   * own on its own LEDs, as ProffieOS does. By segment id.
   */
  private _otherBlades: Map<string, OtherBlade> = new Map();
  /** What they run, in the order of the topology. */
  private _otherStyles: ReadonlyArray<OtherBladeStyle | null> = [];
  /** The turning on and off of blades with a look of their own, by segment id. */
  private _ownTurns: Map<string, OwnTurn> = new Map();
  private _crystal: { bridge: TemplateEvalBridge; leds: LEDArray; code: string } | null = null;
  /** Simulated ms since the blade was last switched on; endless when it was simply put on. */
  private _sinceIgnition = Infinity;
  /** Hardware Preview template code — when set, overrides importedRawCode
   *  for template-eval rendering. Allows generated code to be previewed
   *  through the same pixel-accurate pipeline used for imported configs. */
  private _previewTemplateCode: string | null = null;

  // ─── Ignitions that exist only as ProffieOS code ───
  /** This ignition or retraction runs the template's own transition. */
  private _live = false;
  /** Whether `_live` was settled for it, and whether it has begun. */
  private _liveStage: 'new' | 'waiting' | 'running' = 'new';
  private _matchSound: BladeConfig['matchSound'];

  /**
   * How long the loaded font's sounds are, in ms. `WavLen<>` in the code reads
   * them, and designs with `matchSound` last as long. Leave out what isn't
   * known: such a design then takes its set time, as a saber without that
   * sound does.
   */
  soundLengths: Partial<Record<'ignition' | 'retraction' | EffectType, number>> = {};

  // ─── Caches ───
  private styleCache: Map<string, BladeStyle> = new Map();
  private effectPool: Map<string, BladeEffect> = new Map();
  private ignitionCache: Map<string, IgnitionAnimation> = new Map();
  private retractionCache: Map<string, IgnitionAnimation> = new Map();

  // ─── Segment ignition delays ───
  private segmentDelayProgress: Map<string, number> = new Map();

  constructor(topology?: BladeTopology) {
    this._topology = topology ?? DEFAULT_TOPOLOGY;
    this.leds = new LEDArray(this._topology.totalLEDs);
    this.motion = new MotionSimulator();

    // Wire auto-duel to our effect trigger
    this.motion.setAutoDuelCallback((effect) => {
      this.triggerEffect(effect as EffectType, {
        position: 0.2 + Math.random() * 0.6,
      });
    });
  }

  // ─── Read-only accessors ───

  get state(): BladeState {
    return this._state;
  }

  get extendProgress(): number {
    return this._extendProgress;
  }

  get topology(): BladeTopology {
    return this._topology;
  }

  get renderMode(): RenderMode {
    return this._renderMode;
  }

  /**
   * The pipeline that produced the current LED buffer. Unlike
   * `renderMode` (the requested mode) this reports what actually ran —
   * e.g. `'parameter'` when template-eval is requested but no template
   * is available or it failed to parse.
   */
  get lastRenderPath(): EngineRenderPath {
    return this._lastRenderPath;
  }

  /**
   * Time-scale multiplier for slow-motion / fast-forward inspection.
   * 1.0 = real-time. 0.25 = quarter-speed. 2.0 = double-speed.
   */
  get timeScale(): number {
    return this._timeScale;
  }

  /**
   * Set the time-scale multiplier. Clamped to [0.1, 4.0].
   * Independent of the pause system — pause stops calling update()
   * entirely; timeScale scales the delta when update() IS called.
   */
  set timeScale(value: number) {
    this._timeScale = Math.max(0.1, Math.min(4.0, value));
  }

  /**
   * Switch the engine's render mode between ProffieOS and Xenopixel.
   *
   * In `'xenopixel'` mode the engine uses:
   *   - `XENO_STYLE_REGISTRY` (8 fixed blade effects) instead of the
   *     full 32+ ProffieOS styles
   *   - `XENO_IGNITION_REGISTRY` (10 ignition modes) instead of the
   *     ProffieOS ignition + retraction registries
   *   - Simplified single-layer rendering (no layer compositing, no
   *     modulation routing)
   *
   * Switching mode clears the style/ignition caches so the next
   * frame resolves fresh instances from the correct registry.
   */
  // ─── Variant cycling (ColorChange template support) ───

  /** Number of color variants in the active template (0 if none or not in template-eval mode). */
  get variantCount(): number {
    return this._templateEvalBridge?.variantCount ?? 0;
  }

  /** Currently active variant index (0-based). */
  get currentVariant(): number {
    return this._templateEvalBridge?.currentVariant ?? 0;
  }

  /** Switch to a specific variant. No-op if no ColorChange in the template. */
  setVariant(index: number): void {
    this._templateEvalBridge?.setVariant(index);
  }

  setRenderMode(mode: RenderMode): void {
    if (this._renderMode === mode) return;
    this._renderMode = mode;
    // Flush caches — styles/ignitions from the old registry are invalid.
    this.styleCache.clear();
    this.ignitionCache.clear();
    this.retractionCache.clear();
    if (mode !== 'template-eval' && this._templateEvalBridge) {
      this._templateEvalBridge.reset();
      this._templateEvalBridge = null;
      this._otherBlades.clear();
    }
  }

  /** The styles of a staff's second blade or a crossguard's side blades. One that is null or missing runs the main blade's. */
  setOtherBlades(styles: ReadonlyArray<OtherBladeStyle | null>): void {
    this._otherStyles = styles;
    // A blade that follows the main one again keeps no time of its own.
    for (const segment of this._topology.segments) if (!this.styleOf(segment)?.design) this._ownTurns.delete(segment.id);
  }

  /** What a blade runs besides the main one's style; undefined for the main blade itself. */
  private styleOf(segment: BladeSegment): OtherBladeStyle | null | undefined {
    if (this.isMain(segment) || segment.copiesMain) return undefined;
    return this._otherStyles[(segment.look ?? this._topology.segments.indexOf(segment)) - 1];
  }

  /** The blades with a look of their own. ProffieOS lets each take its own time to turn on and off. */
  private ownBlades(): Array<{ segment: BladeSegment; design: BladeConfig; turn: OwnTurn }> {
    return this._topology.segments.flatMap((segment) => {
      const design = this.styleOf(segment)?.design;
      if (!design) return [];
      let turn = this._ownTurns.get(segment.id);
      if (!turn) this._ownTurns.set(segment.id, (turn = { progress: this._extendProgress, live: false, running: false }));
      return [{ segment, design, turn }];
    });
  }

  private setOwnProgress(progress: number): void {
    for (const { turn } of this.ownBlades()) Object.assign(turn, { progress, live: false, running: false });
  }

  /** The crystal chamber's own style, or null when it copies the blade. */
  setCrystalTemplate(code: string | null): void {
    if (code === (this._crystal?.code ?? null)) return;
    this._crystal = code === null ? null : { bridge: new TemplateEvalBridge(), leds: new LEDArray(CRYSTAL_LEDS), code };
    this._crystal?.bridge.setTemplate(this._crystal.code);
    if (this._crystal) this._crystal.bridge.liveTransitions = true;
  }

  /** The crystal chamber's color in this frame, 0-255. It can glow while the blade is off. */
  get crystalColor(): RGB {
    if (this._crystal) return averageColor(this._crystal.leds, this._crystal.leds.count);
    return averageColor(this.leds, this._topology.segments[0]!.endLED + 1);
  }

  /**
   * Set a preview template for Hardware Preview mode. When non-null,
   * this takes priority over `config.importedRawCode` in template-eval
   * rendering, allowing the generated code to be previewed pixel-accurately.
   *
   * Call with `null` to clear and revert to normal rendering.
   */
  setPreviewTemplate(code: string | null): void {
    if (code !== this._previewTemplateCode) this._variation = 0;
    this._previewTemplateCode = code;
    if (code && !this._templateEvalBridge) {
      this._templateEvalBridge = new TemplateEvalBridge();
    }
    if (code) {
      this._templateEvalBridge!.setTemplate(code);
    } else if (this._templateEvalBridge && this._renderMode !== 'template-eval') {
      this._templateEvalBridge.reset();
      this._templateEvalBridge = null;
    }
  }

  /**
   * Why the current ProffieOS template can't be rendered, or null. While set,
   * the blade shows the parameter-engine approximation instead.
   */
  get templateError(): string | null {
    if (this._renderMode !== 'template-eval') return null;
    for (const { error } of this.bridges()) if (error) return error;
    return null;
  }

  /** Whether a hardware-preview template is currently active. */
  get hasPreviewTemplate(): boolean {
    return this._previewTemplateCode !== null;
  }

  // ─── State machine controls ───

  /**
   * Begin blade ignition. Transitions OFF -> IGNITING.
   * If already ON or IGNITING, this is a no-op.
   */
  ignite(config?: BladeConfig): void {
    if (this._state === BladeState.ON || this._state === BladeState.IGNITING) {
      return;
    }
    // Preon flash precedes the main ignition when enabled. ProffieOS
    // fires an EFFECT_PREON event internally; we simulate it here as a
    // timed pre-state that tints the blade toward preonColor before
    // starting the real ignition animation. The transition to IGNITING
    // happens in update() once _preonElapsed >= preonMs.
    if (config && this.preonMsOf(config) !== null) {
      this._state = BladeState.PREON;
      this._preonElapsed = 0;
    } else {
      this._state = BladeState.IGNITING;
    }
    this._liveStage = 'new';
    this._sinceIgnition = 0;
    // If currently retracting, we resume from current progress
    // (allows re-ignite during retraction)
    this.segmentDelayProgress.clear();
  }

  /**
   * Begin blade retraction. Transitions ON -> RETRACTING.
   * If already OFF or RETRACTING, this is a no-op.
   */
  retract(): void {
    if (this._state === BladeState.OFF || this._state === BladeState.RETRACTING) {
      return;
    }
    this._state = BladeState.RETRACTING;
    this._liveStage = 'new';
    this.segmentDelayProgress.clear();
  }

  /**
   * Immediately toggle between ignite and retract based on current state.
   */
  toggle(config?: BladeConfig): void {
    if (this._state === BladeState.OFF || this._state === BladeState.RETRACTING) {
      this.ignite(config);
    } else {
      this.retract();
    }
  }

  /**
   * Replay the ignition animation — retract quickly then re-ignite.
   * Useful for previewing ignition/retraction style changes.
   */
  replayIgnition(config?: BladeConfig): void {
    this._state = BladeState.OFF;
    this._extendProgress = 0;
    this._preonElapsed = 0;
    this._liveStage = 'new';
    this._sinceIgnition = 0;
    for (const bridge of this.bridges()) bridge.switchOff();
    this.setOwnProgress(0);
    this.segmentDelayProgress.clear();
    this.leds.clear();
    // Start igniting from scratch (possibly via PREON if enabled)
    if (config && this.preonMsOf(config) !== null) {
      this._state = BladeState.PREON;
    } else {
      this._state = BladeState.IGNITING;
    }
  }

  /** Play the retraction from a fully lit blade, whatever the blade is doing. */
  replayRetraction(): void {
    this._state = BladeState.ON;
    this._extendProgress = 1;
    this._preonElapsed = 0;
    this._sinceIgnition = Infinity;
    for (const bridge of this.bridges()) bridge.switchOn();
    this.setOwnProgress(1);
    this.retract();
  }

  /** How long the preon lasts, or null when no blade shows one. */
  private preonMsOf(config: BladeConfig): number | null {
    const shown = [config, ...this.ownBlades().map((b) => b.design)].filter((design) => design.preonEnabled);
    return shown.length > 0 ? shown[0]!.preonMs ?? 300 : null;
  }

  // ─── Effect controls ───

  /**
   * Trigger a blade effect (clash, blast, lockup, etc.).
   * Creates or reuses an effect instance from the pool.
   *
   * If `params.segmentId` is provided, the effect is scoped to that segment
   * (only segments with `effectScoping: 'independent'` that match will see it).
   * If omitted, the effect is global and applies to all `'mirror-main'` segments.
   */
  // One-shot effect types that cancel each other when triggered
  private static readonly ONE_SHOT_EFFECTS: ReadonlySet<EffectType> = new Set([
    'clash', 'blast', 'stab', 'force', 'unstableKylo',
  ]);

  triggerEffect(type: EffectType, params?: EffectParams): void {
    if (type === 'clash') {
      this._clashCount++;
      this._clashStrength = params?.strength ?? 3 + Math.random() * 10;
    }
    if (type === 'blast') this._blastCount++;

    if (this._renderMode === 'template-eval') {
      // `SaberBase::DoEffect` picks one place and tells every blade the same.
      const position = params?.position ?? (type === 'stab' ? 1 : 0.2 + Math.random() * 0.7);
      for (const bridge of this.bridges()) bridge.triggerEffect(type, position, this._clashStrength, this.effectSoundMs(type));
    }

    const segmentId = params?.segmentId ?? '_global';

    // Cancel other active one-shot effects to prevent stacking
    if (BladeEngine.ONE_SHOT_EFFECTS.has(type)) {
      for (const [key, existing] of this.effectPool.entries()) {
        if (!key.startsWith(`${segmentId}-`)) continue;
        const effectType = key.split('-').slice(1).join('-') as EffectType;
        if (effectType !== type && BladeEngine.ONE_SHOT_EFFECTS.has(effectType) && existing.isActive()) {
          existing.reset();
        }
      }
    }

    const effect = this.getEffect(type, segmentId);
    // Stamp the activation with the engine's simulated clock — the same
    // timeline `applyEffectsForSegment` measures elapsed time on.
    effect.trigger({ ...(params ?? { position: 0.5 }), triggerTime: this._elapsedTime });

    // Report it to the modulation sampler (see `_activeEffectTypes`).
    this._activeEffectTypes.add(type);
    if (!effect.isHeld()) this._oneShotPulses.add(type);
  }

  /** Use color change on the hilt: a blade with phases shows the next one. */
  changeColor(): void {
    if (this._state === BladeState.ON || this._state === BladeState.IGNITING) this._variation++;
  }

  /** Use one of the Fett263 prop's special abilities. Only styles made for one react. */
  triggerUserEffect(id: UserAbility): void {
    if (this._state !== BladeState.ON && this._state !== BladeState.IGNITING) return;
    this._ability = { id, count: (this._ability?.count ?? 0) + 1 };
    if (this._renderMode === 'template-eval') for (const bridge of this.bridges()) bridge.triggerUserEffect(id);
  }

  /** The main blade's style and those of the other blades. */
  private *bridges(): Iterable<TemplateEvalBridge> {
    if (this._templateEvalBridge) yield this._templateEvalBridge;
    for (const { bridge } of this._otherBlades.values()) if (bridge !== this._templateEvalBridge) yield bridge;
  }

  /**
   * Release a sustained effect (lockup, drag, melt, lightning).
   */
  releaseEffect(type: EffectType, segmentId?: string): void {
    if (this._renderMode === 'template-eval') for (const bridge of this.bridges()) bridge.releaseEffect(type);

    const key = `${segmentId ?? '_global'}-${type}`;
    const effect = this.effectPool.get(key);
    if (effect && effect.isActive()) {
      effect.release(this._elapsedTime);
    }
    if (!this.isEffectHeldAnywhere(type)) {
      this._activeEffectTypes.delete(type);
    }
  }

  /** Whether any segment scope still holds a sustained effect of `type`. */
  private isEffectHeldAnywhere(type: EffectType): boolean {
    for (const [key, effect] of this.effectPool) {
      if (key.endsWith(`-${type}`) && effect.isHeld()) return true;
    }
    return false;
  }

  // ─── Modulation routing (v1.0 Preview) ───

  /**
   * Push per-parameter clamp metadata from the web layer's `parameterGroups`
   * registry. Called once at editor init; referenced inside `applyModulation`
   * so the engine can clamp binding-driven values into each parameter's
   * declared range. Passing an empty map reverts to permissive sanitization
   * (NaN → 0, ±Infinity → ±Number.MAX_VALUE).
   */
  setParameterClampRanges(ranges: ParameterClampRanges): void {
    this._parameterClampRanges = ranges;
  }

  /** Returns current persistent sampler state — useful for UI visualizations. */
  getSamplerState(): SamplerState {
    return this._samplerState;
  }

  /**
   * Derive the 3 state-progress values that go into `StyleContext`:
   *
   * - `preonProgress` — `_preonElapsed / preonMs` while in PREON, else 0
   * - `ignitionProgress` — `_extendProgress` while IGNITING, else 0
   * - `retractionProgress` — `1 - _extendProgress` while RETRACTING,
   *   else 0 (retract counts DOWN from 1 → 0 in the engine's
   *   `_extendProgress` field; we surface a 0 → 1 climb-toward-fully-
   *   retracted view to modulator consumers since "the more retracted,
   *   the more this ramps up" matches user expectations of a
   *   `retraction` binding source)
   *
   * T1.3 (2026-04-29) — closes the v1.1 TODO at
   * `packages/engine/src/modulation/sampler.ts:104`.
   */
  private computeStateProgress(config: BladeConfig): {
    preonProgress: number;
    ignitionProgress: number;
    retractionProgress: number;
  } {
    const preonMs = Math.max(1, config.preonMs ?? 300);
    let preonProgress = 0;
    let ignitionProgress = 0;
    let retractionProgress = 0;
    if (this._state === BladeState.PREON) {
      preonProgress = Math.max(0, Math.min(1, this._preonElapsed / preonMs));
    } else if (this._state === BladeState.IGNITING) {
      ignitionProgress = Math.max(0, Math.min(1, this._extendProgress));
    } else if (this._state === BladeState.RETRACTING) {
      retractionProgress = Math.max(0, Math.min(1, 1 - this._extendProgress));
    }
    return { preonProgress, ignitionProgress, retractionProgress };
  }

  /**
   * Sample modulators and apply bindings for the current frame: to the main
   * blade's config, then to those of blades with a look of their own. Each
   * comes back modulated, or unchanged if it has no bindings. Pure in the
   * sense that no config is mutated; the sampler state IS updated once per
   * frame (by design).
   *
   * Handles SerializedBinding → ModulationBinding shape conversion inline
   * since v1.0 Preview bindings are all bare-source (expression: null)
   * and therefore structurally identical after the rename.
   */
  private applyModulation(config: BladeConfig, own: readonly BladeConfig[]): BladeConfig[] {
    const all = [config, ...own];
    const bindingsOf = (c: BladeConfig) => (c as { modulation?: ModulationPayload }).modulation?.bindings ?? [];
    if (all.every((c) => bindingsOf(c).length === 0)) return all;

    // Build an eval context once. Sampler first; it returns a frozen
    // values map that applyBindings consumes.
    //
    // T1.3 (2026-04-29): preon / ignition / retraction progress fields
    // are derived from the current state machine. Outside the relevant
    // state, the field reads `0` so binding `target = X` to e.g.
    // `source = ignition` cleanly does nothing while the blade is OFF.
    const progressFields = this.computeStateProgress(config);
    const styleContext: StyleContext = {
      time: this._elapsedTime,
      swingSpeed: this.motion.swingSpeed,
      bladeAngle: this.motion.bladeAngle,
      twistAngle: this.motion.twistAngle,
      soundLevel: this.motion.soundLevel,
      batteryLevel: this.batteryLevel,
      ...progressFields,
      config,
    };

    this._samplerState = sampleModulators(
      styleContext,
      this._samplerState,
      this._activeEffectTypes,
      config.clashDecay,
    );

    // Convert SerializedBinding (wire form) → ModulationBinding (runtime).
    // For v1.0 Preview every binding has expression: null, so the
    // structural shapes are identical and conversion is a pass-through
    // rename. v1.1 will extract the `.ast` from SerializedExpression.
    //
    // Wave 8 (button routing) — `triggerEvent` is a plain string on
    // both sides of the conversion; the binding pipeline only consults
    // it during `applyBindings`'s validation pass (rejection of
    // triggerEvent + non-aux-or-gesture source). Carried through
    // verbatim here so the validation has the data it needs.
    const toRuntime = (sb: ModulationPayload['bindings'][number]): ModulationBinding => ({
      id: sb.id,
      source: sb.source,
      expression: sb.expression ? sb.expression.ast : null,
      target: sb.target,
      combinator: sb.combinator,
      amount: sb.amount,
      label: sb.label,
      colorVar: sb.colorVar,
      bypassed: sb.bypassed,
      triggerEvent: sb.triggerEvent,
    });

    const frame = { modulators: this._samplerState.values, styleContext, frame: Math.floor(this._elapsedTime) };
    return all.map((c) => (bindingsOf(c).length === 0
      ? c
      : applyBindings(c, bindingsOf(c).map(toRuntime), frame, this._parameterClampRanges)));
  }

  // ─── Topology ───

  /**
   * Reconfigure the engine with a new blade topology.
   * Resets the LED array and clears caches.
   */
  setTopology(topology: BladeTopology): void {
    this._topology = topology;
    // Rebuild LEDArray — we cast to mutable for this one-time reassignment.
    // In a production build we'd use a proper reinit pattern, but for the
    // engine the constructor-readonly guarantee is sufficient.
    (this as { leds: LEDArray }).leds = new LEDArray(topology.totalLEDs);
    this._otherBlades.clear();
    this._ownTurns.clear();
    this.segmentDelayProgress.clear();
    this.ignitionCache.clear();
    this.retractionCache.clear();
  }

  // ─── Main frame update ───

  /**
   * Advance the engine simulation by deltaMs milliseconds.
   * This is the main per-frame entry point.
   *
   * @param deltaMs — milliseconds since the last update
   * @param config  — current blade configuration
   */
  update(deltaMs: number, config: BladeConfig): void {
    this.advance(deltaMs, config);
    this._topology.segments.forEach((segment, index) => {
      if (segment.copiesMain) this.copyBlade(0, index);
    });
  }

  private advance(deltaMs: number, config: BladeConfig): void {
    // Apply time-scale at the very top so ALL downstream consumers
    // (elapsed time, motion, preon, extend progress, template-eval)
    // see the scaled value. Independent of the pause system — pause
    // stops calling update() entirely; this just scales the delta.
    const scaledDelta = deltaMs * this._timeScale;

    this._elapsedTime += scaledDelta;

    // (a) Update motion simulator
    this.motion.update(scaledDelta);
    if (this._state === BladeState.IGNITING || this._state === BladeState.ON) this._sinceIgnition += scaledDelta;
    this.updateCrystal(scaledDelta);

    // (b) Preon phase — pre-ignition colour flash. Progress through the
    //       preon duration, then transition to IGNITING so the normal
    //       extend-progress pipeline takes over.
    if (this._state === BladeState.PREON) {
      const enabledMs = this.preonMsOf(config);
      const preonMs = enabledMs ?? config.preonMs ?? 300;
      this._preonElapsed += scaledDelta;
      if (this._preonElapsed >= preonMs) {
        // Preon complete — hand off to ignition.
        this._state = BladeState.IGNITING;
        this._preonElapsed = 0;
      } else {
        // Paint the blade with the preon flash colour. Intensity rises
        // linearly over the first half of preonMs and fades over the
        // second half — matches the TrConcat<TrInstant, Rgb, TrFade<>>
        // emission the codegen side produces.
        const t = this._preonElapsed / preonMs;
        const pulse = t < 0.5 ? t * 2 : 1 - (t - 0.5) * 2;
        this.leds.clear();
        for (const segment of this._topology.segments) {
          const design = this.styleOf(segment)?.design ?? config;
          if (enabledMs !== null && !design.preonEnabled) continue;
          const pc = design.preonColor ?? design.baseColor;
          const lit = litPartOfSegment(design, segment) * (segment.endLED - segment.startLED + 1);
          for (let i = 0; i < lit; i++) {
            this.leds.setPixel(this.ledAt(segment, i), Math.round(pc.r * pulse), Math.round(pc.g * pulse), Math.round(pc.b * pulse));
          }
        }
        // Skip the normal render pipeline — blade is "off" electrically
        // but showing the preon tint.
        this._lastRenderPath = 'preon';
        this.cleanupEffects();
        return;
      }
    }

    // (c) Update ignition/retraction progress
    this._matchSound = config.matchSound;
    this.chooseLive(config);
    this.updateExtendProgress(scaledDelta, config);
    this.updateOwnBlades(scaledDelta, config);

    // (d) Update state machine transitions
    this.updateStateMachine();

    // If blade is fully off, just clear and return early
    if (this._state === BladeState.OFF) {
      this.leds.clear();
      this._lastRenderPath = 'off';
      this.cleanupEffects();
      return;
    }

    // (d.6) Template-eval render path — pixel-accurate ProffieOS rendering
    //
    // When renderMode is 'template-eval' and a template is available (the
    // Hardware Preview template generated from the config, or the config's
    // importedRawCode), the TemplateEvalBridge evaluates the real ProffieOS
    // template per-LED instead of the approximation pipeline. This
    // bypasses modulation routing and layer compositing — the template IS
    // the complete style definition. Segment topology is only used for the
    // ignition / retraction mask (applyIgnitionMask).
    const templateCode = this._previewTemplateCode || config.importedRawCode;
    if (this._renderMode === 'template-eval' && templateCode) {
      if (!this._templateEvalBridge) {
        this._templateEvalBridge = new TemplateEvalBridge();
      }
      this._templateEvalBridge.liveTransitions = this._live;
      this._templateEvalBridge.onOffSoundMs = this.onOffSoundMs(config);
      // Unless it runs live, InOutTrL shows nothing in the interpreter;
      // draw its ignition / retraction with the same mask the parameter
      // engine uses, so the configured ignition style is what you see.
      const [main, ...others] = this._topology.segments;
      let ok = this._templateEvalBridge.setTemplate(templateCode);
      if (ok && others.length === 0) {
        ok = this.runTemplate(this._templateEvalBridge, this.leds, scaledDelta);
        if (ok && this._templateEvalBridge.delegatesIgnitionMask) this.applyIgnitionMask(config, main!);
      } else if (ok) {
        ok = this.renderSeveralBlades(this._templateEvalBridge, templateCode, scaledDelta, config);
      }
      if (ok) {
        if (this._live) this._liveStage = 'running';
        this._lastRenderPath = 'template-eval';
        this.cleanupEffects();
        return;
      }
      // The template can't be shown (see `templateError`) — fall through to approximation pipeline
    }

    this._lastRenderPath = this._renderMode === 'xenopixel' ? 'xenopixel' : 'parameter';

    // (d.5) Modulation routing — v1.0 Preview
    //
    // If the config carries a modulation payload, sample the modulators
    // and apply bindings to produce a per-frame "modulated" config. All
    // subsequent style/effect evaluations see the modulated values, not
    // the static authoring values. See MODULATION_ROUTING_V1.1.md §6.1.
    //
    // No-op if the config has no bindings (the common case).
    // Xenopixel mode skips modulation routing entirely — the firmware
    // has no concept of per-frame parameter modulation.
    const own = this.ownBlades();
    const [modulatedConfig, ...ownConfigs] = this._renderMode === 'xenopixel'
      ? [config]
      : this.applyModulation(config, own.map((blade) => blade.design));

    // (e) Build the StyleContext shared by all style/effect evaluations
    // T1.3 (2026-04-29): same state-progress fields as the sampler-side
    // styleContext above. Derived from `modulatedConfig` so binding
    // `preonMs` to a modulator (rare but legal) produces a coherent
    // progress denominator.
    const progressFields = this.computeStateProgress(modulatedConfig!);
    const styleContext: StyleContext = {
      time: this._elapsedTime,
      swingSpeed: this.motion.swingSpeed,
      bladeAngle: this.motion.bladeAngle,
      twistAngle: this.motion.twistAngle,
      soundLevel: this.motion.soundLevel,
      batteryLevel: this.batteryLevel,
      clashCount: this._clashCount,
      blastCount: this._blastCount,
      clashStrength: this._clashStrength,
      lockupHeld: this.isEffectHeldAnywhere('lockup'),
      ability: this._ability,
      ...progressFields,
      config: modulatedConfig!,
    };

    // (f) Render each segment (guarded so a single style crash
    //     doesn't blank the entire blade). Segments see the modulated
    //     config so in-segment spatial positions / colors modulate too.
    for (const segment of this._topology.segments) {
      try {
        const ownConfig = ownConfigs[own.findIndex((blade) => blade.segment === segment)];
        if (ownConfig) this.renderSegment(segment, { ...styleContext, config: ownConfig }, ownConfig);
        else this.renderSegment(segment, styleContext, modulatedConfig!);
      } catch (err) {
        console.warn(`Render failed for segment ${segment.startLED}-${segment.endLED}:`, err);
      }
    }

    // (g) Clean up expired effects
    this.cleanupEffects();
  }

  /** Buffer position of a blade's LED, counted from the hilt. */
  private ledAt(segment: BladeSegment, i: number): number {
    return segment.direction === 'reverse' ? segment.endLED - i : segment.startLED + i;
  }

  private copyBlade(from: number, to: number): void {
    const source = this._topology.segments[from]!;
    const target = this._topology.segments[to]!;
    const last = source.endLED - source.startLED;
    for (let i = 0; i <= target.endLED - target.startLED; i++) {
      const led = this.ledAt(source, i);
      const lit = i <= last;
      this.leds.setPixel(this.ledAt(target, i), lit ? this.leds.getR(led) : 0, lit ? this.leds.getG(led) : 0, lit ? this.leds.getB(led) : 0);
    }
  }

  /**
   * One blade's LEDs from the hilt to its tip, by its place in the topology:
   * 0 is the main blade. `leds` holds all blades after each other.
   */
  bladeLeds(index: number): LEDArray {
    const segment = this._topology.segments[index];
    if (!segment || this._topology.segments.length === 1) return this.leds;
    const count = segment.endLED - segment.startLED + 1;
    const blade = new LEDArray(count);
    for (let i = 0; i < count; i++) {
      const led = this.ledAt(segment, i);
      blade.setPixel(i, this.leds.getR(led), this.leds.getG(led), this.leds.getB(led));
    }
    return blade;
  }

  /** The LEDs along the back of a flat blade that has a strip up one edge and down the other. */
  get backEdge(): LEDArray | undefined {
    return this._topology.segments[1]?.role === 'main-blade' ? this.bladeLeds(1) : undefined;
  }

  /** Both edges of a folded strip are the main blade. */
  private isMain(segment: BladeSegment): boolean {
    return segment === this._topology.segments[0] || segment.role === 'main-blade';
  }

  /** One frame of a style, drawn on all of `leds`. */
  private runTemplate(bridge: TemplateEvalBridge, leds: LEDArray, deltaMs: number): boolean {
    bridge.swingAngle = this.motion.swingAngle;
    return bridge.renderFrame(
      leds,
      deltaMs,
      this._state === BladeState.ON || this._state === BladeState.IGNITING,
      this._extendProgress,
      this.motion.swingSpeed,
      this.motion.bladeAngle,
      this.motion.twistAngle,
      this.motion.soundLevel,
      this.batteryLevel,
      this._variation,
    );
  }

  /** Every blade runs its style on its own LEDs, then lands in its place in `leds`. */
  private renderSeveralBlades(mainBridge: TemplateEvalBridge, mainCode: string, deltaMs: number, config: BladeConfig): boolean {
    let ok = true;
    this._topology.segments.forEach((segment, index) => {
      const count = segment.endLED - segment.startLED + 1;
      if (count <= 0 || segment.copiesMain) return;
      let blade = this._otherBlades.get(segment.id);
      if (!blade || (index === 0 && blade.bridge !== mainBridge)) {
        blade = { bridge: index === 0 ? mainBridge : new TemplateEvalBridge(), leds: new LEDArray(count), live: false };
        // Added to a blade that is lit already.
        if (index > 0 && this._state === BladeState.ON) blade.bridge.switchOn();
        this._otherBlades.set(segment.id, blade);
      }
      const { bridge, leds } = blade;
      const style = this.styleOf(segment);
      const turn = style?.design && this._ownTurns.get(segment.id);
      if (index > 0) {
        // It may light up later than the main blade and still be at it when that is out.
        if (turn) blade.live = turn.live;
        else if (this._liveStage === 'waiting') blade.live = this._live;
        else if (!this._live && !bridge.transitioning) blade.live = false;
        bridge.liveTransitions = blade.live;
        bridge.onOffSoundMs = this.onOffSoundMs(style?.design ?? config);
        ok = bridge.setTemplate(style?.code ?? mainCode) && ok;
      }
      ok = ok && this.runTemplate(bridge, leds, deltaMs);
      if (!ok) return;
      if (turn) turn.running = turn.live;
      for (let i = 0; i < count; i++) {
        this.leds.setPixel(this.ledAt(segment, i), leds.getR(i), leds.getG(i), leds.getB(i));
      }
      if (bridge.delegatesIgnitionMask) this.applyIgnitionMask(style?.design ?? config, segment);
    });
    return ok;
  }

  /** The crystal chamber runs in every state: it can glow while the blade is off. */
  private updateCrystal(deltaMs: number): void {
    if (this._crystal) this.runTemplate(this._crystal.bridge, this._crystal.leds, deltaMs);
  }

  // ─── Output ───

  /**
   * Return the raw LED pixel buffer (Uint8Array of R,G,B triplets).
   */
  getPixels(): Uint8Array {
    return this.leds.buffer;
  }

  /**
   * Return the current blade state.
   */
  getState(): BladeState {
    return this._state;
  }

  /**
   * OV8 — capture a snapshot RGB buffer for the given blade state.
   *
   * Creates a scratch BladeEngine (same topology), forces it into the
   * target state, optionally triggers + holds a single effect, advances
   * it by enough simulated time for styles + effects to converge, then
   * returns a COPY of the scratch engine's pixel buffer. The main
   * engine instance is untouched.
   *
   * Intended for UI snapshot grids (Inspector STATE tab) that want to
   * preview "what does CLASH / BLAST / LOCKUP / etc. look like at this
   * config right now?" without interrupting the main engine tick.
   *
   * Returns a Uint8Array of R,G,B triplets length = 3 * totalLEDs.
   */
  captureStateFrame(
    state: BladeState,
    config: BladeConfig,
    effectHeld?: EffectType,
    options?: { progress?: number; settleMs?: number },
  ): Uint8Array {
    const scratch = new BladeEngine(this._topology);
    const settleMs = options?.settleMs ?? 120;
    const progress = Math.max(0, Math.min(1, options?.progress ?? 1));

    if (state === BladeState.OFF) {
      // Already-off scratch — one update to zero the pixels.
      scratch.update(1, config);
      return new Uint8Array(scratch.leds.buffer);
    }

    // Force the state machine into a fully-extended ON. Ignition /
    // retraction / preon are all expressed by directly setting the
    // private state + progress fields; the normal ignite() path would
    // otherwise walk through PREON → IGNITING gradually.
    scratch['_state'] = BladeState.ON;
    scratch['_extendProgress'] = 1;
    // One tick to let styles sample a stable time anchor.
    scratch.update(settleMs, config);

    // Reinterpret the requested state on top of the ON baseline.
    switch (state) {
      case BladeState.PREON:
        scratch['_state'] = BladeState.PREON;
        scratch['_preonElapsed'] = Math.floor(progress * (config.preonMs ?? 300));
        break;
      case BladeState.IGNITING:
        scratch['_state'] = BladeState.IGNITING;
        scratch['_extendProgress'] = progress;
        scratch['_sinceIgnition'] = progress * config.ignitionMs;
        break;
      case BladeState.RETRACTING:
        scratch['_state'] = BladeState.RETRACTING;
        // Retraction progress counts DOWN from 1 → 0, so pass the
        // caller's progress through directly (0.5 = half-retracted).
        scratch['_extendProgress'] = 1 - progress;
        break;
      case BladeState.ON:
      default:
        scratch['_state'] = BladeState.ON;
        scratch['_extendProgress'] = 1;
        break;
    }

    // Hold an effect on top of the captured state, if requested.
    // Sustained effects (lockup / drag / melt / lightning / force)
    // will remain active for this snapshot; one-shots (clash / blast /
    // stab) fire and are captured at their peak via the settleMs tick.
    if (effectHeld) {
      scratch.triggerEffect(effectHeld, { position: 0.5 });
    }

    scratch.update(settleMs, config);
    return new Uint8Array(scratch.leds.buffer);
  }

  /**
   * Reset the engine to initial state (OFF, all LEDs dark).
   */
  reset(): void {
    this._state = BladeState.OFF;
    this._extendProgress = 0;
    this._elapsedTime = 0;
    this._clashCount = 0;
    this._blastCount = 0;
    this._ability = undefined;
    this.batteryLevel = 1;
    this._timeScale = 1.0;
    this.leds.clear();
    this._lastRenderPath = 'off';
    this._live = false;
    this._liveStage = 'new';
    this._sinceIgnition = Infinity;
    for (const bridge of this.bridges()) bridge.switchOff();
    this.setOwnProgress(0);
    this.motion.reset();
    this.segmentDelayProgress.clear();
    // Reset all active effects
    for (const effect of this.effectPool.values()) {
      effect.reset();
    }
    this._activeEffectTypes.clear();
    this._oneShotPulses.clear();
  }

  // ─── Private: Extend progress ───

  /** How long this ignition or retraction takes. */
  private turningMs(config: BladeConfig, turning: 'ignition' | 'retraction'): number {
    const set = turning === 'ignition' ? config.ignitionMs : config.retractionMs;
    const sound = this.soundLengths[turning];
    // 100 ms: codegen's SHORTEST_SOUND_MS.
    return Math.max(1, config.matchSound?.[turning] && sound !== undefined && sound >= 100 ? sound : set);
  }

  /** What `WavLen` reads while this look turns on or off; undefined is "unknown". */
  private onOffSoundMs(config: BladeConfig): number | undefined {
    const turning = this._state === BladeState.RETRACTING ? 'retraction' : 'ignition';
    return this.soundLengths[turning] ?? (config.matchSound?.[turning] ? this.turningMs(config, turning) : undefined);
  }

  /** What `WavLen` reads for an effect; 0 is "no sound", undefined "unknown". */
  private effectSoundMs(type: EffectType): number | undefined {
    const known = this.soundLengths[type];
    if (known !== undefined) return known;
    const matched = type === 'blast' ? this._matchSound?.blast : (type === 'clash' || type === 'stab') && this._matchSound?.clash;
    return matched ? 0 : undefined;
  }

  /**
   * Once per ignition or retraction: does the template run it, or does the
   * engine draw a mask?
   */
  private chooseLive(config: BladeConfig): void {
    if (this._state !== BladeState.IGNITING && this._state !== BladeState.RETRACTING) {
      this._live = false;
      return;
    }
    if (this._liveStage !== 'new') return;
    this._liveStage = 'waiting';
    const runs = this._renderMode === 'template-eval' && Boolean(this._previewTemplateCode || config.importedRawCode);
    this._live = runs && this.turnsAsCode(config);
    for (const { design, turn } of this.ownBlades()) {
      turn.live = runs && this.turnsAsCode(design);
      turn.running = false;
    }
  }

  /** Whether the exported code of this look has to run to show how it turns on or off. */
  private turnsAsCode(config: BladeConfig): boolean {
    const { ignitionId, retractionId } = this.chosenTransitions(config, this.motion.bladeAngle);
    return this._state === BladeState.RETRACTING
      ? runsAsCode(retractionId, true) || paceFor(retractionId, config.retractionEasing) !== null
      : runsAsCode(ignitionId, false) || paceFor(ignitionId, config.ignitionEasing) !== null;
  }

  /** Blades with a look of their own go out and in at their own speed. */
  private updateOwnBlades(deltaMs: number, config: BladeConfig): void {
    const inwards = this._state === BladeState.RETRACTING;
    for (const { segment, design, turn } of this.ownBlades()) {
      if (inwards) turn.progress = Math.max(0, turn.progress - deltaMs / this.turningMs(design, 'retraction'));
      else if (this._sinceIgnition >= this.delayOf(segment, config)) {
        turn.progress = Math.min(1, turn.progress + deltaMs / this.turningMs(design, 'ignition'));
      }
      if (!turn.live) continue;
      const over = turn.running && !this._otherBlades.get(segment.id)?.bridge.transitioning;
      if (over) turn.live = false;
      if (inwards) turn.progress = over ? 0 : Math.max(turn.progress, 0.001);
      else turn.progress = over ? 1 : Math.min(turn.progress, 0.999);
    }
  }

  private updateExtendProgress(deltaMs: number, config: BladeConfig): void {
    if (this._state === BladeState.IGNITING) {
      const rate = deltaMs / this.turningMs(config, 'ignition');
      this._extendProgress = Math.min(1, this._extendProgress + rate);
    } else if (this._state === BladeState.RETRACTING) {
      const rate = deltaMs / this.turningMs(config, 'retraction');
      this._extendProgress = Math.max(0, this._extendProgress - rate);
    }
    if (!this._live) return;
    // The code decides when it is over, which can depend on how it was held.
    const over = this._liveStage === 'running' && !this._templateEvalBridge?.transitioning;
    if (this._state === BladeState.IGNITING) {
      this._extendProgress = over ? 1 : Math.min(this._extendProgress, 0.999);
    } else {
      this._extendProgress = over ? 0 : Math.max(this._extendProgress, 0.001);
    }
  }

  // ─── Private: State machine ───

  private updateStateMachine(): void {
    if (this._state === BladeState.IGNITING && this._extendProgress >= 1) {
      this._extendProgress = 1;
      this._state = BladeState.ON;
      this._live = false;
    } else if (this._state === BladeState.RETRACTING && this._extendProgress <= 0 && this.ownBlades().every(({ turn }) => turn.progress <= 0)) {
      this._extendProgress = 0;
      this._state = BladeState.OFF;
      this._live = false;
    }
  }

  // ─── Private: Segment rendering ───

  /** The design's ignition and retraction for how the hilt is held. */
  private chosenTransitions(
    config: BladeConfig,
    bladeAngle: number,
    segment: BladeSegment = this._topology.segments[0]!,
  ): { ignitionId: string; retractionId: string } {
    // Use config values (from the UI) rather than segment defaults,
    // so that changing ignition/retraction style in the UI is immediately visible.
    const ignitionId = config.ignition ?? segment.ignition;
    const retractionId = config.retraction ?? segment.retraction;
    if (!config.dualModeIgnition) return { ignitionId, retractionId };
    // Dual-mode ignition: select ignition/retraction based on blade angle
    return bladeAngle > (config.ignitionAngleThreshold ?? 0.3)
      ? { ignitionId: config.ignitionUp ?? ignitionId, retractionId: config.retractionUp ?? retractionId }
      : { ignitionId: config.ignitionDown ?? ignitionId, retractionId: config.retractionDown ?? retractionId };
  }

  /**
   * Resolve this frame's ignition-or-retraction animation and eased
   * progress for one segment. Shared by the parameter-engine pipeline
   * (`renderSegment`) and the template-eval mask (`applyIgnitionMask`), so
   * both render modes draw the same ignition / retraction shape — per
   * segment delay, easing, dual-mode (angle-selected) ignition and custom
   * curves included.
   */
  private resolveSegmentIgnition(
    segment: BladeSegment,
    config: BladeConfig,
    bladeAngle: number,
  ): { animation: IgnitionAnimation; progress: number } {
    // Per-segment ignition progress, accounting for delay
    const segmentProgress = this.getSegmentExtendProgress(segment, config);
    // Its turn hasn't come, or it is in before the others. Some animations show the first LED at 0 already.
    const waits = segment !== this._topology.segments[0] || this._state === BladeState.RETRACTING;
    if (segmentProgress <= 0 && waits) return { animation: DARK, progress: 0 };

    const { ignitionId, retractionId } = this.chosenTransitions(config, bladeAngle, segment);

    const ignition = this.getIgnition(ignitionId);
    const retraction = this.getRetraction(retractionId);

    return this._state === BladeState.RETRACTING
      ? { animation: retraction, progress: this.atPace(segmentProgress, retractionId, config) }
      : { animation: ignition, progress: this.atPace(segmentProgress, ignitionId, config) };
  }

  /**
   * Template-eval counterpart of the mask step in `renderSegment`: scale
   * the evaluated LED buffer by the configured ignition / retraction mask.
   * Only called when the template's on/off behaviour is an `InOutTrL`
   * layer (`TemplateEvalBridge.delegatesIgnitionMask`), which the
   * interpreter renders as a no-op. Purely multiplicative — it can only
   * darken pixels, so it cannot reintroduce the PR #357 white-out.
   */
  private applyIgnitionMask(config: BladeConfig, segment: BladeSegment): void {
    const ignitionCtx: IgnitionContext = {
      bladeAngle: this.motion.bladeAngle,
      swingSpeed: this.motion.swingSpeed,
      twistAngle: this.motion.twistAngle,
      config,
      time: this._elapsedTime,
    };
    const leds = this.leds;
    const segmentLength = segment.endLED - segment.startLED + 1;
    if (segmentLength <= 0) return;
    const { animation, progress } = this.resolveSegmentIgnition(segment, config, ignitionCtx.bladeAngle);
    const part = litPartOfSegment(config, segment);
    const last = Math.min(segment.endLED, leds.count - 1);
    for (let led = segment.startLED; led <= last; led++) {
      const pos = segmentPosition(segment, led, segmentLength) / part;
      if (part < 1 && pos > 1) continue; // dark already
      const mask = animation.getMask(pos, progress, ignitionCtx);
      if (mask >= 1) continue;
      const m = Math.max(0, mask);
      leds.setPixel(led, leds.getR(led) * m, leds.getG(led) * m, leds.getB(led) * m);
    }
  }

  private renderSegment(
    segment: BladeSegment,
    styleContext: StyleContext,
    config: BladeConfig,
  ): void {
    const segmentLength = segment.endLED - segment.startLED + 1;
    if (segmentLength <= 0) return;

    // Ignition / retraction animation + eased progress (shared with the
    // template-eval mask so both render modes draw the same shape).
    const { animation: activeIgnition, progress: easedProgress } =
      this.resolveSegmentIgnition(segment, config, styleContext.bladeAngle);

    // Build ignition context for motion-reactive ignition types
    const ignitionCtx: IgnitionContext = {
      bladeAngle: styleContext.bladeAngle,
      swingSpeed: styleContext.swingSpeed,
      twistAngle: styleContext.twistAngle,
      config,
      time: this._elapsedTime,
    };

    // Resolve layers — if segment mirrors another, use that segment's layers
    const layers = this.resolveSegmentLayers(segment);

    // Compute rotation offset for segments with rotationRPM (e.g., inquisitor ring)
    const rotationOffset = segment.animationConfig?.rotationRPM
      ? (this._elapsedTime * segment.animationConfig.rotationRPM / 60000) % 1.0
      : 0;

    const part = this._renderMode === 'xenopixel' ? 1 : litPartOfSegment(config, segment);
    const onlyMain = this.isMain(segment) || this._renderMode === 'xenopixel' || this.styleOf(segment)?.design;
    const othersColor = onlyMain ? undefined : config.otherBlades?.color;
    if (othersColor) {
      config = { ...config, baseColor: othersColor };
      styleContext = { ...styleContext, config };
    }

    for (let led = segment.startLED; led <= segment.endLED; led++) {
      // Normalized position within the lit part of this segment (0 = start,
      // 1 = end), flipped for reversed segments.
      const pos = segmentPosition(segment, led, segmentLength) / part;
      if (part < 1 && pos > 1) {
        this.leds.setPixel(led, 0, 0, 0);
        continue;
      }

      // Apply rotation offset for spinning segments (inquisitor ring)
      let stylePos = pos;
      if (rotationOffset > 0) {
        stylePos = (pos + rotationOffset) % 1.0;
      }

      // ─── Layer compositing ───
      let finalColor: RGB = { r: 0, g: 0, b: 0 };
      let hasBase = false;

      for (let layerIdx = 0; layerIdx < layers.length; layerIdx++) {
        const layer = layers[layerIdx];
        // Transform position based on layer direction
        const transformedPos = transformPosition(stylePos, layer.direction);

        // For the base layer (index 0), use config.style from the UI
        // so that changing the style selector is immediately visible.
        const styleId = (layerIdx === 0 && config.style) ? config.style : layer.style;
        const style = this.getStyle(styleId);
        const layerColor = style.getColor(transformedPos, this._elapsedTime, styleContext);

        if (!hasBase) {
          // First layer: set as base
          finalColor = { r: layerColor.r, g: layerColor.g, b: layerColor.b };
          hasBase = true;
          // Apply first layer opacity
          if (layer.opacity < 1) {
            finalColor = scaleColor(finalColor, layer.opacity);
          }
        } else {
          // Subsequent layers: blend onto base
          finalColor = applyBlendMode(finalColor, layerColor, layer.opacity, layer.blendMode);
        }
      }

      // If no layers produced color, fallback to black
      if (!hasBase) {
        finalColor = { r: 0, g: 0, b: 0 };
      }

      // ─── Apply ignition/retraction mask ───
      const mask = activeIgnition.getMask(pos, easedProgress, ignitionCtx);
      if (mask < 1) {
        finalColor = scaleColor(finalColor, mask);
      }

      // ─── Apply active effects (per-segment scoping) ───
      finalColor = this.applyEffectsForSegment(finalColor, pos, styleContext, segment);

      // ─── Write to LED array ───
      this.leds.setPixelRGB(led, clampColor(finalColor));
    }
  }

  /**
   * How far this blade is out. A blade with a delay starts that much later and
   * then takes as long as the main one, as `IgnitionDelay` does; all of them
   * go back in together.
   */
  private getSegmentExtendProgress(segment: BladeSegment, config: BladeConfig): number {
    if (this.styleOf(segment)?.design) return this._ownTurns.get(segment.id)?.progress ?? this._extendProgress;
    const delay = this.delayOf(segment, config);
    if (delay <= 0) return this._extendProgress;
    const own = Math.max(0, Math.min(1, (this._sinceIgnition - delay) / this.turningMs(config, 'ignition')));
    return this._state === BladeState.RETRACTING ? Math.min(own, this._extendProgress) : own;
  }

  /** How long after the main blade this one lights up, in ms. `config` is the main blade's. */
  private delayOf(segment: BladeSegment, config: BladeConfig): number {
    if (this.isMain(segment)) return 0;
    return this.styleOf(segment)?.delayMs ?? (otherBladesDelay(config) || segment.ignitionDelay);
  }

  /** Progress at the pace of this ignition or retraction. */
  private atPace(progress: number, id: string, config: BladeConfig): number {
    if (this._state === BladeState.RETRACTING) {
      // Progress goes 1→0 here; a pace wants how much is done.
      const pace = paceFor(id, config.retractionEasing);
      return pace ? 1 - pace(1 - progress) : progress;
    }
    return paceFor(id, config.ignitionEasing)?.(progress) ?? progress;
  }

  /**
   * Resolve layers for a segment, following mirrorOf references.
   */
  private resolveSegmentLayers(segment: BladeSegment): BladeSegment['layers'] {
    if (segment.mirrorOf) {
      const mirrored = this._topology.segments.find((s) => s.id === segment.mirrorOf);
      if (mirrored) {
        return mirrored.layers;
      }
    }
    return segment.layers;
  }

  // ─── Private: Effect application ───

  /**
   * Apply effects to a pixel, respecting the segment's effectScoping setting.
   *
   * - 'mirror-main': Apply global effects (keyed with '_global') — same as main blade.
   * - 'independent': Only apply effects triggered with this segment's specific segmentId.
   * - 'ignore': Skip all effects (accents, blade plugs, rings).
   */
  private applyEffectsForSegment(
    color: RGB,
    position: number,
    styleContext: StyleContext,
    segment: BladeSegment,
  ): RGB {
    const scoping: EffectScoping = segment.effectScoping ?? 'mirror-main';

    // 'ignore' — no effects applied
    if (scoping === 'ignore') {
      return color;
    }

    let result = color;
    for (const [key, effect] of this.effectPool.entries()) {
      if (!effect.isActive()) continue;

      // Determine if this effect applies to the current segment
      if (scoping === 'mirror-main') {
        // Only apply global (unsegmented) effects
        if (!key.startsWith('_global-')) continue;
      } else if (scoping === 'independent') {
        // Only apply effects triggered for this specific segment
        if (!key.startsWith(`${segment.id}-`)) continue;
      }

      // Elapsed / progress on the engine's simulated clock (the same clock
      // triggerEffect stamped the activation with).
      const { elapsed, progress } = effect.timing(this._elapsedTime);

      const effectContext: EffectContext = {
        ...styleContext,
        elapsed,
        progress,
      };

      result = effect.apply(result, position, effectContext);
    }
    return result;
  }

  /**
   * End-of-frame effect bookkeeping, independent of the render path:
   *
   * - Retire finished activations on the engine clock. Effects used to
   *   deactivate only inside their own `apply()`, which only the
   *   parameter engine calls — under template-eval every one-shot (and
   *   every released lockup) stayed "active" forever.
   * - Retire this frame's one-shot pulses from the modulation set.
   *
   * Inactive effects stay pooled and are reused on the next trigger.
   */
  private cleanupEffects(): void {
    const now = this._elapsedTime;
    for (const effect of this.effectPool.values()) {
      if (effect.isActive() && !effect.isHeld() && effect.timing(now).progress >= 1) {
        effect.reset();
      }
    }
    for (const type of this._oneShotPulses) {
      if (!this.isEffectHeldAnywhere(type)) this._activeEffectTypes.delete(type);
    }
    this._oneShotPulses.clear();
  }

  // ─── Private: Lazy instance caches ───

  private getStyle(id: string): BladeStyle {
    // In Xenopixel mode, look up the xeno-prefixed style from the
    // Xeno registry first. If the caller passes a KyberStation style
    // ID (e.g. 'fire'), try to resolve the xeno equivalent ('xeno-fire');
    // if already xeno-prefixed, use as-is.
    if (this._renderMode === 'xenopixel') {
      const xenoId = id.startsWith('xeno-') ? id : `xeno-${id}`;
      let style = this.styleCache.get(xenoId);
      if (!style) {
        const factory = XENO_STYLE_REGISTRY[xenoId];
        if (factory) {
          style = factory();
          this.styleCache.set(xenoId, style);
          return style;
        }
        // Fallback to xeno-steady (Xenopixel's safe default)
        const fallback = XENO_STYLE_REGISTRY['xeno-steady']!;
        style = fallback();
        this.styleCache.set(xenoId, style);
      }
      return style;
    }

    let style = this.styleCache.get(id);
    if (!style) {
      style = createStyle(id);
      this.styleCache.set(id, style);
    }
    return style;
  }

  private getEffect(type: EffectType, segmentId: string = '_global'): BladeEffect {
    const key = `${segmentId}-${type}`;
    let effect = this.effectPool.get(key);
    if (!effect) {
      effect = createEffect(type);
      this.effectPool.set(key, effect);
    }
    return effect;
  }

  private getIgnition(id: string): IgnitionAnimation {
    // In Xenopixel mode, use the Xeno ignition registry.
    if (this._renderMode === 'xenopixel') {
      return this.getXenoIgnition(id);
    }
    let ignition = this.ignitionCache.get(id);
    if (!ignition) {
      ignition = createIgnition(id);
      this.ignitionCache.set(id, ignition);
    }
    return ignition;
  }

  private getRetraction(id: string): IgnitionAnimation {
    // In Xenopixel mode, Xeno ignitions serve as both ignition and
    // retraction animations (the firmware uses the same set for both).
    if (this._renderMode === 'xenopixel') {
      return this.getXenoIgnition(id);
    }
    let retraction = this.retractionCache.get(id);
    if (!retraction) {
      retraction = createRetraction(id);
      this.retractionCache.set(id, retraction);
    }
    return retraction;
  }

  /**
   * Resolve a Xenopixel ignition animation from the Xeno registry.
   * Handles both xeno-prefixed IDs ('xeno-standard') and bare KyberStation
   * IDs ('standard') by attempting a xeno- prefix lookup first.
   */
  private getXenoIgnition(id: string): IgnitionAnimation {
    const xenoId = id.startsWith('xeno-') ? id : `xeno-${id}`;
    let ignition = this.ignitionCache.get(xenoId);
    if (!ignition) {
      const factory = XENO_IGNITION_REGISTRY[xenoId];
      if (factory) {
        ignition = factory();
      } else {
        // Fallback to xeno-standard
        ignition = XENO_IGNITION_REGISTRY['xeno-standard']!();
      }
      this.ignitionCache.set(xenoId, ignition);
    }
    return ignition;
  }
}
