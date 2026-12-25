import JSZip from 'jszip';
import type { BladeConfig } from '@kyberstation/engine';
import {
  buildConfigFile,
  buildRuntimePresetsFile,
  mapBladeConfigToRuntimeStyle,
} from '@kyberstation/codegen';
import {
  // Xenopixel V3 — shared mapping + clamping helpers. Adopted from
  // `XenopixelEmitter` (packages/codegen/src/emitters/XenopixelEmitter.ts)
  // per the multi-board field-coverage audit (B2, 2026-05-16). Before
  // this share, the live export path covered only 6 styles and 0
  // ignition fallbacks; 27 KyberStation styles silently degraded to
  // Steady (1) and 8 ignitions silently degraded to Standard (0).
  mapBladeEffect,
  mapIgnitionStyle,
  clampIgnitionSpeed,
  clampRetractionSpeed,
  XENO_IGNITION_SPEED_MIN,
  XENO_IGNITION_SPEED_MAX,
  XENO_RETRACTION_SPEED_MIN,
  XENO_RETRACTION_SPEED_MAX,
} from '@kyberstation/codegen';
import type { ConfigOptions } from '@kyberstation/codegen';
import { buildChassisConfigFile, configPreset, plainBladeOptions, propOptions, type ChassisConfigSource } from './chassisConfig';
import { DEFAULT_VOLUME } from './saberVolume';
import { DEFAULT_TAP_THRESHOLD } from './tapSensitivity';
import { fontNameOrDefault, primaryFontFolder, resolveExportFont } from './fontNames';
import { fontFolderFiles, type FontExtras } from './fontFolderFiles';
import { namesForCard, namesReadme, NAMES_README, type NamesForCard } from './namesForCard';
import type { SpokenName } from './spokenNames';
import { useXenopixelSettingsStore } from '@/stores/xenopixelSettingsStore';
import { ensureDirectory, writeFileToDirectory } from './cardDetector';
import {
  PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER,
  RUNTIME_PRESETS_INI,
  RUNTIME_PRESETS_TMP,
} from './runtimePresetIO';

// ─── Board Identifiers ───

export type BoardId =
  | 'proffie'
  | 'proffie_runtime'
  | 'cfx'
  | 'golden_harvest'
  | 'xenopixel';

export interface BoardInfo {
  id: BoardId;
  label: string;
  configFileName: string;
}

export const BOARDS: Record<BoardId, BoardInfo> = {
  proffie: { id: 'proffie', label: 'Proffieboard, config.h', configFileName: 'config.h' },
  proffie_runtime: {
    id: 'proffie_runtime',
    label: 'Proffieboard, SD card presets',
    // The primary file. The export also writes a byte-identical
    // `presets.tmp` beside it — see `RUNTIME_PRESETS_TMP` below.
    configFileName: RUNTIME_PRESETS_INI,
  },
  cfx: { id: 'cfx', label: 'CFX', configFileName: 'config.txt' },
  golden_harvest: { id: 'golden_harvest', label: 'Golden Harvest', configFileName: 'config.ini' },
  xenopixel: { id: 'xenopixel', label: 'Xenopixel V3', configFileName: 'fontconfig.ini' },
};

export { PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER };

// ─── Preset Export Shape ───

export interface ExportPreset {
  name: string;
  config: BladeConfig;
  fontName?: string;
  soundFiles?: File[];
  /** A recording that says its name. ProffieOS cards only. */
  spokenName?: SpokenName;
}

export interface ExportOptions {
  preset: ExportPreset;
  boardId: BoardId;
  boardOptions?: ConfigOptions;
  /**
   * Runtime-only fields used when boardId === 'proffie_runtime'. Ignored
   * for other boards. `runtimeInstallTime` defaults to a placeholder when
   * undefined; `runtimeNumBlades` defaults to 1.
   */
  runtimeInstallTime?: string;
  runtimeNumBlades?: 1 | 2 | 3 | 4;
  /**
   * Phase C ("Custom styles") opt-in for proffie_runtime: emit each
   * preset's closest ProffieOS runtime verb (advanced / unstable / fire /
   * cycle / rainbow / strobe — see `mapBladeConfigToRuntimeStyle`) instead
   * of `style=builtin N M` (factory bank reference). Defaults to false.
   * Requires the user's firmware NOT to have DISABLE_BASIC_PARSER_STYLES
   * defined. (Name kept for compatibility with existing callers.)
   */
  runtimeUseAdvancedVerb?: boolean;
}

export interface MultiExportOptions {
  presets: ExportPreset[];
  boardId: BoardId;
  boardOptions?: ConfigOptions;
  /** The user's chassis, for boardId === 'proffie'. Decides config.h's hardware section. */
  chassis?: ChassisConfigSource;
  /**
   * Font folders already on the SD card (direct write). A preset whose font
   * is there keeps that exact name, and no placeholder folder is added.
   */
  foldersOnCard?: readonly string[];
  /** Sound settings and screen pictures of the user's fonts. ProffieOS cards only. */
  fontExtras?: readonly FontExtras[];
  /** Reads a file from the card (direct write), so what it says is kept. */
  readFromCard?: (path: string) => Promise<Uint8Array | null>;
  /** The files in a font's folder on the card, as paths inside it. */
  listOnCard?: (folder: string) => Promise<string[]>;
  /** Told which spoken names are in this export, and which had to stay behind. */
  onNames?: (names: NamesForCard) => void;
  runtimeInstallTime?: string;
  runtimeNumBlades?: 1 | 2 | 3 | 4;
  runtimeUseAdvancedVerb?: boolean;
}

// ─── Helpers ───

function rgbToCfxHex(r: number, g: number, b: number): string {
  return [r, g, b]
    .map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0'))
    .join('');
}

// ─── ProffieOS Config Generator ───

function generateProffieConfig(
  presets: ExportPreset[],
  fonts: string[],
  boardOptions?: ConfigOptions,
  chassis?: ChassisConfigSource,
): string {
  if (boardOptions) {
    return buildConfigFile(boardOptions);
  }

  // Build a minimal config.h from presets
  const presetEntries = presets.map((p, i) =>
    configPreset(p.config, { fontName: fonts[i], presetName: p.name }, chassis?.editMode),
  );

  const chassisConfig = chassis ? buildChassisConfigFile(chassis, presetEntries) : null;
  if (chassisConfig !== null) return chassisConfig;

  const options: ConfigOptions = {
    boardType: 'proffieboard_v3',
    numButtons: 2,
    volume: chassis?.volume ?? DEFAULT_VOLUME,
    clashThresholdG: chassis?.tapThresholdG ?? DEFAULT_TAP_THRESHOLD,
    maxClashStrength: 16,
    ...propOptions(chassis ?? {}, {
      propFile: 'saber_fett263_buttons.h',
      propDefines: ['FETT263_EDIT_MODE_MENU', 'FETT263_MULTI_PHASE'],
    }),
    ...plainBladeOptions(presetEntries, presets[0]?.config.ledCount ?? 144, chassis ?? {}),
  };

  return buildConfigFile(options);
}

// ─── CFX Config Generator ───
//
// IMPORTANT — DESIGN-REFERENCE ONLY, NOT FLASHABLE FIRMWARE.
//
// Real CFX (Crystal Focus X by Plecter Labs) uses a proprietary INI-style
// config schema that is documented in Plecter's user manual but uses
// vendor-specific section names + field keys that don't match the
// invented schema below. KyberStation generates a structured text file
// that DOCUMENTS the user's intended preset (colors, ignition timing) but
// will NOT auto-flash on a real CFX board.
//
// Renaming the file or changing the markers (`[general]`, `profiles=`,
// `[profile`) would break `cardDetector.ts` CFX SD-card recognition.
// Honesty surfaces:
//   1. Top-of-file `# KYBERSTATION DESIGN REFERENCE` banner inline
//   2. Sibling `KYBERSTATION_README.txt` at ZIP root with full guidance.

/**
 * Banner emitted at the top of every CFX `config.txt` export. Stable —
 * tests pin the exact wording so a future copy edit can't accidentally
 * drop the design-reference disclaimer.
 */
export const CFX_DESIGN_REFERENCE_BANNER = [
  '# KYBERSTATION DESIGN REFERENCE: NOT flashable CFX firmware.',
  '# Real CFX uses its own config format (Plecter Labs).',
  '# Use these values as a guide when you set up your saber with the',
  '# Plecter Labs manual. See KYBERSTATION_README.txt in this ZIP',
  '# for details.',
].join('\n');

function generateCfxFontConfig(preset: ExportPreset, index: number): string {
  const c = preset.config;
  const lines: string[] = [];
  lines.push(CFX_DESIGN_REFERENCE_BANNER);
  lines.push(`# CFX Font Configuration - ${preset.name}`);
  lines.push('');
  lines.push(`[general]`);
  lines.push(`profile=${index + 1}`);
  lines.push(`name=${preset.name}`);
  lines.push('');
  lines.push(`[color]`);
  lines.push(`base=${rgbToCfxHex(c.baseColor.r, c.baseColor.g, c.baseColor.b)}`);
  lines.push(`clash=${rgbToCfxHex(c.clashColor.r, c.clashColor.g, c.clashColor.b)}`);
  lines.push(`lockup=${rgbToCfxHex(c.lockupColor.r, c.lockupColor.g, c.lockupColor.b)}`);
  lines.push(`blast=${rgbToCfxHex(c.blastColor.r, c.blastColor.g, c.blastColor.b)}`);
  lines.push('');
  lines.push(`[ignition]`);
  lines.push(`type=${c.ignition}`);
  lines.push(`duration=${c.ignitionMs}`);
  lines.push('');
  lines.push(`[retraction]`);
  lines.push(`type=${c.retraction}`);
  lines.push(`duration=${c.retractionMs}`);
  return lines.join('\n');
}

function generateCfxMainConfig(presets: ExportPreset[]): string {
  const lines: string[] = [];
  lines.push(CFX_DESIGN_REFERENCE_BANNER);
  lines.push('# CFX Saber Configuration');
  lines.push('');
  lines.push(`[general]`);
  lines.push(`profiles=${presets.length}`);
  lines.push(`volume=80`);
  lines.push(`clash_sensitivity=4`);
  lines.push('');
  for (let i = 0; i < presets.length; i++) {
    lines.push(`[profile${i + 1}]`);
    lines.push(`font=font${i + 1}`);
    lines.push(`name=${presets[i].name}`);
    lines.push(`color=${rgbToCfxHex(presets[i].config.baseColor.r, presets[i].config.baseColor.g, presets[i].config.baseColor.b)}`);
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * README emitted at the CFX ZIP root. Plain text, Notepad-friendly.
 * Mirrors `XENOPIXEL_README_TEXT` shape with CFX-specific guidance.
 */
export const CFX_README_TEXT = `KYBERSTATION DESIGN REFERENCE FOR CFX (CRYSTAL FOCUS X)
=========================================================

This ZIP contains design notes generated by KyberStation, NOT a
flashable CFX firmware bundle. CFX (made by Plecter Labs) has its own
settings format, which doesn't match the text we generate here. The
files document your intended preset values so you can enter them
yourself.

WHAT'S IN THIS ZIP
------------------
  config.txt
    Top-level summary listing each profile, its font folder name, and
    its base color in hex. Section names + keys are KyberStation's own
    convention. They are NOT what real CFX firmware reads.

  font1/, font2/, ...
    Per-preset folders containing your sound files (if uploaded) and a
    per-font config.txt with detailed color + ignition + retraction
    values for that profile.

HOW TO USE THIS REFERENCE
-------------------------
The Plecter Labs manual for your board says how its settings are
changed. Your saber shop may have a tool or an app of its own.

For each profile in this ZIP:
  - Copy the base + clash + lockup + blast hex colors into the
    corresponding fields in your CFX config (the field names won't
    match. Consult Plecter's manual for the real names).
  - Use the ignition / retraction durations as guidance for your
    saber's actual setting names.
  - Sound files in the font folders need to be placed where your
    saber expects them.

WHY KYBERSTATION CAN'T WRITE CFX FIRMWARE FILES DIRECTLY
--------------------------------------------------------
KyberStation is made for the Proffieboard, whose software is open source.
We haven't built anything that writes the CFX format, and have no CFX
saber to try it on. For now we can only offer these notes.

A Proffieboard V3 is the board KyberStation can do the most with.

Generated by KyberStation. Questions or suggestions? File an issue:
  https://github.com/kenkoller/KyberStation/issues
`;

// ─── Golden Harvest Config Generator ───
//
// IMPORTANT — DESIGN-REFERENCE ONLY, NOT FLASHABLE FIRMWARE.
//
// Real Golden Harvest V3/V4 firmware has its own INI-style config
// schema that uses different section + field names than the ones we
// emit here. KyberStation generates structured design notes that
// document the user's intended preset, but the file will NOT auto-load
// on a real GH board. Honesty surfaces match the CFX pattern:
//   1. Inline `; KYBERSTATION DESIGN REFERENCE` banner at top
//   2. Sibling `KYBERSTATION_README.txt` at ZIP root.

/**
 * Banner emitted at the top of every GH `config.ini` export. Uses `;`
 * comment style to match INI convention. Stable — tests pin wording.
 */
export const GH_DESIGN_REFERENCE_BANNER = [
  '; KYBERSTATION DESIGN REFERENCE: NOT flashable Golden Harvest firmware.',
  '; Real GH uses its own config format with different field names.',
  '; Use these values as a guide when you set up your saber with its',
  '; manual. See KYBERSTATION_README.txt in this ZIP for details.',
].join('\n');

function generateGoldenHarvestConfig(presets: ExportPreset[]): string {
  const lines: string[] = [];
  lines.push(GH_DESIGN_REFERENCE_BANNER);
  lines.push('; Golden Harvest V3 Configuration');
  lines.push('');
  lines.push('[board]');
  lines.push('version=3');
  lines.push(`profiles=${presets.length}`);
  lines.push('volume=80');
  lines.push('');
  for (let i = 0; i < presets.length; i++) {
    const c = presets[i].config;
    lines.push(`[profile${i + 1}]`);
    lines.push(`name=${presets[i].name}`);
    lines.push(`font=font${i + 1}`);
    lines.push(`color_base=${c.baseColor.r},${c.baseColor.g},${c.baseColor.b}`);
    lines.push(`color_clash=${c.clashColor.r},${c.clashColor.g},${c.clashColor.b}`);
    lines.push(`color_lockup=${c.lockupColor.r},${c.lockupColor.g},${c.lockupColor.b}`);
    lines.push(`ignition_type=${c.ignition}`);
    lines.push(`ignition_time=${c.ignitionMs}`);
    lines.push(`retraction_type=${c.retraction}`);
    lines.push(`retraction_time=${c.retractionMs}`);
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * README emitted at the GH ZIP root. Plain text, Notepad-friendly.
 */
export const GH_README_TEXT = `KYBERSTATION DESIGN REFERENCE FOR GOLDEN HARVEST
=================================================

This ZIP contains design notes generated by KyberStation, NOT a
flashable Golden Harvest firmware bundle. A real GH (V3/V4) has its own
settings files, which don't match the text we generate here. The files
document your intended preset values so you can enter them yourself.

WHAT'S IN THIS ZIP
------------------
  config.ini
    Top-level INI listing each profile with its name, font folder,
    base/clash/lockup colors (RGB triplets), and ignition + retraction
    timing. Field names are KyberStation's own convention. They are
    NOT what real GH firmware reads.

  font1/, font2/, ...
    Per-preset folders containing your sound files (if uploaded).

HOW TO USE THIS REFERENCE
-------------------------
The manual for your board says how its settings are changed, on the SD
card or with the buttons. Your saber shop may have an app of its own.

For each profile in this ZIP:
  - Copy the base / clash / lockup colors into the corresponding
    profile slot in your GH config (the field names will differ:
    consult your saber maker's docs).
  - Use the ignition / retraction timing values as guidance for your
    saber's actual setting names.
  - Place the sound files in the locations your GH setup expects.

WHY KYBERSTATION CAN'T WRITE GH FIRMWARE FILES DIRECTLY
-------------------------------------------------------
KyberStation is made for the Proffieboard, whose software is open source.
We haven't built anything that writes the GH format, and have no GH
saber to try it on. For now we can only offer these notes.

A Proffieboard V3 is the board KyberStation can do the most with.

Generated by KyberStation. Questions or suggestions? File an issue:
  https://github.com/kenkoller/KyberStation/issues
`;

// ─── Xenopixel V3 Config Generator ───
//
// Xenopixel V3 uses an SD-card-based configuration system with:
//   - `set/config.ini` — global settings (motion, volume, clash, blade modes)
//   - Numbered font folders (`1/`, `2/`, ... up to `40/`), each containing
//     a `fontconfig.ini` with a single-line blade preset definition
//
// The fontconfig.ini format is:
//   font{N}=(R,G,B),A,B,C,D,E,F,G,H
// where A..H are: blade effect, blaster effect, force effect, lockup effect,
// default effect, blade style/ignition, ignition speed ms, retraction speed ms.

/**
 * Map a KyberStation style ID to a Xenopixel V3 blade effect ID (0-7).
 *
 * Implementation note: delegates to `mapBladeEffect` from
 * `@kyberstation/codegen` (the `XenopixelEmitter` class's mapping
 * table). Until 2026-05-16 the live export path here used a narrower
 * 6-entry map; 27 KyberStation styles silently degraded to Steady (1)
 * with no degradation note. The shared map covers 16 additional styles
 * with thoughtful Xenopixel approximations and returns degradation
 * notes so the README can surface them to the user.
 */
function xenoStyleId(style: string): number {
  return mapBladeEffect(style)[0];
}

/**
 * Map a KyberStation ignition ID to a Xenopixel V3 ignition style ID
 * (0-11).
 *
 * Implementation note: delegates to `mapIgnitionStyle` from
 * `@kyberstation/codegen`. Until 2026-05-16 the live export path used
 * a 12-entry direct-match-only map; non-matching ignitions (KyberStation
 * `center`, `stutter`, `glitch`, `crackle`, `fracture`, `flashFill`,
 * `pulseWave`, `dripUp`) all silently fell back to Standard (0). The
 * shared map provides explicit per-ignition approximations.
 */
function xenoIgnitionId(ignition: string): number {
  return mapIgnitionStyle(ignition)[0];
}

/**
 * Compute the per-preset Xenopixel degradation notes for inclusion in
 * the ZIP's KYBERSTATION_README.txt. Returns an array of human-readable
 * strings — one per preset that had something approximated or clamped.
 */
function collectXenoDegradationNotes(presets: ExportPreset[]): string[] {
  const notes: string[] = [];
  for (let i = 0; i < presets.length; i++) {
    const preset = presets[i];
    const c = preset.config;

    const [, styleNote] = mapBladeEffect(c.style);
    if (styleNote) notes.push(`Preset ${i + 1} "${preset.name}": ${styleNote}`);

    const [, ignitionNote] = mapIgnitionStyle(c.ignition);
    if (ignitionNote) notes.push(`Preset ${i + 1} "${preset.name}": ${ignitionNote}`);

    const igRaw = c.ignitionMs ?? 200;
    const igClamped = clampIgnitionSpeed(igRaw);
    if (igClamped !== igRaw) {
      notes.push(
        `Preset ${i + 1} "${preset.name}": Ignition speed ${igRaw}ms clamped to ${igClamped}ms (Xenopixel V3 range ${XENO_IGNITION_SPEED_MIN}-${XENO_IGNITION_SPEED_MAX}ms)`,
      );
    }

    const reRaw = c.retractionMs ?? 500;
    const reClamped = clampRetractionSpeed(reRaw);
    if (reClamped !== reRaw) {
      notes.push(
        `Preset ${i + 1} "${preset.name}": Retraction speed ${reRaw}ms clamped to ${reClamped}ms (Xenopixel V3 range ${XENO_RETRACTION_SPEED_MIN}-${XENO_RETRACTION_SPEED_MAX}ms)`,
      );
    }
  }
  return notes;
}

/**
 * Generate a single-line `fontconfig.ini` for one Xenopixel V3 font slot.
 *
 * Format: font{N}=(R,G,B),A,B,C,D,E,F,G,H
 *
 * Speeds are clamped to the Xenopixel V3 firmware-supported ranges
 * (ignition 100-800ms, retraction 200-1000ms). Values outside those
 * ranges are silently truncated on-device, which can cause unpredictable
 * behavior — we clamp explicitly and surface a degradation note in the
 * README instead of pretending the request was honored.
 */
function generateXenoFontConfig(preset: ExportPreset, fontNumber: number): string {
  const c = preset.config;
  const r = Math.max(0, Math.min(255, Math.round(c.baseColor.r)));
  const g = Math.max(0, Math.min(255, Math.round(c.baseColor.g)));
  const b = Math.max(0, Math.min(255, Math.round(c.baseColor.b)));

  const xenoGlobal = useXenopixelSettingsStore.getState().global;
  const bladeEffect = xenoStyleId(c.style);       // A — blade effect ID (0-7)
  const blasterLight = xenoGlobal.blasterEffect;  // B — blaster light effect (0-2)
  const forceLight = xenoGlobal.forceEffect;      // C — force lighting effect (0-1)
  const lockupLight = 0;                          // D — lockup lighting effect (0)
  const defaultLight = 0;                         // E — default light effect (0-2)
  const bladeStyle = xenoIgnitionId(c.ignition);  // F — blade style/ignition (0-11)
  const ignitionSpeed = clampIgnitionSpeed(c.ignitionMs ?? 200);   // G — ignition speed ms
  const retractionSpeed = clampRetractionSpeed(c.retractionMs ?? 500); // H — retraction speed ms

  return `font${fontNumber}=(${r},${g},${b}),${bladeEffect},${blasterLight},${forceLight},${lockupLight},${defaultLight},${bladeStyle},${ignitionSpeed},${retractionSpeed}\n`;
}

/**
 * Generate `set/config.ini` — global Xenopixel V3 settings for the SD card.
 * Uses sensible defaults; LED count derived from the first preset.
 */
function generateXenoGlobalConfig(presets: ExportPreset[]): string {
  const xenoState = useXenopixelSettingsStore.getState();
  const g = xenoState.global;
  const m = xenoState.motion;
  const ledCount = g.pixelNumber || (presets[0]?.config.ledCount ?? 133);

  const lines: string[] = [];
  lines.push('#Main blade length');
  lines.push(`pixel_number=${ledCount}`);
  lines.push('');
  lines.push('#Motion control');
  lines.push(`motion_control=${m.motionControl ? 1 : 0}`);
  lines.push(`pull_push_on=${m.pullPushOn ? 1 : 0}`);
  lines.push(`push_pull_off=${m.pushPullOff ? 1 : 0}`);
  lines.push(`push_sensitivity=${m.pushSensitivity}`);
  lines.push(`pull_sensitivity=${m.pullSensitivity}`);
  lines.push(`swing_on=${m.swingOn ? 1 : 0}`);
  lines.push(`swing_sensitivity=${m.swingSensitivity}`);
  lines.push(`twist_on=${m.twistOn ? 1 : 0}`);
  lines.push(`twist_off=${m.twistOff ? 1 : 0}`);
  lines.push(`twist_sensitivity=${m.twistSensitivity}`);
  lines.push('');
  lines.push('#Volume');
  lines.push(`volume=${g.volume}`);
  lines.push('');
  lines.push('#Blade modes');
  lines.push(`velocity_mode=${g.velocityMode ? 1 : 0}`);
  lines.push(`torch_mode=${g.torchMode ? 1 : 0}`);
  lines.push(`multiblock_mode=${g.multiblockMode ? 1 : 0}`);
  lines.push(`multilock_mode=${g.multilockMode ? 1 : 0}`);
  lines.push(`lightning_block_mode=${g.lightningBlockMode ? 1 : 0}`);
  lines.push(`blaster_mode=${g.blasterMode ? 1 : 0}`);
  lines.push(`ghost_mode=${g.ghostMode ? 1 : 0}`);
  lines.push('');
  lines.push('#Sound');
  lines.push(`countdown=${g.countdown ? 1 : 0}`);
  lines.push('');
  lines.push('#Clash');
  lines.push(`flash_on_clash=${g.flashOnClash ? 1 : 0}`);
  lines.push(`clash_sensitivity=${g.clashSensitivity}`);
  lines.push('');
  lines.push('#Power timing');
  lines.push(`PowerOnTime=${g.powerOnTime}`);
  lines.push(`PowerOffTime=${g.powerOffTime}`);
  lines.push('');
  return lines.join('\n');
}

/**
 * Note emitted in the SD card ZIP describing what the files are.
 * Exported so tests + tooling can pin the exact wording.
 */
export const XENOPIXEL_SD_CARD_NOTE =
  'KyberStation Xenopixel V3 SD card configuration. ' +
  'Unzip this archive to your SD card root to apply your blade settings. ' +
  'See KYBERSTATION_README.txt for details.';

/** @deprecated Use XENOPIXEL_SD_CARD_NOTE instead */
export const XENOPIXEL_DESIGN_REFERENCE_NOTE = XENOPIXEL_SD_CARD_NOTE;

/**
 * README emitted at the ZIP root for Xenopixel V3 SD card exports.
 * Plain text, Notepad-friendly. Exported for test pinning.
 */
export const XENOPIXEL_README_TEXT = `KYBERSTATION SD CARD CONFIG FOR XENOPIXEL V3
=============================================

This ZIP contains config files for the SD card of a Xenopixel V3,
generated by KyberStation. NOBODY HAS TRIED THEM ON A REAL SABER YET,
so make a copy of your card first.

WHAT'S IN THIS ZIP
------------------
  set/
    config.ini: settings for the whole saber (motion, volume, clash, etc.)

  1/, 2/, 3/, ...
    Numbered font folders, each with a fontconfig.ini that sets the
    blade color, effect, ignition style, and timing for that preset.

HOW TO INSTALL
--------------
  1. Remove the SD card from your Xenopixel saber
  2. Copy everything on the SD card to your computer, as a backup
  3. Unzip this file to the SD card root: the set/ folder and
     the numbered folders should sit at the top level
  4. Re-insert the SD card and power on your saber
  5. Your new presets should be there. If not, put your backup back

NOTES
-----
  - Sound font files are NOT included unless you paired them in
    KyberStation. You'll need to add your own sound files to each
    numbered font folder.
  - The config.ini in set/ controls global settings. Edit it with
    a text editor if you need to fine-tune motion sensitivity or volume.
  - The files use the numbers below. Some Xenopixel manuals number the
    effects and ignitions differently. If your saber shows another look
    than you picked, compare the numbers with your manual and change
    them in fontconfig.ini. Please tell us, too.
  - Blade effect names: 0=Fire, 1=Steady, 2=Unstable, 3=Rainbow,
    4=Candy, 5=Crack, 6=Pulse, 7=Flashing
  - Ignition styles: 0=Standard, 1=Velocity, 2=Torch, 3=Blaster,
    4=Ghost, 5-11=Special preon ignitions

Generated by KyberStation: https://github.com/kenkoller/KyberStation
`;

// ─── ProffieOS Runtime Preset (SD card) ───
//
// Real SD-card file format: `presets.ini` is loaded by ProffieOS firmware
// with `SAVE_PRESET` enabled. Drop the file on the SD card root, reboot
// the saber, presets appear. No re-flashing.
//
// The export ALWAYS writes a byte-identical `presets.tmp` next to it.
// ProffieOS double-buffers its preset list across the two files and loads
// a firmware-written (binary-header) file BEFORE a plain-text presets.ini,
// so a stale presets.tmp from an on-saber edit would otherwise silently
// win. Two identical plain-text files leave nothing to beat presets.ini.
// Full reasoning + source refs: `apps/web/lib/runtimePresetIO.ts`.
//
// See [`docs/research/PROFFIEOS_RUNTIME_PRESET_FORMAT.md`] for the full
// schema reference. The emitter lives in `packages/codegen` so it stays
// platform-pure.

/**
 * README emitted at the ZIP root for ProffieOS Runtime exports. Plain
 * text, Notepad-friendly. Exported for test pinning.
 */
export const PROFFIE_RUNTIME_README_TEXT = `KYBERSTATION RUNTIME PRESETS FOR PROFFIEOS
============================================

This ZIP contains two preset files, presets.ini and presets.tmp, that
ProffieOS firmware with SAVE_PRESET enabled reads at runtime to populate
your preset list. The two files are byte-for-byte identical, and BOTH
go on the SD card root. Reboot and your new presets appear.

NO FIRMWARE FLASH IS NEEDED. NO COMPILE. NO TOOLCHAIN.

THIS WORKS WITH:
----------------
  • 89sabers V3.9-BT with its factory firmware (tested on a real one)
  • Probably other sabers whose ProffieOS firmware defines SAVE_PRESET.
    Nobody has confirmed one yet, so keep your backup.

WHY TWO IDENTICAL FILES?
------------------------
ProffieOS keeps its preset list in presets.ini AND presets.tmp. Whenever
the saber saves a change itself (first boot, or any edit made on the
saber), it writes one of those files with a small binary header, and at
boot it loads a file with that header BEFORE a plain-text presets.ini.
If you only replace presets.ini, an old presets.tmp left on the card
silently wins and the saber goes back to its previous presets. Replacing
presets.tmp with an identical copy removes that trap.

HOW TO INSTALL
--------------
  1. Turn the saber off and take out its SD card.
  2. Put the card in your computer. (Some sabers can also show their card
     as a USB drive, but many can't: the factory software on the 89sabers
     V3.9-BT has no such mode.)
  3. Open the card on your computer.
  4. Back up the existing presets.ini AND presets.tmp on the SD card
     (copy them somewhere safe on your computer).
  5. Find your firmware's install_time. The easiest way is the "pli"
     serial command described below. Or open the existing presets.ini
     in a text editor and find the line that starts with "installed=",
     for example:
         installed=Apr 21 2026 08:44:54
     If the saber wrote that file itself, a few unreadable characters
     (a binary header) come before it. The installed= line is right
     after them.
  6. In BOTH files from this ZIP, replace the first line:
         installed=${PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER}
     …with the line you found in step 5. THIS IS REQUIRED. If the
     installed= value doesn't match your firmware's compile-time
     install_time, ProffieOS will reject the file and fall back to its
     compiled-in presets. Keep the two files identical.
  7. Copy BOTH presets.ini and presets.tmp onto the SD card root,
     replacing the existing files.
  8. Eject the card safely and put it back in the saber.
  9. Turn the saber on. Your new presets are active.

FINDING YOUR FIRMWARE'S install_time WITHOUT READING THE EXISTING FILE
----------------------------------------------------------------------
Connect over USB serial and send the command:
    pli
or:
    list_presets
The output's first lines include:
    installed: Apr 21 2026 08:44:54
That string (after "installed: ") is the value to put after "installed="
in the first line of presets.ini and presets.tmp.

KYBERSTATION'S DIRECT-WRITE MODE IS EASIER
------------------------------------------
If you're on Chrome or Edge, KyberStation's "Write to Card" button reads
your existing presets.ini (or presets.tmp) automatically, substitutes
the install_time for you, backs up both old files, and writes both new
ones, with no manual step. The ZIP-only path you used to generate these
files is here for Firefox / Safari users.

WHAT THESE FILES CAN AND CAN'T DO
---------------------------------
Two modes, picked at export time:

  Keep factory blade styles (the safe choice): emits style=builtin N M lines
    that reference your factory firmware's compiled preset bank by
    index. CAN reorder, rename, duplicate factory presets and
    reassign sound fonts. CANNOT customize colors or timing - the
    actual blade style is whatever your firmware compiled at that
    preset index.

  Use my colors and blade style (experimental):
    builds each preset from the closest ProffieOS runtime style for
    its blade style, independent of the factory bank:
      advanced  - solid / gradient blades (your colors, clash, blast,
                  lockup colors, ignition and retraction timing)
      unstable  - unstable / crackling blades
      fire      - fire-family blades (fire, plasma, cinder, ember,
                  candle)
      cycle     - pulse / aurora / nebula (AUDIO-REACTIVE flicker -
                  brightness follows the saber's sound, not a clock)
      rainbow   - prism
      strobe    - flicker / tempo styles
    Styles no runtime verb can animate (helix, photon, vortex, tidal,
    gravity, ...) arrive as a solid blade in your colors - they need a
    firmware flash to look right. KyberStation labels every preset
    "Close match", "Similar" or "Colors only" before you export.
    Some verbs have fixed effect colors (e.g. unstable flashes white on
    clash; fire has no ignition timing). REQUIRES your firmware to NOT
    have DISABLE_BASIC_PARSER_STYLES defined (true for stock ProffieOS +
    standard Fett263 prop builds; some vendor firmware disables these
    parser styles and would reject the file).

If your saber doesn't show your own styles, its firmware probably has
the basic parser styles disabled. Export again with "Keep factory
blade styles".

Generated by KyberStation: https://github.com/kenkoller/KyberStation
`;

// ─── ZIP Builders ───

function addFontFolder(zip: JSZip, folderName: string, soundFiles?: File[]): void {
  const folder = zip.folder(folderName);
  if (!folder) return;

  // Add sound files if provided
  if (soundFiles && soundFiles.length > 0) {
    for (const file of soundFiles) {
      folder.file(file.name, file);
    }
  } else {
    // Create an empty placeholder so the folder exists in the ZIP
    folder.file('.kyberstation', 'KyberStation sound font placeholder\n');
  }
}

/**
 * Create a ZIP archive for a single preset targeting a specific board.
 */
export async function exportPresetZip(options: ExportOptions): Promise<Blob> {
  return exportMultiPresetZip({
    presets: [options.preset],
    boardId: options.boardId,
    boardOptions: options.boardOptions,
    runtimeInstallTime: options.runtimeInstallTime,
    runtimeNumBlades: options.runtimeNumBlades,
    runtimeUseAdvancedVerb: options.runtimeUseAdvancedVerb,
  });
}

/**
 * Create a ZIP archive for multiple presets targeting a specific board.
 */
export async function exportMultiPresetZip(options: MultiExportOptions): Promise<Blob> {
  const {
    presets,
    boardId,
    boardOptions,
    chassis,
    foldersOnCard,
    fontExtras = [],
    readFromCard,
    listOnCard,
    onNames,
    runtimeInstallTime,
    runtimeNumBlades,
    runtimeUseAdvancedVerb,
  } = options;
  const zip = new JSZip();

  if (boardId === 'proffie' || boardId === 'proffie_runtime') {
    const usedFolders = presets.map((p, i) => primaryFontFolder(p.fontName, i));
    for (const file of await fontFolderFiles(fontExtras, { foldersOnCard, usedFolders, readFromCard, listOnCard })) {
      zip.file(file.path, file.content);
    }
  }

  /**
   * The fonts of the presets, with the folder that says the name in front.
   * Those folders go in here, before the file that names them, so a write that
   * breaks off never leaves a name without its folder.
   */
  const withNames = async (fonts: string[]): Promise<string[]> => {
    const names = await namesForCard(
      presets.map((p, i) => ({ name: p.name, font: fonts[i], spokenName: p.spokenName })),
      { foldersOnCard, listOnCard },
    );
    for (const file of names.files) zip.file(file.path, file.content);
    // Written straight to a card, they are where they belong already.
    if (names.folders.length > 0 && !foldersOnCard) zip.file(NAMES_README, namesReadme(names.folders));
    onNames?.(names);
    return names.fonts;
  };

  switch (boardId) {
    case 'proffie': {
      // config.h at root
      const fonts = presets.map((p, i) => resolveExportFont(p.fontName, i, foldersOnCard));
      const fontPaths = fonts.map((f) => f.configName);
      const configH = generateProffieConfig(presets, boardOptions ? fontPaths : await withNames(fontPaths), boardOptions, chassis);
      zip.file('config.h', configH);

      // One folder per font, named exactly as config.h refers to it.
      for (let i = 0; i < presets.length; i++) {
        if (fonts[i].onCard && !presets[i].soundFiles?.length) continue;
        addFontFolder(zip, fonts[i].folder, presets[i].soundFiles);
      }
      break;
    }

    case 'proffie_runtime': {
      // Real ProffieOS SD-card runtime preset file. The factory firmware
      // already has the sound fonts, so we emit NO font folders — that
      // would invite users to overwrite their existing audio.
      const installTime =
        typeof runtimeInstallTime === 'string' && runtimeInstallTime.length > 0
          ? runtimeInstallTime
          : PROFFIE_RUNTIME_INSTALL_TIME_PLACEHOLDER;
      const numBlades = runtimeNumBlades ?? 1;
      const useAdvancedVerb = runtimeUseAdvancedVerb === true;
      // Folders that are already on the card, so they aren't rewritten.
      const fonts = presets.map((p, i) => fontNameOrDefault(p.fontName, i));
      const fontPaths = await withNames(fonts);

      const content = buildRuntimePresetsFile({
        installTime,
        numBlades,
        useAdvancedVerb,
        presets: presets.map((p, i) => ({
          presetName: p.name,
          fontName: fontPaths[i],
          // The music is found by the name of the font, not of the spoken name.
          trackFile: `tracks/${fonts[i]}.wav`,
          builtinPresetIndex: i,
          // Phase C ("Custom styles"): map the design's style to the
          // closest ProffieOS 7.12 runtime verb so the blade animation —
          // not just its colors — reaches the saber where a verb exists.
          // CardWriter shows the same mapping's fidelity label per preset.
          styleString: useAdvancedVerb
            ? mapBladeConfigToRuntimeStyle(p.config).styleString
            : undefined,
        })),
      });

      // presets.tmp MUST be byte-identical to presets.ini — never write one
      // without the other. With no firmware-written (binary-header) file
      // left on the card, ProffieOS's OpenPresets2() falls through to
      // TryPlain(presets.ini). See runtimePresetIO.ts for the source walk.
      zip.file(RUNTIME_PRESETS_INI, content);
      zip.file(RUNTIME_PRESETS_TMP, content);
      zip.file('KYBERSTATION_README.txt', PROFFIE_RUNTIME_README_TEXT);
      break;
    }

    case 'cfx': {
      // KyberStation design-reference README at root. Surfaces the
      // "this is not flashable firmware" contract for any user who
      // pops open the ZIP. Plain text, Notepad-friendly.
      zip.file('KYBERSTATION_README.txt', CFX_README_TEXT);

      // Main config.txt at root — design-reference, NOT real CFX format.
      // Inline `# KYBERSTATION DESIGN REFERENCE` banner at top.
      zip.file('config.txt', generateCfxMainConfig(presets));

      // Per-font folders + per-font design-reference config.txt files
      for (let i = 0; i < presets.length; i++) {
        const folderName = `font${i + 1}`;
        addFontFolder(zip, folderName, presets[i].soundFiles);
        zip.file(`${folderName}/config.txt`, generateCfxFontConfig(presets[i], i));
      }
      break;
    }

    case 'golden_harvest': {
      // KyberStation design-reference README at root.
      zip.file('KYBERSTATION_README.txt', GH_README_TEXT);

      // config.ini at root — design-reference with inline banner.
      zip.file('config.ini', generateGoldenHarvestConfig(presets));

      // Font folders
      for (let i = 0; i < presets.length; i++) {
        const folderName = `font${i + 1}`;
        addFontFolder(zip, folderName, presets[i].soundFiles);
      }
      break;
    }

    case 'xenopixel': {
      // README at root explaining these are real SD card files.
      zip.file('KYBERSTATION_README.txt', XENOPIXEL_README_TEXT);

      // set/config.ini — global Xenopixel V3 settings
      const setFolder = zip.folder('set');
      if (setFolder) {
        setFolder.file('config.ini', generateXenoGlobalConfig(presets));
      }

      // Numbered font folders: 1/, 2/, ... (Xenopixel uses plain numbers)
      for (let i = 0; i < presets.length; i++) {
        const folderName = `${i + 1}`;
        const folder = zip.folder(folderName);
        if (folder) {
          folder.file('fontconfig.ini', generateXenoFontConfig(presets[i], i + 1));
          // Add sound files if provided
          if (presets[i].soundFiles && presets[i].soundFiles!.length > 0) {
            for (const file of presets[i].soundFiles!) {
              folder.file(file.name, file);
            }
          }
        }
      }

      // Surface degradation notes for any style/ignition that had to be
      // approximated, or any speed that had to be clamped, so the user
      // is not silently lied to about what their saber will show. Only
      // emitted when there's at least one note — silent-clean exports
      // stay quiet.
      const degradationNotes = collectXenoDegradationNotes(presets);
      if (degradationNotes.length > 0) {
        const noteFile = [
          'KyberStation → Xenopixel V3 export notes',
          '==========================================',
          '',
          'Some preset values did not have a direct Xenopixel V3 equivalent',
          'and were approximated, or were outside the firmware-supported speed',
          'range and were clamped. The list below summarizes every adjustment',
          'made when generating this SD card config.',
          '',
          ...degradationNotes.map((n) => `  - ${n}`),
          '',
          'Direct ProffieOS export preserves these settings without',
          'approximation if you have a Proffieboard V3 saber.',
          '',
        ].join('\n');
        zip.file('XENOPIXEL_NOTES.txt', noteFile);
      }
      break;
    }
  }

  return zip.generateAsync({ type: 'blob' });
}

// ─── ZIP → SD card directory (CardWriter "Write to Card") ───

const SAFE_PATH_PART = /^[a-zA-Z0-9._-]+$/;

export interface ZipDirectoryWriteResult {
  /** Paths of the files written, in archive order. */
  written: string[];
  /** Entries refused for safety (path traversal / unexpected characters). */
  skipped: Array<{ path: string; reason: string }>;
}

/**
 * Write every entry of an export ZIP into a File System Access API
 * directory handle (the SD card root), creating sub-folders as needed.
 * This is the direct-write twin of "extract the ZIP to your SD card", so
 * both delivery paths put exactly the same files on the card — for the
 * runtime board that means presets.ini AND the identical presets.tmp.
 *
 * Security: rejects path traversal, absolute paths, and any path part
 * outside `[a-zA-Z0-9._-]` that is not a folder of the card.
 */
export async function writeZipEntriesToDirectory(
  zip: JSZip,
  dirHandle: FileSystemDirectoryHandle,
  onProgress?: (done: number, total: number) => void,
  /** Folders already on the card: their names are fine, spaces and all. */
  foldersOnCard: readonly string[] = [],
): Promise<ZipDirectoryWriteResult> {
  const result: ZipDirectoryWriteResult = { written: [], skipped: [] };
  const paths = Object.keys(zip.files);
  let done = 0;

  for (const path of paths) {
    const entry = zip.files[path];
    done++;
    if (!entry) continue;

    if (path.includes('..') || path.startsWith('/') || path.startsWith('\\')) {
      result.skipped.push({ path, reason: 'unsafe path' });
      onProgress?.(done, paths.length);
      continue;
    }

    const parts = path.replace(/\/$/, '').split('/');
    if (!parts.every((p, i) => SAFE_PATH_PART.test(p) || (i === 0 && foldersOnCard.includes(p)))) {
      result.skipped.push({ path, reason: 'invalid name' });
      onProgress?.(done, paths.length);
      continue;
    }

    if (entry.dir) {
      let current = dirHandle;
      for (const part of parts) {
        current = await ensureDirectory(current, part);
      }
    } else {
      const fileName = parts.pop()!;
      let current = dirHandle;
      for (const part of parts) {
        current = await ensureDirectory(current, part);
      }
      // Bytes: sounds and pictures would not survive being read as text.
      const content = (await entry.async('uint8array')) as Uint8Array<ArrayBuffer>;
      await writeFileToDirectory(current, fileName, content);
      result.written.push(path);
    }
    onProgress?.(done, paths.length);
  }

  return result;
}
