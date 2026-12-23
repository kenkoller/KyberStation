// ─── Template Parameter Annotations ───────────────────────────────────
//
// Human-readable descriptions for ProffieOS template arguments.
// Displayed as gray annotations in the Template Tree Panel (Phase 5B).
//
// Keys are template names (case-sensitive, matching registry names).
// Values are arrays of descriptions, one per arg in positional order.
// Omit trailing undescribed args; the renderer shows nothing for them.

import { NAMED_COLORS } from '@kyberstation/codegen';

/**
 * Per-argument descriptions for known ProffieOS templates.
 * Array index corresponds to argument position (0-based).
 */
export const PARAM_ANNOTATIONS: Record<string, string[]> = {
  // ─── Colors ─
  Rgb:               ['Red (0-255)', 'Green (0-255)', 'Blue (0-255)'],
  Rgb16:             ['Red (0-65535)', 'Green (0-65535)', 'Blue (0-65535)'],
  RgbArg:            ['Argument number', 'Default color'],
  ColorChange:       ['Transition', '...colors'],
  Mix:               ['Mix factor (0=A, 32768=B)', 'Color A', 'Color B'],
  EasyBlade:         ['Base color', 'Clash color'],

  // ─── Styles ─
  AudioFlicker:      ['Color A', 'Color B'],
  Layers:            ['...layers (base + overlays)'],
  StyleFire:         ['Base color', 'Tip color', 'Delay', 'Spark count', 'Temperature'],
  Pulsing:           ['Color A', 'Color B', 'Pulse period (ms)'],
  PulsingF:          ['Color A', 'Color B', 'Pulse function'],
  Stripes:           ['Width', 'Speed', '...colors'],
  Rainbow:           [],
  Gradient:          ['...colors (evenly spaced)'],
  Cylon:             ['Color', 'Width', 'Speed'],
  HumpFlicker:       ['Color A', 'Color B', 'Amount'],
  RandomFlicker:     ['Color A', 'Color B'],
  BrownNoiseFlicker: ['Color A', 'Color B', 'Grade'],
  Sparkle:           ['Base color', 'Sparkle color', 'Chance', 'Size'],
  BladeAngle:        ['Minimum angle', 'Maximum angle'],

  // ─── Functions ─
  Int:               ['Constant value (0-32768)'],
  IntArg:            ['Argument number', 'Default value'],
  Scale:             ['Function to scale', 'Output when 0', 'Output when 32768'],
  InvertF:           ['Function to invert'],
  ClampF:            ['Function', 'Min', 'Max'],
  IfOn:              ['Value when on', 'Value when off'],
  ChangeSlowly:      ['Function', 'Speed'],
  Sin:               ['RPM', 'Low', 'High'],
  Saw:               ['RPM', 'Low', 'High'],
  Bump:              ['Center position', 'Bump width'],
  SmoothStep:        ['Start position', 'End position'],
  NoisySoundLevel:   [],
  SmoothSoundLevel:  [],
  SwingSpeed:        ['Full-speed threshold (RPM)'],
  SwingAcceleration: ['Scaling factor'],
  ClashImpactF:      ['Max output', 'Window (ms)'],
  Percentage:        ['Function', 'Percentage (0-100)'],
  VolumeLevel:       [],
  ModF:              ['Input function', 'Modulus'],
  BendTimePowX:      ['Function', 'Exponent'],
  Trigger:           ['Effect type', 'Fade-out (ms)', 'Fade-in (ms)', 'Sustain (ms)'],
  EffectPulseF:      ['Effect type'],
  Mult:              ['Function A', 'Function B'],
  Sum:               ['Function A', 'Function B'],
  Subtract:          ['Function A', 'Function B'],
  Divide:            ['Function A', 'Function B'],
  HoldPeakF:         ['Function', 'Decay rate', 'Hold (ms)'],
  IsLessThan:        ['Value', 'Threshold', 'If true', 'If false'],
  IsGreaterThan:     ['Value', 'Threshold', 'If true', 'If false'],
  LayerFunctions:    ['...functions'],
  EffectRandomF:     ['Effect type'],
  EffectPosition:    ['Effect type'],
  TimeSinceEffect:   ['Effect type', 'Max (ms)'],
  WavLen:            ['Function'],
  WavNum:            ['Effect type'],

  // ─── Transitions ─
  TrFade:            ['Fade time (ms)'],
  TrSmoothFade:      ['Fade time (ms)'],
  TrWipe:            ['Wipe time (ms)'],
  TrWipeIn:          ['Wipe time (ms)'],
  TrWipeX:           ['Wipe time function'],
  TrWipeInX:         ['Wipe time function'],
  TrInstant:         [],
  TrDelay:           ['Delay (ms)'],
  TrConcat:          ['...transitions and colors (alternating)'],
  TrRandom:          ['...transitions to pick from'],
  TrSelect:          ['Selection function', '...transitions'],
  TrColorCycle:      ['Cycle speed (ms)'],
  TrCenterWipe:      ['Wipe time (ms)', 'Center position'],
  TrCenterWipeIn:    ['Wipe time (ms)', 'Center position'],
  TrCenterWipeX:     ['Wipe time function', 'Center position function'],
  TrCenterWipeInX:   ['Wipe time function', 'Center position function'],
  TrCenterWipeInSpark: ['Wipe time function', 'Spark color', 'Spark size'],
  TrCenterWipeSpark: ['Wipe time function', 'Spark color', 'Spark size'],
  TrJoin:            ['Transition A', 'Transition B'],
  TrJoinR:           ['Transition A', 'Transition B'],
  TrDoEffect:        ['Transition', 'Effect type', 'Location'],
  TrExtend:          ['Extension (ms)', 'Transition'],
  TrExtendX:         ['Extension function', 'Transition'],
  TrBoingX:          ['Boing time function', 'Bounces'],
  TrLoop:            ['Loop count', 'Transition'],
  TrLoopUntil:       ['Transition', 'Condition', 'Loop transition'],
  TrSequence:        ['...transitions (played in order)'],

  // ─── Wrappers / effect layers ─
  InOutTrL:          ['Base style', 'Ignition transition', 'Retraction transition'],
  InOutHelperL:      ['Base style', 'Ignition transition', 'Retraction transition'],
  TransitionEffectL: ['Transition sequence', 'Effect type'],
  AlphaL:            ['Layer color', 'Alpha function'],
  BlastL:            ['Blast color', 'Fade (ms)', 'Size', 'Wave speed', 'Wave size'],
  SimpleClashL:      ['Clash color', 'Clash duration (ms)', 'Width'],
  LockupTrL:         ['Base', 'Begin transition', 'End transition', 'Lockup type'],
  MultiTransitionEffectL: ['...transition groups'],
  RotateColorsX:     ['Rotation function', 'Color'],
  ResponsiveLockupL: ['Lockup color', 'Transition in', 'Transition out', 'Center', 'Width'],
  ResponsiveLightningBlockL: ['Block color', 'Transition in', 'Transition out'],
  ResponsiveMeltL:   ['Melt color', 'Transition in', 'Transition out', 'Center', 'Width'],
  ResponsiveClashL:  ['Clash color', 'Transition in', 'Transition out', 'Center', 'Width'],
  ResponsiveBlastL:  ['Blast color', 'Fade (ms)', 'Size', 'Wave speed', 'Wave size'],
  ResponsiveBlastFadeL: ['Blast color', 'Size', 'Fade (ms)', 'Wave size'],
  ResponsiveBlastWaveL: ['Blast color', 'Fade (ms)', 'Size', 'Wave speed', 'Wave size'],
  ResponsiveStabL:   ['Stab color', 'Transition in', 'Transition out', 'Center', 'Width'],
  ResponsiveDragL:   ['Drag color', 'Transition in', 'Transition out', 'Center', 'Width'],
  OnSparkL:          ['Spark color', 'Spark size', 'Spark duration (ms)'],
  ColorSelect:       ['Selection function', '...colors'],
  EffectSequence:    ['Effect type', '...styles'],

  // ─── Shorthand (StylePtr / StyleNormalPtr) ─
  StylePtr:          ['...style definition'],
  StyleNormalPtr:    ['Base color', 'Clash color', 'Ignition (ms)', 'Retraction (ms)'],
};

/**
 * Get the annotation for a specific argument of a template.
 * Returns undefined if no annotation exists.
 */
export function getParamAnnotation(templateName: string, argIndex: number): string | undefined {
  const annotations = PARAM_ANNOTATIONS[templateName];
  if (!annotations || argIndex >= annotations.length) return undefined;
  return annotations[argIndex];
}

/**
 * Check if a template name matches an Rgb color node.
 * Rgb<r,g,b> nodes get a color swatch in the tree view.
 */
export function isColorNode(name: string): boolean {
  return name === 'Rgb' || name === 'Rgb16' || name === 'RgbArg';
}

/**
 * Check if a template name matches a named ProffieOS color constant.
 * e.g., Red, Blue, White, DarkOrange, etc.
 */
export function isNamedColorNode(name: string): boolean {
  return Object.hasOwn(NAMED_COLORS, name);
}

/**
 * Extract RGB values from an Rgb<r,g,b> TemplateNode.
 * Returns null if not a valid Rgb node with 3 integer args.
 */
export function extractRgbFromNode(args: Array<{ name: string }>): { r: number; g: number; b: number } | null {
  if (args.length !== 3) return null;
  const r = parseInt(args[0].name, 10);
  const g = parseInt(args[1].name, 10);
  const b = parseInt(args[2].name, 10);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return { r: Math.min(255, Math.max(0, r)), g: Math.min(255, Math.max(0, g)), b: Math.min(255, Math.max(0, b)) };
}

/**
 * Map a named ProffieOS color to its RGB value for swatches.
 */
export function namedColorToRgb(name: string): { r: number; g: number; b: number } | null {
  return NAMED_COLORS[name] ?? null;
}
