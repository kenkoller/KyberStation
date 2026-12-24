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
  RenderMode as EngineRenderMode,
} from '@kyberstation/engine';
import { bladeStyleCode, crystalLookOf, generateStyleCode, litPartOf, shortenCode } from '@kyberstation/codegen';
import { previewCode } from '@/lib/liveCode';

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
  /** The code of the second blade or the side blades. Unset: they run the main blade's. */
  othersTemplate?: string;
  /** The code of the crystal chamber. Unset: it shows the blade's color. */
  crystalTemplate?: string;
}

export type StyleCodeGenerator = (config: BladeConfig) => string;

const generatePreviewCode: StyleCodeGenerator = (config) =>
  generateStyleCode(config, { comments: false, preview: true });

/** What the blades besides the main one run, as config.h has it. */
function otherTemplates(config: BladeConfig, topology: BladeTopology | undefined): Partial<EngineRenderPlan> {
  const other = topology?.segments.slice(1).find((s) => s.role !== 'main-blade');
  const options = { comments: false, preview: true };
  const own = crystalLookOf(config).look !== 'blade';
  // They only differ from the main blade in a few cases; leave the work out otherwise.
  const differs = other && !other.copiesMain && (other.role !== 'secondary-blade' || config.otherBlades || other.endLED - other.startLED + 1 !== config.ledCount);
  const code = (use: 'second' | 'side') => {
    const own = bladeStyleCode(config, use, other!.endLED - other!.startLED + 1, options);
    return config.importedRawCode ? previewCode(own).code : own;
  };
  return {
    ...(differs && { othersTemplate: code(other.role === 'secondary-blade' ? 'second' : 'side') }),
    ...(own && { crystalTemplate: bladeStyleCode(config, 'crystal', 1, options) }),
  };
}

export function planEngineRender(
  config: BladeConfig,
  inputs: Omit<RenderModeInputs, 'importedRawCode'>,
  generate: StyleCodeGenerator = generatePreviewCode,
): EngineRenderPlan {
  const importedRawCode = config.importedRawCode ?? null;
  const mode = resolveEngineRenderMode({ ...inputs, importedRawCode });
  if (mode !== 'template-eval') return { mode, previewTemplate: null };
  if (importedRawCode) {
    // The engine reads the design's own code, unless parts of it have to be left out.
    const { code } = previewCode(shortenCode(importedRawCode, litPartOf(config)) ?? importedRawCode);
    return { mode, previewTemplate: code === importedRawCode ? null : code, ...otherTemplates(config, inputs.topology) };
  }
  try {
    return { mode, previewTemplate: generate(config), ...otherTemplates(config, inputs.topology) };
  } catch {
    return { mode, previewTemplate: null };
  }
}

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
  engine: Pick<BladeEngine, 'setRenderMode' | 'setPreviewTemplate' | 'setOtherBladesTemplate' | 'setCrystalTemplate'>,
  plan: EngineRenderPlan,
): void {
  engine.setRenderMode(plan.mode);
  engine.setPreviewTemplate(plan.previewTemplate);
  engine.setOtherBladesTemplate(plan.othersTemplate ?? null);
  engine.setCrystalTemplate(plan.crystalTemplate ?? null);
}
