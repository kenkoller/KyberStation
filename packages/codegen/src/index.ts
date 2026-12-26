// ─── ProffieOS Code Generator ───
// Public API for the codegen package.

export { designComment, readDesigns } from './designComment.js';
export type { SavedDesigns } from './designComment.js';
export { NAMED_COLORS } from './namedColors.js';
export type {
  StyleNode,
  StyleNodeType,
  ColorNode,
  IntNode,
  TemplateNode,
  TransitionNode,
  FunctionNode,
  WrapperNode,
  MixNode,
  RawNode,
  EmitOptions,
  ValidationError,
  ValidationResult,
  ConfigOptions,
  PresetEntry,
  BladeHardwareConfig,
  ArgType,
  TemplateDefinition,
} from './types.js';

export { buildAST, DEFAULT_DRAG_COLOR, DEFAULT_LIGHTNING_COLOR, DEFAULT_MELT_COLOR, paceOf } from './ASTBuilder.js';
// BladeConfig / RGB are mirrored here from @kyberstation/engine (canonical source).
// A compile-time structural-identity test (tests/typeIdentity.test.ts) guarantees
// they stay assignment-compatible with the engine's definitions; if you add a
// field to engine's BladeConfig, add it to the mirror in ASTBuilder.ts too.
export type { BladeConfig, RGB, BuildOptions } from './ASTBuilder.js';
export { EditArgManager, STANDARD_COLOR_ARGS } from './EditArgManager.js';
export { emitCode, EMPTY_BRACKET_TEMPLATES } from './CodeEmitter.js';
export {
  AIR_DEGREES, AIR_SMALLEST, AIR_STYLE, AIR_TEMPLATES, airBytes, airColumns, airOf, bentPicture, PICTURE_PART, DEFAULT_AIR_TEXT, HANDS_TO_BLADE, inCapitals, isAirStyle,
  MAX_AIR_TEXT, MAX_COLORS, MAX_ROWS, missingLetters, needsDrawing, OLD_AIR_STYLE, packPicture,
  pictureFromPixels, readPicture, readyAir, tidyText, unpackPicture, updateAir, usesAir, waitsInTheDark, withoutAirBlock,
} from './air/index.js';
export type { AirDesign, AirFill, AirLetters, AirPicture, AirStart, Pixels, ReadyAir } from './air/index.js';
export { hasFineTuning } from './refinements.js';
export {
  chosenLook, DEFAULT_FORCE_COLOR, DEFAULT_SWING_COLOR, EFFECT_LOOKS, LOOK_EFFECTS, lookSettings, PLAIN_LOOKS,
} from './effectLooks.js';
export type { EffectLook, EffectLooks, EffectLookSettings, LookEffect, LookSlider } from './effectLooks.js';
export { CABLE_PIECE, withCable } from './cable.js';
export { MAX_LAYERS, MAX_REACTIONS, REACTION_ACTIONS, REACTION_TRIGGERS } from './composition.js';
export type { LayerMovement, Reaction, ReactionAction, ReactionTrigger, StyleLayer, TriggerInfo } from './composition.js';
export { BUILT, buildSteps, IGNITION_STEPS, MAX_STEPS, readSteps, SHORTEST_STEP } from './ignitionBuilder.js';
export type { IgnitionStep, StepInfo, StepKind, StepPace, StepPlace } from './ignitionBuilder.js';
export { SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS } from './signatureTransitions.js';
export { DEFAULT_CURVE, OLDER_PACES, PACES, paceAt } from './pace.js';
export type { CurvePoints, Easing, Pace } from './pace.js';
export { litPartOf, SHORTEST_LIT_PART, shortenCode, splitShortened } from './litPart.js';
export { CRYSTAL_IDLE_MS, CRYSTAL_LOOKS, crystalLookOf } from './crystal.js';
export type { CrystalLook } from './crystal.js';
export { LONGEST_DELAY_MS, otherBladesDelay } from './bladeStyles.js';
export type { BladeUse } from './bladeStyles.js';
export {
  bladeStart, designOfBlade, editBlade, editedBlade, looksOf, ownLook, sameLook, shareLook, swapLooks, wholeDesign, withBladeStart, withLook, withOthersColor,
} from './bladeLooks.js';
export type { BladeLook, BladeStart, OtherBlades } from './bladeLooks.js';
export { readSoundMatch, stretchToSound, SHORTEST_SOUND_MS } from './soundMatch.js';
export type { SoundMatch } from './soundMatch.js';
export { buildConfigFile, buildPresetsArray } from './ConfigBuilder.js';
export { MAX_PHASES, PHASE_FADE_MS, PHASE_TRIGGERS, goToPhase, lookOf, phaseDesigns, phaseTrigger, phasesOf } from './phases.js';
export type { Phase, PhaseSwitch, PhaseTrigger, PhaseTriggerInfo } from './phases.js';
export { requiredPropDefines } from './propDefines.js';
export {
  splicePresetsIntoConfig,
  validateFactoryConfig,
} from './customConfigSplicer.js';
export { validateAST, validateStyleCode } from './Validator.js';
export {
  checkCode,
  closestName,
  codeTemplate,
  codeTemplates,
  codeWords,
  finishedCode,
  kindOfName,
  MAX_CODE_LENGTH,
  nodesAt,
  parameterAt,
  placeAt,
  unreliableForms,
} from './liveCode/check.js';
export type { CheckedCode, CodeKind, CodeNode, CodeParameter, CodeProblem, CodeTemplate } from './liveCode/check.js';
export { formatCode } from './liveCode/format.js';
export { flashBase, flashCostOfStyles, flashLimit, flashMargin, flashParts } from './flashCost.js';
export type { FlashBase, FlashParts } from './flashCost.js';
export { codeHelp } from './liveCode/help.js';
export { CODE_SNIPPETS, placeSnippet } from './liveCode/snippets.js';
export type { CodeSnippet, SnippetEdit } from './liveCode/snippets.js';
export { PROFFIE_COLORS } from './liveCode/signatures.js';
export {
  lookupTemplate,
  isKnownTemplate,
  getAllTemplates,
} from './templates/index.js';

// ─── Multi-Board Emitters ───

export type {
  BoardEmitter,
  BoardEmitOptions,
  EmitterOutput,
  XenoEmitterFirmwareVersion,
  ProffieRuntimePresetInput,
  ProffieRuntimeEmitOptions,
  AdvancedVerbParams,
} from './emitters/index.js';
export {
  CFXEmitter,
  GHv3Emitter,
  XenopixelEmitter,
  ProffieRuntimeEmitter,
  buildRuntimePresetsFile,
  buildAdvancedStyleString,
  getEmitter,
  hasEmitter,
  listEmitterBoards,
  // Xenopixel V3 — mapping + clamping helpers shared with the live
  // SD card export path in apps/web/lib/zipExporter.ts.
  XENO_BLADE_EFFECTS,
  XENO_IGNITION_STYLES,
  XENO_IGNITION_SPEED_MIN,
  XENO_IGNITION_SPEED_MAX,
  XENO_RETRACTION_SPEED_MIN,
  XENO_RETRACTION_SPEED_MAX,
  mapBladeEffect,
  mapIgnitionStyle,
  clampIgnitionSpeed,
  clampRetractionSpeed,
} from './emitters/index.js';

// ─── ProffieOS runtime verbs (presets.ini `style=` values) ───
// BladeConfig → closest ProffieOS 7.12 runtime verb + fidelity label, and
// the byte-exact per-verb builders. Used by the proffie_runtime export.
export {
  mapBladeConfigToRuntimeStyle,
  isValidRuntimeStyleString,
  buildBuiltinStyleString,
  buildStandardStyleString,
  buildFireStyleString,
  buildUnstableStyleString,
  buildStrobeStyleString,
  buildCycleStyleString,
  buildRainbowStyleString,
  rgbArg16,
  toColor16Channel,
  RUNTIME_VERB_SLOTS,
} from './emitters/index.js';
export type {
  RuntimeVerb,
  RuntimeFidelity,
  RuntimeStyleMapping,
  RuntimeStyleInput,
  RuntimeRGB,
  RuntimeVerbSlots,
  StandardVerbParams,
  FireVerbParams,
  UnstableVerbParams,
  StrobeVerbParams,
  CycleVerbParams,
  RainbowVerbParams,
} from './emitters/index.js';

// ─── C++ Style Parser ───

export { parseStyleCode, tokenize, filterTokens, reconstructConfig } from './parser/index.js';
export type { ParseResult, ParseError, ParseWarning, ReconstructedConfig, Token, TokenType } from './parser/index.js';

// ─── AST Binding Layer (Phase 2) ───

export {
  configToAST,
  astToCode,
  codeToAST,
  astToConfig,
  makeInitialBindingState,
  syncFromConfig,
  syncFromCode,
  hitToLED,
  positionToProffie,
  clamp01,
} from './astBinding.js';
export type {
  BindingState,
  HitGeometry,
  LEDHit,
} from './astBinding.js';

// ─── Transition Map (Phase 2) ───

export {
  CUSTOM_CURVE,
  TRANSITION_MAPPINGS,
  takesPace,
  ignitionFromID,
  retractionFromID,
  ignitionFromAST,
  retractionFromAST,
} from './transitionMap.js';
export type { FoundTransition, TransitionMapping, TransitionKind } from './transitionMap.js';

// ─── Convenience ───

import type { EmitOptions } from './types.js';
import type { BladeConfig, BuildOptions } from './ASTBuilder.js';
import { buildAST } from './ASTBuilder.js';
import { emitCode } from './CodeEmitter.js';
import { bladeStyle, type BladeUse } from './bladeStyles.js';
import { litPartOf, shortenCode } from './litPart.js';
import { routeComment } from './routes.js';

export {
  describeRoutes,
  ROUTE_EVENTS,
  ROUTE_SLIDERS,
  ROUTE_SOURCES,
  whatRouteNeeds,
  whyNotLive,
  whySourceNotLive,
} from './routes.js';
export type { Route, RouteExpression, RouteReport } from './routes.js';

/**
 * One-shot convenience: BladeConfig -> ProffieOS C++ style code string.
 *
 * Import-preservation early-return (Phase 2A, 2026-05-02):
 * If the BladeConfig carries an `importedRawCode` string captured at
 * import time, that raw code is emitted verbatim with a provenance
 * header comment. This skips the AST build + emit pipeline entirely so
 * complex Fett263 OS7 Style Library snippets (which reach beyond
 * KyberStation's parser registry) round-trip byte-identically. The
 * "Convert to native" UI clears the field, after which the standard
 * regenerate-from-BladeConfig path resumes.
 *
 * Routes (`config.modulation`) become live ProffieOS functions inside
 * `buildAST`; a comment above the style lists what each one does. Callers
 * that want the bare style pass `{ comments: false }`, as the config.h
 * preset array does.
 */
export function generateStyleCode(
  config: BladeConfig,
  options?: EmitOptions & BuildOptions,
): string {
  // ─── Import-preservation early-return (Phase 2A) ───
  // When `importedRawCode` is a non-empty string, the original ProffieOS
  // code is emitted verbatim with a provenance header. Modulation bindings
  // (if any) cannot be applied to raw code — surface a single warning so
  // users know to "Convert to native" if they want their bindings to take
  // effect. Defense in depth: `migrateImportFields` already drops empty
  // strings, but the explicit check below keeps this path predictable when
  // callers construct configs by hand.
  if (
    typeof config.importedRawCode === 'string' &&
    config.importedRawCode.length > 0
  ) {
    return buildImportedRawCodeOutput(config, options);
  }

  const code = emitCode(buildAST(config, { editMode: options?.editMode, preview: options?.preview }), options);
  return options?.comments === false ? code : routeComment(config) + code;
}

/** The code for one of the saber's blades, which has `leds` LEDs. `blade` counts the second and side blades from 1. */
export const bladeStyleCode = (config: BladeConfig, use: BladeUse, leds: number, options?: EmitOptions & BuildOptions, blade?: number): string =>
  bladeStyle(generateStyleCode, config, use, leds, options, blade);

// ─── Import-preservation helpers (Phase 2A) ──────────────────────────

/**
 * Emit imported raw ProffieOS code verbatim with a provenance header.
 *
 * The header is load-bearing context for anyone reading the emitted
 * config, so it survives `comments: false` (which exists to suppress the
 * per-preset modulation banner inside a config.h preset array — a
 * different concern). The optional modulation-bindings warning IS
 * suppressed under `comments: false` to preserve that contract.
 *
 * Caller is responsible for clearing `importedRawCode` when the user
 * "Converts to native" — see Phase 2B for the UI wiring.
 */
function buildImportedRawCodeOutput(
  config: BladeConfig,
  options?: EmitOptions & BuildOptions,
): string {
  const part = litPartOf(config);
  const shortened = shortenCode(config.importedRawCode!, part);
  const raw = shortened ?? config.importedRawCode!;
  // One line: anything after a line break would be compiled.
  const source = (config.importedSource ?? 'external source').replace(/\s+/g, ' ');
  const importedAtIso = formatImportedAt(config.importedAt);
  // `Live code` is what the editor's own code page signs with, `KyberStation`
  // the presets that are written in code.
  const written = source === 'Live code';
  if (source === 'KyberStation') {
    return `// ${(config.name ?? 'A blade').replace(/\s+/g, ' ')}, a KyberStation preset written directly in ProffieOS code.\n${raw}`;
  }
  const edited = written || source.endsWith('edited in Live code');
  const lines: string[] = [
    written ? '// Written in Live code' : `// Imported from ${source}`,
    `// ${written ? 'Started' : 'Imported'} at: ${importedAtIso}`,
    edited
      ? '// Exported exactly as written there; the controls are not part of it.'
      : '// Original ProffieOS code preserved verbatim — regenerated structure suppressed.',
  ];

  if (part < 1) {
    lines.push(shortened
      ? `// KyberStation wrapped it so that it uses ${Math.round(part * 100)}% of the blade.`
      : '// It is not a StylePtr<…>(), so it uses the whole blade.');
  }

  // Modulation-bindings warning (suppressed under comments: false to keep
  // the preset-array path clean). Surface once per emit, not per binding.
  const payload = config.modulation as { bindings?: readonly unknown[] } | undefined;
  const bindingCount = payload?.bindings?.length ?? 0;
  if (bindingCount > 0 && options?.comments !== false) {
    lines.push(
      `// NOTE: this config has ${bindingCount} modulation binding${bindingCount === 1 ? '' : 's'} that ${bindingCount === 1 ? 'is' : 'are'} not applied to the imported raw code. Click "Convert to native" in the editor to regenerate from BladeConfig with bindings.`,
    );
  }

  return lines.join('\n') + '\n' + raw;
}

/**
 * Format an `importedAt` Unix-ms timestamp as an ISO date string for the
 * provenance header. Falls back to the literal "unknown" when missing or
 * not a finite number — defense against legacy persisted state.
 */
function formatImportedAt(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'unknown';
  try {
    return new Date(value).toISOString();
  } catch {
    return 'unknown';
  }
}
