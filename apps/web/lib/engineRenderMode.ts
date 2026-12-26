// ─── Engine render mode — the single source of truth ─────────────────
//
// Decides which render path the BladeEngine uses and which ProffieOS
// template (if any) it evaluates. Before 2026-09 this decision lived in
// two hooks with duplicated ternaries (`useBladeEngine` forced 'proffie'
// unless the config carried imported raw code; `useHardwarePreview`
// re-applied 'template-eval' only when the generated code string
// changed). Switching between two Proffie boards therefore dropped the
// canvas to the parameter-engine approximation until the next edit:
// the first hook's `setRenderMode('proffie')` destroyed the template
// bridge and the second hook saw an unchanged code string and skipped.
//
// Now `useBladeEngine` derives a complete plan from the current inputs
// on every change and applies it idempotently — nothing depends on
// effect ordering or on "did the code change since last time".

import type {
  BladeConfig,
  BladeEngine,
  BladeTopology,
  OtherBladeStyle,
  RenderMode as EngineRenderMode,
} from '@kyberstation/engine';
import {
  bladeStyleCode, crystalLookOf, designOfBlade, generateStyleCode, isAirStyle, litPartOf, looksOf, otherBladesDelay, ownLook, shortenCode, wholeDesign,
} from '@kyberstation/codegen';
import { previewCode, previewConfig } from '@/lib/liveCode';

export interface RenderModeInputs {
  /** Selected board profile id (see `lib/boardProfiles.ts`). */
  boardId: string;
  /** `uiStore.hardwarePreview` — the "HW" toggle. Defaults on. */
  hardwarePreview: boolean;
  /** Raw ProffieOS style code carried by an imported config, if any. */
  importedRawCode?: string | null;
  /** The saber's blades. The ones after the first get a style of their own. */
  topology?: BladeTopology;
}

/**
 * Which render path the engine should use.
 *
 *   1. Imported raw ProffieOS code → `'template-eval'` (the only faithful
 *      way to render a style the parameter engine has no model for).
 *   2. Xenopixel board → `'xenopixel'` (that firmware never evaluates a
 *      ProffieOS template; the engine's Xeno registries model it).
 *   3. Hardware Preview on → `'template-eval'` over the generated code.
 *   4. Otherwise → `'proffie'`, the parameter-engine approximation.
 */
export function resolveEngineRenderMode(inputs: RenderModeInputs): EngineRenderMode {
  if (inputs.importedRawCode) return 'template-eval';
  if (inputs.boardId === 'xenopixel') return 'xenopixel';
  return inputs.hardwarePreview ? 'template-eval' : 'proffie';
}

export interface EngineRenderPlan {
  mode: EngineRenderMode;
  /**
   * Generated ProffieOS code for the engine's preview template, or `null`
   * when the engine should not use one (not in template-eval mode, or the
   * config's own `importedRawCode` is rendered as it is). A codegen failure
   * also yields `null`; the engine then falls back to the parameter engine
   * for that frame rather than rendering a stale template.
   */
  previewTemplate: string | null;
  /** The second blade or the side blades. Null or missing: it runs the main blade's code. */
  others?: ReadonlyArray<OtherBladeStyle | null>;
  /** The code of the crystal chamber. Unset: it shows the blade's color. */
  crystalTemplate?: string;
}

export type StyleCodeGenerator = (config: BladeConfig) => string;

const PREVIEW = { comments: false, preview: true };
const generatePreviewCode: StyleCodeGenerator = (config) => generateStyleCode(config, PREVIEW);

/** What the blades besides the main one run, as config.h has it. */
function otherBlades(config: BladeConfig, topology: BladeTopology | undefined, asCode: boolean): EngineRenderPlan['others'] {
  const others = topology?.segments.slice(1).filter((s) => s.role !== 'main-blade' && !s.copiesMain) ?? [];
  if (others.length === 0) return undefined;
  const styles = others.map((segment, i): OtherBladeStyle | null => {
    const blade = segment.look ?? i + 1;
    const leds = segment.endLED - segment.startLED + 1;
    const own = Boolean(ownLook(config, blade)?.look);
    // Most run what the main blade runs; leave the work out then.
    if (!own && !config.otherBlades && segment.role === 'secondary-blade' && leds === config.ledCount) return null;
    if (!own && !config.otherBlades && !asCode) return null;
    const design = designOfBlade(config, blade);
    const code = asCode ? bladeStyleCode(config, segment.role === 'secondary-blade' ? 'second' : 'side', leds, PREVIEW, blade) : undefined;
    return {
      ...(code !== undefined && { code: design.importedRawCode ? previewCode(code).code : code }),
      ...(own && { design: previewConfig({ ...design, ledCount: leds }) }),
      delayMs: otherBladesDelay(config, blade),
    };
  });
  return styles.some(Boolean) ? styles : undefined;
}

export function planEngineRender(
  design: BladeConfig,
  inputs: Omit<RenderModeInputs, 'importedRawCode'>,
  generate: StyleCodeGenerator = generatePreviewCode,
): EngineRenderPlan {
  const config = wholeDesign(design);
  const importedRawCode = config.importedRawCode ?? null;
  const asked = resolveEngineRenderMode({ ...inputs, importedRawCode });
  // The approximation has no picture of code, on any blade, nor of words in the air.
  const coded = asked === 'proffie' && looksOf(config, inputs.topology?.segments.filter((s) => s.role !== 'main-blade').length ?? 0)
    .some((look) => look.importedRawCode || isAirStyle(look.style) || look.layers?.some((l) => l.kind === 'air' && !l.hidden));
  const mode = coded ? 'template-eval' : asked;
  if (mode === 'xenopixel') return { mode, previewTemplate: null };
  const others = () => {
    const styles = otherBlades(config, inputs.topology, mode === 'template-eval');
    return styles && { others: styles };
  };
  if (mode !== 'template-eval') return { mode, previewTemplate: null, ...others() };
  const crystal = () =>
    (crystalLookOf(config).look === 'blade' ? undefined : { crystalTemplate: bladeStyleCode(config, 'crystal', 1, PREVIEW) });
  if (importedRawCode) {
    // The engine reads the design's own code, unless parts of it have to be left out.
    const { code } = previewCode(shortenCode(importedRawCode, litPartOf(config)) ?? importedRawCode);
    return { mode, previewTemplate: code === importedRawCode ? null : code, ...others(), ...crystal() };
  }
  try {
    return { mode, previewTemplate: generate(config), ...others(), ...crystal() };
  } catch {
    return { mode, previewTemplate: null };
  }
}

/** What to hand to `engine.update`: the main blade's settings, as the preview plays them. */
export const playedConfig = (design: BladeConfig): BladeConfig => previewConfig(wholeDesign(design));

/**
 * Apply a plan. Idempotent: `setRenderMode` no-ops on the current mode and
 * the template bridge no-ops on an unchanged template string, so this can
 * run on every input change without resetting template state (held
 * lockups, transition clocks, ColorChange variant).
 *
 * Order matters: the mode is set first because leaving 'template-eval'
 * tears the bridge down, and the preview template must be (re)attached
 * after that.
 */
export function applyEngineRenderPlan(
  engine: Pick<BladeEngine, 'setRenderMode' | 'setPreviewTemplate' | 'setOtherBlades' | 'setCrystalTemplate'>,
  plan: EngineRenderPlan,
): void {
  engine.setRenderMode(plan.mode);
  engine.setPreviewTemplate(plan.previewTemplate);
  engine.setOtherBlades(plan.others ?? []);
  engine.setCrystalTemplate(plan.crystalTemplate ?? null);
}
