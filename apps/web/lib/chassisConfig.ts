import { buildConfigFile, designComment, generateStyleCode, requiredPropDefines, splicePresetsIntoConfig } from '@kyberstation/codegen';
import type { ConfigOptions, PresetEntry } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import {
  byId as hardwareProfileById,
  padPresetStyles,
  profileToConfigOptions,
} from '@kyberstation/hardware-profiles';
import type { SaberProfile } from '@/stores/saberProfileStore';
import { boardClash } from './boardMatch';
import { resolveProp, type PropChoice } from './propFiles';
import { setDefineInConfig, setTapThresholdInConfig } from './tapSensitivity';

const CUSTOM_PASTE_PROFILE_ID = 'custom-paste';
const EDIT_MODE = 'FETT263_EDIT_MODE_MENU';
const SCREEN = 'ENABLE_SSD1306';

export interface ChassisConfigSource extends PropChoice {
  hardwareProfileId?: string;
  customPasteConfig?: string;
  editMode?: boolean;
  /** The user's tap sensitivity; leave unset for the chassis's own value. */
  tapThresholdG?: number;
  /** The saber's loudness (VOLUME); leave unset for the chassis's own value. */
  volume?: number;
  /** The hilt has a 128 by 32 screen. */
  screen?: boolean;
  /** LEDs in the main blade; leave unset for the chassis's own number. */
  bladeLeds?: number;
  /** The board the saber is down as, to say so when the chassis has another one. */
  boardType?: string;
}

/** The saved choices of a saber that end up in config.h. */
export function saberChoices(saber: SaberProfile | null | undefined): ChassisConfigSource {
  return {
    hardwareProfileId: saber?.hardwareProfileId,
    customPasteConfig: saber?.customPasteConfig,
    tapThresholdG: saber?.tapThresholdG,
    volume: saber?.volume,
    screen: saber?.hasScreen,
    bladeLeds: saber?.bladeLeds,
    boardType: saber?.boardType,
  };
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
  const { hardwareProfileId, customPasteConfig, editMode, tapThresholdG } = source;

  // Custom-paste passthrough: splice in KyberStation's presets[] only and
  // preserve everything else verbatim (CONFIG_TOP, BladeConfig, prop
  // includes, BLE defines, etc.). The safe-by-default path for any vendor
  // chassis we don't yet profile.
  if (hardwareProfileId === CUSTOM_PASTE_PROFILE_ID && customPasteConfig?.trim()) {
    const numBlades = Number(/^[ \t]*#define[ \t]+NUM_BLADES[ \t]+(\d+)/m.exec(customPasteConfig)?.[1] ?? 1);
    let pasted = customPasteConfig;
    if (tapThresholdG !== undefined) pasted = setTapThresholdInConfig(pasted, tapThresholdG);
    if (source.volume !== undefined) pasted = setDefineInConfig(pasted, 'VOLUME', source.volume);
    if (source.screen && !/^[ \t]*#(define|include).*SSD1306/im.test(pasted)) pasted = setDefineInConfig(pasted, SCREEN);
    return splicePresetsIntoConfig(pasted, padPresetStyles(presets, numBlades));
  }

  // Without the chassis-specific topology + defines, the defaults assume a
  // stock Proffieboard and don't boot on vendor chassis (see
  // SESSION_2026-05-14_V39BT_BENCH.md).
  const profile = hardwareProfileId ? hardwareProfileById(hardwareProfileId) : undefined;
  if (!profile) return null;

  const [main, ...others] = profile.blades;
  const hardware =
    source.bladeLeds !== undefined && main ? { ...profile, blades: [{ ...main, ledCount: source.bladeLeds }, ...others] } : profile;
  const options: ConfigOptions = profileToConfigOptions(hardware, presets);
  if (tapThresholdG !== undefined) options.clashThresholdG = tapThresholdG;
  if (source.volume !== undefined) options.volume = source.volume;
  const file = buildConfigFile({ ...options, ...propOptions(source, profile, editMode) });
  const clash = boardClash(source.boardType, hardwareProfileId);
  return clash ? `// CHECK YOUR BOARD FIRST. ${clash.text}\n\n${file}` : file;
}

/** The prop part of `ConfigOptions`: which file, its defines, and what was left out. */
export function propOptions(
  choice: PropChoice & { screen?: boolean },
  profile?: Parameters<typeof resolveProp>[1],
  editMode?: boolean,
): Pick<ConfigOptions, 'propFile' | 'fett263Defines' | 'propNotes'> {
  const { prop, header, defines, notes } = resolveProp(choice, profile);
  const propDefines = [...defines];
  // Edit Mode is a menu of the Fett263 prop; no other prop has it.
  if (editMode && prop?.id === 'fett263' && !propDefines.includes(EDIT_MODE)) propDefines.push(EDIT_MODE);
  if (choice.screen && !propDefines.includes(SCREEN)) propDefines.push(SCREEN);
  return { propFile: header, fett263Defines: propDefines.length > 0 ? propDefines : undefined, propNotes: notes };
}
