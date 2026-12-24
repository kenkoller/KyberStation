import {
  bladeStyleCode, buildConfigFile, CRYSTAL_IDLE_MS, crystalLookOf, designComment, generateStyleCode, requiredPropDefines, splicePresetsIntoConfig,
  wholeDesign,
} from '@kyberstation/codegen';
import type { ConfigOptions, PresetEntry } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import {
  byId as hardwareProfileById,
  otherBladeNumbers,
  padPresetStyles,
  profileToConfigOptions,
  saberBlades,
  separateBlades,
  STOCK_PROFFIEBOARD_V3,
  type HardwareProfile,
  type SaberSetup,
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
  /** Blades and a crystal the owner added to the maker's wiring. */
  layout?: SaberSetup['layout'];
  crystal?: SaberSetup['crystal'];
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
    layout: saber?.layout,
    crystal: saber?.crystal,
    boardType: saber?.boardType,
  };
}

/** A preset for config.h that still knows its design, so every blade can get a style of its own. */
export interface DesignPreset extends PresetEntry {
  config?: BladeConfig;
  editMode?: boolean;
}

/** A preset for config.h, with its design alongside so it can be pasted back in. */
export function configPreset(
  design: BladeConfig,
  names: Pick<PresetEntry, 'fontName' | 'presetName'>,
  editMode?: boolean,
): DesignPreset {
  const config = wholeDesign(design);
  const styleCode = generateStyleCode(config, { comments: false, editMode });
  return { ...names, styleCodes: [styleCode], design: designComment(config, styleCode), propDefines: requiredPropDefines(config), config, editMode };
}

/** The options that depend on which blades the saber has: the blades, and a style for each in every preset. */
export function bladeOptions(
  profile: HardwareProfile,
  presets: readonly DesignPreset[],
  setup: SaberSetup,
): ConfigOptions {
  const blades = saberBlades(profile, setup);
  const mainLeds = blades[0]!.leds;
  const numbers = otherBladeNumbers(blades);
  const styled = presets.map(({ config, editMode, ...preset }): PresetEntry => {
    if (!config) return preset;
    const design = { ...config, ledCount: mainLeds };
    const styleCodes = blades.map((b, i) => bladeStyleCode(design, b.use, b.leds, { comments: false, editMode }, numbers[i]));
    return {
      ...preset, styleCodes, design: designComment(config, styleCodes[0]!),
      propDefines: requiredPropDefines(config, separateBlades(setup.layout)),
    };
  });
  const options: ConfigOptions = profileToConfigOptions(profile, styled, setup);
  // A crystal that glows while the saber is off would empty the battery.
  if (blades.some((b) => b.use === 'crystal') && presets.some((p) => p.config && crystalLookOf(p.config).always)) {
    options.idleOffMs = CRYSTAL_IDLE_MS;
  }
  return options;
}

/** The blades part for a saber without a chassis, wired like a plain Proffieboard. */
export function plainBladeOptions(
  presets: readonly DesignPreset[],
  mainLeds: number,
  setup: Omit<SaberSetup, 'mainLeds'>,
): Pick<ConfigOptions, 'numBlades' | 'presets' | 'bladeConfig' | 'sharedPowerPins' | 'idleOffMs' | 'maxLedsPerStrip'> {
  const { numBlades, presets: styled, bladeConfig, sharedPowerPins, idleOffMs, maxLedsPerStrip } =
    bladeOptions(STOCK_PROFFIEBOARD_V3, presets, { mainLeds, layout: setup.layout, crystal: setup.crystal });
  return { numBlades, presets: styled, bladeConfig, sharedPowerPins, idleOffMs, maxLedsPerStrip };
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
  presets: DesignPreset[],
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

  const options = bladeOptions(profile, presets, { mainLeds: source.bladeLeds, layout: source.layout, crystal: source.crystal });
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
