import { buildConfigFile, designComment, generateStyleCode, requiredPropDefines, splicePresetsIntoConfig } from '@kyberstation/codegen';
import type { ConfigOptions, PresetEntry } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import {
  byId as hardwareProfileById,
  padPresetStyles,
  profileToConfigOptions,
} from '@kyberstation/hardware-profiles';
import { setTapThresholdInConfig } from './tapSensitivity';

const CUSTOM_PASTE_PROFILE_ID = 'custom-paste';

export interface ChassisConfigSource {
  hardwareProfileId?: string;
  customPasteConfig?: string;
  editMode?: boolean;
  gestureDefines?: string[];
  /** The user's tap sensitivity; leave unset for the chassis's own value. */
  tapThresholdG?: number;
}

/** A preset for config.h, with its design alongside so it can be pasted back in. */
export function configPreset(
  config: BladeConfig,
  names: Pick<PresetEntry, 'fontName' | 'presetName'>,
  editMode?: boolean,
): PresetEntry {
  const styleCode = generateStyleCode(config, { comments: false, editMode });
  return { ...names, styleCodes: [styleCode], design: designComment(config, styleCode), propDefines: requiredPropDefines(config) };
}

/**
 * Build config.h for the user's chassis. CodeOutput and the Card Writer both
 * go through here, so the two can't describe different hardware.
 *
 * Returns null when no usable chassis is set; the caller then falls back to
 * its generic single-blade config.
 */
export function buildChassisConfigFile(
  source: ChassisConfigSource,
  presets: PresetEntry[],
): string | null {
  const { hardwareProfileId, customPasteConfig, editMode, gestureDefines = [], tapThresholdG } = source;

  // Custom-paste passthrough: splice in KyberStation's presets[] only and
  // preserve everything else verbatim (CONFIG_TOP, BladeConfig, prop
  // includes, BLE defines, etc.). The safe-by-default path for any vendor
  // chassis we don't yet profile.
  if (hardwareProfileId === CUSTOM_PASTE_PROFILE_ID && customPasteConfig?.trim()) {
    const numBlades = Number(/^[ \t]*#define[ \t]+NUM_BLADES[ \t]+(\d+)/m.exec(customPasteConfig)?.[1] ?? 1);
    const pasted =
      tapThresholdG === undefined
        ? customPasteConfig
        : setTapThresholdInConfig(customPasteConfig, tapThresholdG);
    return splicePresetsIntoConfig(pasted, padPresetStyles(presets, numBlades));
  }

  // Without the chassis-specific topology + defines, the defaults assume a
  // stock Proffieboard and don't boot on vendor chassis (see
  // SESSION_2026-05-14_V39BT_BENCH.md).
  const profile = hardwareProfileId ? hardwareProfileById(hardwareProfileId) : undefined;
  if (!profile) return null;

  const options: ConfigOptions = profileToConfigOptions(profile, presets);
  if (tapThresholdG !== undefined) options.clashThresholdG = tapThresholdG;
  const defines = [...(options.fett263Defines ?? [])];
  if (editMode && !defines.includes('FETT263_EDIT_MODE_MENU')) {
    defines.push('FETT263_EDIT_MODE_MENU');
  }
  defines.push(...gestureDefines);
  if (defines.length > 0) options.fett263Defines = defines;
  return buildConfigFile(options);
}
