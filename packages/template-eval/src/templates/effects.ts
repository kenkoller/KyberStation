// ─── Effect Layer Templates ───
// ResponsiveLockupL, ResponsiveClashL, BlastL, ResponsiveBlastL,
// ResponsiveStabL, ResponsiveDragL, ResponsiveLightningBlockL,
// ResponsiveMeltL, LockupTrL, TransitionEffectL, SimpleClashL, etc.
// Clean-room implementations based on ProffieOS documented behavior.

import { BaseStyleTemplate } from '../BaseStyle.js';
import type { BladeState, Color, EffectSystem, LockupType, StyleTemplate } from '../types.js';
import { BLACK, clamp, colorAlpha, PROFFIE_MAX } from '../types.js';
import { bump, ledToBladePos } from '../utils.js';
import { EffectDetector, isEffectTypeTag, isLockupTypeTag } from './tags.js';
import {
  blendTransition, CLEAR, isTransitionDone, restartTransition, toLayerColor, TrConcatTemplate,
} from './transitions.js';

/** Stand-in for an omitted transition argument — behaves like `TrInstant`. */
const INSTANT: StyleTemplate = {
  run() { /* stateless */ },
  getColor() { return BLACK; },
  getInteger() { return PROFFIE_MAX; },
  getChildren() { return []; },
};

/** Lifecycle of a lockup layer: dormant → held (BeginTr) → released (EndTr). */
type LockupPhase = 'idle' | 'active' | 'ending';

// ─── SimpleClashL<ClashColor, Ms?, WidthPct?> ───
// Simple clash flash at impact point.

export class SimpleClashLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly durationMs: number;
  private readonly widthPct: number;
  private clashTime = -1;
  private clashLocation = 0;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    this.durationMs = args[1]?.getInteger(0) ?? 200;
    this.widthPct = args[2]?.getInteger(0) ?? 50;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);

    const clashEvent = effects.getLastEffect('EFFECT_CLASH');
    if (clashEvent && clashEvent.startTimeMs > this.clashTime) {
      this.clashTime = clashEvent.startTimeMs;
      this.clashLocation = clashEvent.location;
    }
  }

  getColor(led: number): Color {
    if (this.clashTime < 0) return BLACK;

    const elapsed = this.state.timeMs - this.clashTime;
    if (elapsed >= this.durationMs) return BLACK;

    const numLeds = this.state.numLeds || 144;
    const centerLed = (this.clashLocation / PROFFIE_MAX) * numLeds;
    const width = (this.widthPct / 100) * numLeds;
    const dist = Math.abs(led - centerLed);

    if (dist > width) return BLACK;

    const spatialFade = 1 - dist / width;
    const timeFade = 1 - elapsed / this.durationMs;
    const alpha = spatialFade * timeFade;

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * clamp(alpha, 0, 1)),
      g: Math.round(c.g * clamp(alpha, 0, 1)),
      b: Math.round(c.b * clamp(alpha, 0, 1)),
    };
  }

  getChildren(): StyleTemplate[] {
    return [this.color];
  }
}

// ─── ResponsiveClashL<ClashColor, TrTransition?, TrReturn?, Top?, Bottom?, Size?> ───
// Clash effect with configurable transition, responsive to impact position.

export class ResponsiveClashLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly trTransition: StyleTemplate | null;
  private readonly trReturn: StyleTemplate | null;
  private readonly topPct: number;
  private readonly bottomPct: number;
  private readonly size: number;
  private clashTime = -1;
  private clashLocation = 0;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    this.trTransition = args[1] ?? null;
    this.trReturn = args[2] ?? null;
    this.topPct = args[3]?.getInteger(0) ?? PROFFIE_MAX;
    this.bottomPct = args[4]?.getInteger(0) ?? 0;
    this.size = args[5]?.getInteger(0) ?? (PROFFIE_MAX / 4);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
    this.trTransition?.run(state, effects);
    this.trReturn?.run(state, effects);

    const clashEvent = effects.getLastEffect('EFFECT_CLASH');
    if (clashEvent && clashEvent.startTimeMs > this.clashTime) {
      this.clashTime = clashEvent.startTimeMs;
      this.clashLocation = clashEvent.location;
    }
  }

  getColor(led: number): Color {
    if (this.clashTime < 0) return BLACK;

    const elapsed = this.state.timeMs - this.clashTime;
    // Default 300ms decay
    const durationMs = 300;
    if (elapsed >= durationMs) return BLACK;

    const numLeds = this.state.numLeds || 144;
    const bladePos = ledToBladePos(led, numLeds);

    const clampedLoc = clamp(this.clashLocation, this.bottomPct, this.topPct);
    const bumpVal = bump(bladePos, clampedLoc, this.size);
    const timeFade = 1 - elapsed / durationMs;
    const alpha = (bumpVal / PROFFIE_MAX) * timeFade;

    if (alpha < 0.01) return BLACK;

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * clamp(alpha, 0, 1)),
      g: Math.round(c.g * clamp(alpha, 0, 1)),
      b: Math.round(c.b * clamp(alpha, 0, 1)),
    };
  }

  getChildren(): StyleTemplate[] {
    const children: StyleTemplate[] = [this.color];
    if (this.trTransition) children.push(this.trTransition);
    if (this.trReturn) children.push(this.trReturn);
    return children;
  }
}

// ─── BlastL<BlastColor, FadeMs?, Size?, WaveMs?> ───
// Blast effect — marks from blaster deflection.

export class BlastLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly fadeMs: number;
  private readonly size: number;
  private readonly waveMs: number;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    this.fadeMs = args[1]?.getInteger(0) ?? 400;
    this.size = args[2]?.getInteger(0) ?? 200;
    this.waveMs = args[3]?.getInteger(0) ?? 100;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
  }

  getColor(led: number): Color {
    const effects = this.effects;
    if (!effects) return BLACK;

    const blastEvents = effects.getEffects('EFFECT_BLAST');
    if (blastEvents.length === 0) return BLACK;

    const numLeds = this.state.numLeds || 144;
    let maxAlpha = 0;

    for (const event of blastEvents) {
      const elapsed = this.state.timeMs - event.startTimeMs;
      if (elapsed >= this.fadeMs || elapsed < 0) continue;

      const timeFade = 1 - elapsed / this.fadeMs;
      const centerLed = (event.location / PROFFIE_MAX) * numLeds;
      const dist = Math.abs(led - centerLed);
      const sizeInLeds = (this.size / PROFFIE_MAX) * numLeds;

      if (dist > sizeInLeds) continue;

      const spatialFade = 1 - dist / sizeInLeds;
      const wave = this.waveMs > 0
        ? 0.5 + 0.5 * Math.sin((elapsed / this.waveMs) * Math.PI * 2)
        : 1;
      const alpha = spatialFade * timeFade * wave;
      maxAlpha = Math.max(maxAlpha, alpha);
    }

    if (maxAlpha < 0.01) return BLACK;

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * clamp(maxAlpha, 0, 1)),
      g: Math.round(c.g * clamp(maxAlpha, 0, 1)),
      b: Math.round(c.b * clamp(maxAlpha, 0, 1)),
    };
  }

  getChildren(): StyleTemplate[] {
    return [this.color];
  }
}

// ─── ResponsiveBlastL<BlastColor, FadeMs?, Size?, WaveMs?, WaveSize?> ───
// Like BlastL but with additional wave propagation.

export class ResponsiveBlastLTemplate extends BlastLTemplate {
  // Inherits behavior from BlastL — the wave propagation
  // is a visual enhancement we can add later.
}

// ─── ResponsiveLockupL<Color, TR1, TR2, TOP, BOTTOM, SIZE> ───
// Spatial lockup. ProffieOS defines it as
//
//   LockupTrL<AlphaL<COLOR, Bump<Scale<BladeAngle<>, TOP, BOTTOM>, SIZE>>,
//             TR1, TR2, SaberBase::LOCKUP_NORMAL>
//
// so it only reacts to a NORMAL lockup (not drag / melt / lightning
// block), the bump centre slides between TOP and BOTTOM with the blade
// angle, and TR1 / TR2 are the begin / end transitions. KyberStation's
// codegen emits TOP / BOTTOM symmetrically around the placed lockup
// position, so at a level blade the bump sits exactly on that position.

/** ProffieOS defaults (TOP varies 4000–26000 with angle upstream; BOTTOM 6000; SIZE 9000–14000 with swing). */
const RESPONSIVE_LOCKUP_DEFAULT_TOP = 26000;
const RESPONSIVE_LOCKUP_DEFAULT_BOTTOM = 6000;
const RESPONSIVE_LOCKUP_DEFAULT_SIZE = 9000;

export class ResponsiveLockupLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly trBegin: StyleTemplate;
  private readonly trEnd: StyleTemplate;
  private readonly top: StyleTemplate | null;
  private readonly bottom: StyleTemplate | null;
  private readonly size: StyleTemplate | null;
  private phase: LockupPhase = 'idle';

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    this.trBegin = args[1] ?? INSTANT;
    this.trEnd = args[2] ?? INSTANT;
    this.top = args[3] ?? null;
    this.bottom = args[4] ?? null;
    this.size = args[5] ?? null;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
    this.trBegin.run(state, effects);
    this.trEnd.run(state, effects);
    this.top?.run(state, effects);
    this.bottom?.run(state, effects);
    this.size?.run(state, effects);

    const held = effects.lockupType === 'LOCKUP_NORMAL';
    if (held && this.phase !== 'active') {
      this.phase = 'active';
      restartTransition(this.trBegin, state.timeMs);
    } else if (!held && this.phase === 'active') {
      this.phase = 'ending';
      restartTransition(this.trEnd, state.timeMs);
    }
  }

  getColor(led: number): Color {
    if (this.phase === 'idle') return BLACK;
    const trAlpha = this.phase === 'active'
      ? this.trBegin.getInteger(led) / PROFFIE_MAX
      : 1 - this.trEnd.getInteger(led) / PROFFIE_MAX;
    if (trAlpha <= 0) return BLACK;

    const numLeds = this.state.numLeds || 144;
    const top = this.top?.getInteger(led) ?? RESPONSIVE_LOCKUP_DEFAULT_TOP;
    const bottom = this.bottom?.getInteger(led) ?? RESPONSIVE_LOCKUP_DEFAULT_BOTTOM;
    // Scale<BladeAngle<>, TOP, BOTTOM>
    const lockPos = top + ((bottom - top) * this.state.bladeAngle) / PROFFIE_MAX;
    const lockSize = this.size?.getInteger(led) ?? RESPONSIVE_LOCKUP_DEFAULT_SIZE;

    const bladePos = ledToBladePos(led, numLeds);
    const bumpVal = bump(bladePos, lockPos, lockSize);
    const alpha = clamp((bumpVal / PROFFIE_MAX) * trAlpha, 0, 1);
    if (alpha < 0.01) return BLACK;

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * alpha),
      g: Math.round(c.g * alpha),
      b: Math.round(c.b * alpha),
    };
  }

  getChildren(): StyleTemplate[] {
    const children: StyleTemplate[] = [this.color, this.trBegin, this.trEnd];
    if (this.top) children.push(this.top);
    if (this.bottom) children.push(this.bottom);
    if (this.size) children.push(this.size);
    return children;
  }
}

// ─── LockupTrL<Color, BeginTr, EndTr, LockupType, Condition?> ───
// The canonical ProffieOS signature (styles/lockup_tr.h) — and the shape
// KyberStation's codegen emits:
//
//   LockupTrL<COLOR, BeginTr, EndTr, SaberBase::LOCKUP_*, CONDITION = Int<1>>
//
// When a lockup of the matching type begins (and CONDITION is non-zero at
// that moment) the layer runs BeginTr from transparent → COLOR, holds
// COLOR while the lockup is held, then runs EndTr from COLOR →
// transparent when the lockup ends. Both transitions restart on their
// trigger, exactly like ProffieOS calls `begin()` on them.
//
// Legacy shape: early template-eval tests used a non-ProffieOS 5-arg form
// `<COLOR, BeginTr, HoldTr, EndTr, LOCKUP_TYPE?>` where the lockup tag
// sits in slot 4 (or is absent → match any non-NONE lockup). It is still
// accepted so hand-written fixtures keep rendering; it is detected by the
// tag NOT being in slot 3.
//
// Before 2026-09 the class only understood the legacy layout, so the real
// 4-arg codegen shape was misread: every LockupTrL matched ANY lockup
// type (tag landed in the "EndTr" slot) and the lockup colour never faded
// out (the tag's getInteger() is 0 → "end progress" stuck at 0).

export class LockupTrLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly trBegin: StyleTemplate;
  /** Legacy-shape hold transition. Always null for the canonical shape. */
  private readonly trHold: StyleTemplate | null;
  private readonly trEnd: StyleTemplate;
  /** Canonical-shape CONDITION function, or null (≡ Int<1>). */
  private readonly condition: StyleTemplate | null;
  /** Lockup type this layer activates for, or null to match any non-NONE lockup. */
  private readonly matchType: LockupType | null;
  private phase: LockupPhase = 'idle';

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    const slot3 = args[3];
    if (isLockupTypeTag(slot3)) {
      // Canonical ProffieOS layout.
      this.trBegin = args[1] ?? INSTANT;
      this.trEnd = args[2] ?? INSTANT;
      this.trHold = null;
      this.matchType = slot3.getTag();
      this.condition = args[4] ?? null;
    } else {
      // Legacy 5-arg layout (tag in slot 4, or no tag at all).
      this.trBegin = args[1] ?? INSTANT;
      this.trHold = args[2] ?? INSTANT;
      this.trEnd = slot3 ?? INSTANT;
      const trailing = args[4];
      this.matchType = isLockupTypeTag(trailing) ? trailing.getTag() : null;
      this.condition = null;
    }
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
    this.trBegin.run(state, effects);
    this.trHold?.run(state, effects);
    this.trEnd.run(state, effects);
    this.condition?.run(state, effects);

    const matches = this.matchType === null
      ? effects.lockupType !== 'LOCKUP_NONE'
      : effects.lockupType === this.matchType;

    if (matches && this.phase !== 'active') {
      // ProffieOS evaluates CONDITION when the lockup begins; a zero
      // condition leaves this layer dormant for the whole lockup.
      if (this.condition && this.condition.getInteger(0) === 0) return;
      this.phase = 'active';
      restartTransition(this.trBegin, state.timeMs);
      if (this.trHold) restartTransition(this.trHold, state.timeMs);
    } else if (!matches && this.phase === 'active') {
      this.phase = 'ending';
      restartTransition(this.trEnd, state.timeMs);
    }
  }

  getColor(led: number): Color {
    if (this.phase === 'idle') return BLACK;

    const c = this.color.getColor(led);
    const color = toLayerColor(c, colorAlpha(c) / 255);
    // BeginTr blends transparent → COLOR (legacy shape: the hold transition
    // does, as it always did); EndTr blends COLOR → transparent.
    const { r, g, b } =
      this.phase === 'active'
        ? blendTransition(this.trHold ?? this.trBegin, CLEAR, color, led)
        : blendTransition(this.trEnd, color, CLEAR, led);
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
  }

  getChildren(): StyleTemplate[] {
    const children: StyleTemplate[] = [this.color, this.trBegin];
    if (this.trHold) children.push(this.trHold);
    children.push(this.trEnd);
    if (this.condition) children.push(this.condition);
    return children;
  }
}

// ─── ResponsiveStabL<StabColor, TrTransition?, TrReturn?, Size?, Position?> ───
// Stab effect at the tip of the blade.

export class ResponsiveStabLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly size: number;
  private stabTime = -1;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    // Skip transitions for now, use simple decay
    this.size = args[3]?.getInteger(0) ?? (PROFFIE_MAX / 4);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);

    const stabEvent = effects.getLastEffect('EFFECT_STAB');
    if (stabEvent && stabEvent.startTimeMs > this.stabTime) {
      this.stabTime = stabEvent.startTimeMs;
    }
  }

  getColor(led: number): Color {
    if (this.stabTime < 0) return BLACK;

    const elapsed = this.state.timeMs - this.stabTime;
    if (elapsed >= 300) return BLACK;

    const numLeds = this.state.numLeds || 144;
    // Stab is at the tip
    const tipPos = PROFFIE_MAX;
    const bladePos = ledToBladePos(led, numLeds);
    const bumpVal = bump(bladePos, tipPos, this.size);
    const timeFade = 1 - elapsed / 300;
    const alpha = (bumpVal / PROFFIE_MAX) * timeFade;

    if (alpha < 0.01) return BLACK;

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * clamp(alpha, 0, 1)),
      g: Math.round(c.g * clamp(alpha, 0, 1)),
      b: Math.round(c.b * clamp(alpha, 0, 1)),
    };
  }

  getChildren(): StyleTemplate[] {
    return [this.color];
  }
}

// ─── ResponsiveDragL<DragColor, TrTransition?, TrReturn?, Size?, Position?> ───
// Drag effect at the base of the blade (simulates dragging the blade tip).

export class ResponsiveDragLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private dragActive = false;
  private dragEndTime = -1;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);

    const beginEvent = effects.getLastEffect('EFFECT_DRAG_BEGIN');
    const endEvent = effects.getLastEffect('EFFECT_DRAG_END');

    if (beginEvent) {
      if (!endEvent || beginEvent.startTimeMs > endEvent.startTimeMs) {
        this.dragActive = true;
      }
    }
    if (endEvent) {
      if (!beginEvent || endEvent.startTimeMs > beginEvent.startTimeMs) {
        this.dragActive = false;
        this.dragEndTime = endEvent.startTimeMs;
      }
    }
  }

  getColor(led: number): Color {
    const numLeds = this.state.numLeds || 144;
    const tipRegionStart = numLeds * 0.85;

    if (this.dragActive) {
      if (led >= tipRegionStart) {
        const t = (led - tipRegionStart) / (numLeds - tipRegionStart);
        const c = this.color.getColor(led);
        const alpha = clamp(t, 0, 1);
        return {
          r: Math.round(c.r * alpha),
          g: Math.round(c.g * alpha),
          b: Math.round(c.b * alpha),
        };
      }
      return BLACK;
    }

    // Fade out after drag ends
    if (this.dragEndTime > 0) {
      const elapsed = this.state.timeMs - this.dragEndTime;
      if (elapsed >= 200) return BLACK;
      if (led >= tipRegionStart) {
        const fade = 1 - elapsed / 200;
        const c = this.color.getColor(led);
        return {
          r: Math.round(c.r * fade),
          g: Math.round(c.g * fade),
          b: Math.round(c.b * fade),
        };
      }
    }

    return BLACK;
  }

  getChildren(): StyleTemplate[] {
    return [this.color];
  }
}

// ─── ResponsiveLightningBlockL<Color, TrTransition?, TrReturn?, Size?> ───
// Lightning block — electrical crackling effect along the blade.

export class ResponsiveLightningBlockLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private blockActive = false;
  private blockEndTime = -1;
  private frameCounter = 0;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
    this.frameCounter++;

    // Lightning block uses lockup type
    if (effects.lockupType === 'LOCKUP_LIGHTNING_BLOCK') {
      this.blockActive = true;
    } else if (this.blockActive) {
      this.blockActive = false;
      this.blockEndTime = state.timeMs;
    }
  }

  getColor(led: number): Color {
    if (!this.blockActive) {
      if (this.blockEndTime > 0) {
        const elapsed = this.state.timeMs - this.blockEndTime;
        if (elapsed >= 200) return BLACK;
      }
      return BLACK;
    }

    // Lightning effect — random flashing per LED
    const seed = led * 31 + this.frameCounter * 7;
    const hash = ((seed * 2654435761) >>> 0) / 4294967296;

    if (hash > 0.85) {
      // This LED flashes
      const c = this.color.getColor(led);
      return {
        r: Math.round(c.r * (0.5 + hash * 0.5)),
        g: Math.round(c.g * (0.5 + hash * 0.5)),
        b: Math.round(c.b * (0.5 + hash * 0.5)),
      };
    }

    return BLACK;
  }

  getChildren(): StyleTemplate[] {
    return [this.color];
  }
}

// ─── ResponsiveMeltL<MeltColor, TrTransition?, TrReturn?, Size?> ───
// Melt effect at the tip — simulates the blade melting through something.

export class ResponsiveMeltLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private meltActive = false;
  private meltEndTime = -1;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);

    if (effects.lockupType === 'LOCKUP_MELT') {
      this.meltActive = true;
    } else if (this.meltActive) {
      this.meltActive = false;
      this.meltEndTime = state.timeMs;
    }
  }

  getColor(led: number): Color {
    const numLeds = this.state.numLeds || 144;
    const tipStart = numLeds * 0.9;

    const isActive = this.meltActive;
    const isFading = !isActive && this.meltEndTime > 0 &&
      (this.state.timeMs - this.meltEndTime) < 300;

    if (!isActive && !isFading) return BLACK;
    if (led < tipStart) return BLACK;

    const intensity = isActive
      ? 1.0
      : 1 - (this.state.timeMs - this.meltEndTime) / 300;

    const c = this.color.getColor(led);
    const alpha = clamp(intensity, 0, 1);
    return {
      r: Math.round(c.r * alpha),
      g: Math.round(c.g * alpha),
      b: Math.round(c.b * alpha),
    };
  }

  getChildren(): StyleTemplate[] {
    return [this.color];
  }
}

// ─── TransitionEffectL<Tr, Effect> ───
// Transparent until the effect fires, then runs the transition from
// transparent to transparent: what shows is what the transition paints on
// the way, e.g. the middle color of `TrConcat<TrInstant, C, TrFade<ms>>`
// (`styles/transition_effect.h`). Also takes the pre-OS7 form
// `TransitionEffectL<Color, TrIn, TrOut, Effect>`.

export class TransitionEffectLTemplate extends BaseStyleTemplate {
  private readonly transition: StyleTemplate;
  private readonly detector: EffectDetector;
  private running = false;

  constructor(args: StyleTemplate[]) {
    super();
    const tag = args.find(isEffectTypeTag);
    this.transition =
      args.length >= 4 ? new TrConcatTemplate([args[1]!, args[0]!, args[2]!]) : args[0]!;
    this.detector = new EffectDetector(tag?.getTag() ?? 'EFFECT_CLASH');
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    if (this.detector.detect(state, effects)) {
      restartTransition(this.transition, state.timeMs);
      this.running = true;
    }
    if (!this.running) return;
    this.transition.run(state, effects);
    if (isTransitionDone(this.transition, state.numLeds)) this.running = false;
  }

  getColor(led: number): Color {
    if (!this.running) return BLACK;
    const { r, g, b } = blendTransition(this.transition, CLEAR, CLEAR, led);
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
  }

  getChildren(): StyleTemplate[] {
    return [this.transition];
  }
}

// ─── EffectSequence<Effect, C1, C2, ...> ───
// Cycles through colors on each effect trigger.

export class EffectSequenceTemplate extends BaseStyleTemplate {
  private readonly colors: StyleTemplate[];
  private currentIndex = 0;
  private lastEventTime = -1;

  constructor(args: StyleTemplate[]) {
    super();
    // First arg is the effect type identifier — skip it
    this.colors = args.slice(1);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    for (const c of this.colors) c.run(state, effects);

    // Check for any clash event to advance
    const event = effects.getLastEffect('EFFECT_CLASH');
    if (event && event.startTimeMs > this.lastEventTime) {
      this.lastEventTime = event.startTimeMs;
      if (this.colors.length > 0) {
        this.currentIndex = (this.currentIndex + 1) % this.colors.length;
      }
    }
  }

  getColor(led: number): Color {
    if (this.colors.length === 0) return BLACK;
    return this.colors[this.currentIndex].getColor(led);
  }

  getChildren(): StyleTemplate[] {
    return this.colors;
  }
}

// ─── EffectIncrement<Effect, DurationMs, MaxCycles, C1, C2, ...> ───
// Like EffectSequence, but uses EffectIncrementF under the hood to
// cycle through color children on each trigger of the given effect.
// We treat it identically to EffectSequence for evaluation purposes.

export class EffectIncrementTemplate extends BaseStyleTemplate {
  private readonly colors: StyleTemplate[];
  private currentIndex = 0;
  private lastEventTime = -1;

  constructor(args: StyleTemplate[]) {
    super();
    // First 3 args: Effect, DurationMs, MaxCycles — skip them
    this.colors = args.slice(3);
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    for (const c of this.colors) c.run(state, effects);

    // Advance on any effect event
    const event = effects.getLastEffect('EFFECT_CLASH');
    if (event && event.startTimeMs > this.lastEventTime) {
      this.lastEventTime = event.startTimeMs;
      if (this.colors.length > 0) {
        this.currentIndex = (this.currentIndex + 1) % this.colors.length;
      }
    }
  }

  getColor(led: number): Color {
    if (this.colors.length === 0) return BLACK;
    return this.colors[this.currentIndex].getColor(led);
  }

  getInteger(led: number): number {
    const c = this.getColor(led);
    return Math.round((c.r + c.g + c.b) / 3 * PROFFIE_MAX / 255);
  }

  getChildren(): StyleTemplate[] {
    return this.colors;
  }
}

// ─── MultiTransitionEffectL<...> ───
// Convenience alias for TransitionEffectL with multiple phases.
// For our purposes, behaves same as TransitionEffectL.

export class MultiTransitionEffectLTemplate extends TransitionEffectLTemplate {}

// ─── ResponsiveBlastFadeL<BlastColor, Size?, FadeMs?, Top?, Bottom?> ───
// Blast effect with fade-out. Each blast event creates a localized color
// flash at the event position that fades over FadeMs. Size controls the
// spatial extent. Top/Bottom control the range of the blade affected.

export class ResponsiveBlastFadeLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly size: StyleTemplate | null;
  private readonly fadeMs: StyleTemplate | null;
  private readonly top: StyleTemplate | null;
  private readonly bottom: StyleTemplate | null;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    this.size = args[1] ?? null;
    this.fadeMs = args[2] ?? null;
    this.top = args[3] ?? null;
    this.bottom = args[4] ?? null;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
    this.size?.run(state, effects);
    this.fadeMs?.run(state, effects);
    this.top?.run(state, effects);
    this.bottom?.run(state, effects);
  }

  getColor(led: number): Color {
    const effects = (this as any)._effects as EffectSystem | undefined;
    // Access blast events via the last-effect API
    const event = effects?.getLastEffect('EFFECT_BLAST');
    if (!event) return BLACK;

    const fadeMs = this.fadeMs?.getInteger(led) ?? 400;
    const elapsed = this.state.timeMs - event.startTimeMs;
    if (elapsed < 0 || elapsed >= fadeMs) return BLACK;

    const numLeds = this.state.numLeds || 144;
    const sizeVal = this.size?.getInteger(led) ?? 2000;
    const sizeInLeds = (sizeVal / PROFFIE_MAX) * numLeds;
    const topVal = this.top?.getInteger(led) ?? (PROFFIE_MAX * 3 / 4);
    const bottomVal = this.bottom?.getInteger(led) ?? (PROFFIE_MAX / 4);
    const topLed = (topVal / PROFFIE_MAX) * numLeds;
    const bottomLed = (bottomVal / PROFFIE_MAX) * numLeds;

    // Position: random based on event time, clamped to top/bottom range
    const blastCenter = bottomLed + ((event.startTimeMs * 17) % Math.max(1, topLed - bottomLed));
    const dist = Math.abs(led - blastCenter);
    if (dist > sizeInLeds) return BLACK;

    const spatialFade = 1 - dist / Math.max(1, sizeInLeds);
    const timeFade = 1 - elapsed / fadeMs;
    const alpha = clamp(spatialFade * timeFade, 0, 1);

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * alpha),
      g: Math.round(c.g * alpha),
      b: Math.round(c.b * alpha),
    };
  }

  getChildren(): StyleTemplate[] {
    const children: StyleTemplate[] = [this.color];
    if (this.size) children.push(this.size);
    if (this.fadeMs) children.push(this.fadeMs);
    if (this.top) children.push(this.top);
    if (this.bottom) children.push(this.bottom);
    return children;
  }
}

// ─── ResponsiveBlastWaveL<BlastColor, FadeMs?, Size?, WaveSize?, WaveMs?, Top?, Bottom?> ───
// Blast effect with an expanding wave pattern. Each blast event creates
// a ripple that expands outward from the blast position while fading.

export class ResponsiveBlastWaveLTemplate extends BaseStyleTemplate {
  private readonly color: StyleTemplate;
  private readonly fadeMs: StyleTemplate | null;
  private readonly size: StyleTemplate | null;
  private readonly waveSize: StyleTemplate | null;
  private readonly waveMs: StyleTemplate | null;
  private readonly top: StyleTemplate | null;
  private readonly bottom: StyleTemplate | null;

  constructor(args: StyleTemplate[]) {
    super();
    this.color = args[0]!;
    this.fadeMs = args[1] ?? null;
    this.size = args[2] ?? null;
    this.waveSize = args[3] ?? null;
    this.waveMs = args[4] ?? null;
    this.top = args[5] ?? null;
    this.bottom = args[6] ?? null;
  }

  run(state: BladeState, effects: EffectSystem): void {
    super.run(state, effects);
    this.color.run(state, effects);
    this.fadeMs?.run(state, effects);
    this.size?.run(state, effects);
    this.waveSize?.run(state, effects);
    this.waveMs?.run(state, effects);
    this.top?.run(state, effects);
    this.bottom?.run(state, effects);
  }

  getColor(led: number): Color {
    const effects = (this as any)._effects as EffectSystem | undefined;
    const event = effects?.getLastEffect('EFFECT_BLAST');
    if (!event) return BLACK;

    const fadeMs = this.fadeMs?.getInteger(led) ?? 400;
    const elapsed = this.state.timeMs - event.startTimeMs;
    if (elapsed < 0 || elapsed >= fadeMs) return BLACK;

    const numLeds = this.state.numLeds || 144;
    const sizeVal = this.size?.getInteger(led) ?? 2000;
    const sizeInLeds = (sizeVal / PROFFIE_MAX) * numLeds;
    const waveSizeVal = this.waveSize?.getInteger(led) ?? 1000;
    const waveSizeLeds = (waveSizeVal / PROFFIE_MAX) * numLeds;
    const waveMs = this.waveMs?.getInteger(led) ?? 200;
    const topVal = this.top?.getInteger(led) ?? (PROFFIE_MAX * 3 / 4);
    const bottomVal = this.bottom?.getInteger(led) ?? (PROFFIE_MAX / 4);
    const topLed = (topVal / PROFFIE_MAX) * numLeds;
    const bottomLed = (bottomVal / PROFFIE_MAX) * numLeds;

    const blastCenter = bottomLed + ((event.startTimeMs * 17) % Math.max(1, topLed - bottomLed));
    const dist = Math.abs(led - blastCenter);

    // Wave expansion: ring that expands outward from center
    const waveProgress = waveMs > 0 ? clamp(elapsed / waveMs, 0, 1) : 1;
    const waveRadius = waveProgress * sizeInLeds;
    const distFromWave = Math.abs(dist - waveRadius);

    if (distFromWave > waveSizeLeds) return BLACK;

    const waveFade = 1 - distFromWave / Math.max(1, waveSizeLeds);
    const timeFade = 1 - elapsed / fadeMs;
    const alpha = clamp(waveFade * timeFade, 0, 1);

    const c = this.color.getColor(led);
    return {
      r: Math.round(c.r * alpha),
      g: Math.round(c.g * alpha),
      b: Math.round(c.b * alpha),
    };
  }

  getChildren(): StyleTemplate[] {
    const children: StyleTemplate[] = [this.color];
    if (this.fadeMs) children.push(this.fadeMs);
    if (this.size) children.push(this.size);
    if (this.waveSize) children.push(this.waveSize);
    if (this.waveMs) children.push(this.waveMs);
    if (this.top) children.push(this.top);
    if (this.bottom) children.push(this.bottom);
    return children;
  }
}
