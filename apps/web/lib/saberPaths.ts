// How a design gets onto each kind of saber, in plain words. The simple
// editor's SaberPanel and the advanced editor's ExportGuide both read this, so
// they recommend the same way and make the same claims.
//
// Claims follow the table in docs/RELEASE_PLAN.md ("What we advertise, and
// what we know"): only a saber someone has watched work counts as tested.

import type { BladeConfig } from '@kyberstation/engine';
import { byId, type HardwareProfile } from '@kyberstation/hardware-profiles';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { customizedKnobs, getDeliverability, humanizeKnob } from '@/lib/deliverability';
import { resolveExportFont } from '@/lib/fontNames';
import type { PresetListEntry } from '@/stores/presetListStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';

export const FLASH_GUIDE_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md';

const CUSTOM_PASTE = 'custom-paste';

// ─── Which saber ───

/** `mine` is a saber set up elsewhere in the app that isn't in the list. */
export type SaberId =
  | 'mine'
  | '89sabers-v3.9-bt'
  | '89sabers-v3.9'
  | 'stock-proffieboard-v3'
  | 'shop-proffieboard'
  | 'xenopixel'
  | 'other-board'
  | 'unsure';

export interface SaberChoice {
  id: SaberId;
  name: string;
}

/** The short list, for the simple editor. */
export const SABERS: readonly SaberChoice[] = [
  { id: '89sabers-v3.9-bt', name: '89sabers V3.9-BT' },
  { id: '89sabers-v3.9', name: '89sabers V3.9' },
  { id: 'stock-proffieboard-v3', name: 'Another Proffieboard' },
  { id: 'xenopixel', name: 'Xenopixel' },
  { id: 'unsure', name: "I'm not sure" },
];

/** The advanced editor can also take a shop's own settings file. */
export const ALL_SABERS: readonly SaberChoice[] = [
  { id: '89sabers-v3.9-bt', name: '89sabers V3.9-BT' },
  { id: '89sabers-v3.9', name: '89sabers V3.9' },
  { id: 'stock-proffieboard-v3', name: 'A plain Proffieboard V3' },
  { id: 'shop-proffieboard', name: 'A Proffie saber from another shop' },
  { id: 'xenopixel', name: 'Xenopixel' },
  { id: 'other-board', name: 'CFX, Golden Harvest or other' },
  { id: 'unsure', name: "I'm not sure" },
];

/** The saber already set up, as a choice of `list`. */
export function knownSaber(
  profile: SaberProfile | null | undefined,
  list: readonly SaberChoice[] = SABERS,
): SaberId | null {
  const id = profile?.hardwareProfileId;
  if (!id) return null;
  if (id === CUSTOM_PASTE && list.some((s) => s.id === 'shop-proffieboard')) return 'shop-proffieboard';
  return list.find((s) => s.id === id)?.id ?? 'mine';
}

function hardwareFor(saber: SaberId, profile: SaberProfile | null | undefined): HardwareProfile | undefined {
  const id = saber === 'mine' ? profile?.hardwareProfileId : saber;
  return id ? byId(id) : undefined;
}

/** Keep the chosen saber as the one the rest of the app makes files for. */
export function rememberSaber(saber: SaberId | null): void {
  if (!saber || saber === 'mine') return;
  const hardware = byId(saber);
  const store = useSaberProfileStore.getState();
  if (hardware && store.getActiveProfile()?.hardwareProfileId !== hardware.id) {
    store.assignChassis(hardware.id, `${hardware.vendor} ${hardware.model}`);
  }
}

// ─── Which way ───

export type DeliveryWay =
  /** Presets on the SD card; the saber keeps its software. */
  | 'sd-card'
  /** config.h, built into new software for the saber. */
  | 'software'
  /** The shop's own config.h is needed before `software` can work. */
  | 'paste-config'
  | 'xenopixel'
  /** Notes to copy from by hand; no file the saber can read. */
  | 'notes'
  | 'find-out';

export interface WayInfo {
  way: DeliveryWay;
  title: string;
  about: string;
  /** What we know about it on this saber; null where there is nothing to test. */
  tested: { yes: boolean; text: string } | null;
}

export function recommendedWay(saber: SaberId, profile: SaberProfile | null | undefined): DeliveryWay {
  switch (saber) {
    case 'xenopixel':
      return 'xenopixel';
    case 'other-board':
      return 'notes';
    case 'unsure':
      return 'find-out';
  }
  if (saber === 'mine' || saber === 'shop-proffieboard') {
    if (profile?.hardwareProfileId === CUSTOM_PASTE && profile.customPasteConfig?.trim()) return 'software';
  }
  switch (hardwareFor(saber, profile)?.recommendedDelivery) {
    case 'runtime-presets':
      return 'sd-card';
    case 'compile-flash':
      return 'software';
    default:
      return 'paste-config';
  }
}

/** The other way a Proffie saber can take a design, if there is one. */
export function alternativeWay(saber: SaberId, profile: SaberProfile | null | undefined): DeliveryWay | null {
  switch (recommendedWay(saber, profile)) {
    case 'sd-card':
      return 'software';
    case 'software':
    case 'paste-config':
      return 'sd-card';
    default:
      return null;
  }
}

/** What this design loses when it is copied to the card instead of compiled. */
export function leftBehind(config: BladeConfig): string[] {
  const used = customizedKnobs(config);
  return getDeliverability(config, 'proffie_runtime', { runtimeUseAdvancedVerb: true })
    .knobs.filter((k) => k.capability === 'dropped-silently' && used.has(k.knob))
    .map((k) => humanizeKnob(k.knob));
}

export function describeWay(
  way: DeliveryWay,
  saber: SaberId,
  profile: SaberProfile | null | undefined,
  config: BladeConfig,
): WayInfo {
  const hardware = hardwareFor(saber, profile);
  switch (way) {
    case 'sd-card': {
      // The SD-card deck has only been used on a chassis tagged for it.
      const tested = hardware?.recommendedDelivery === 'runtime-presets';
      const lost = leftBehind(config);
      const carries =
        lost.length > 0
          ? `This way can't carry everything over. It leaves out: ${lost.join(', ')}.`
          : 'Animations come out a little simpler than here.';
      return {
        way,
        title: 'Copy your blade to the SD card',
        about: `Your saber keeps its own software and its other presets. ${carries}`,
        tested: tested
          ? { yes: true, text: `Tested on a real ${hardware.vendor} ${hardware.model}.` }
          : {
              yes: false,
              text: 'Not tested on this saber. It only works if the software on it reads presets from the SD card.',
            },
      };
    }
    case 'software': {
      const tested = hardware?.customFirmware === 'works';
      const bluetooth = hardware?.recommendedDelivery === 'runtime-presets';
      return {
        way,
        title: 'Build new software for your saber',
        about: bluetooth
          ? 'This carries your whole design, moving styles included. It replaces the software from the shop and its presets, and controlling the saber from a phone app is untested afterwards.'
          : hardware?.id === 'stock-proffieboard-v3'
            ? 'You build it with the free Arduino app, after making a backup. This is for a plain Proffieboard V3. If a shop built your saber, it needs that shop’s own settings.'
            : hardware
              ? 'This saber needs new software to show your blade. You build it with the free Arduino app, after making a backup.'
              : 'Made from the settings file you pasted, with your presets put in. You build it with the free Arduino app, after making a backup.',
        tested: tested
          ? { yes: true, text: `Tested on one real ${hardware.vendor} ${hardware.model}.` }
          : { yes: false, text: 'Not tested on this saber yet. The backup is your way back.' },
      };
    }
    case 'paste-config':
      return {
        way,
        title: 'Start from your shop’s settings file',
        about:
          'Each shop wires its sabers differently, so KyberStation needs the config.h your saber came with. It changes the presets and leaves the rest as it is.',
        tested: { yes: false, text: 'Not tested on this saber yet.' },
      };
    case 'xenopixel':
      return {
        way,
        title: 'Download files for the SD card',
        about:
          'The blade color and speed carry over. Looks and ignitions become the closest ones Xenopixel has, and other colors stay as they are on your saber.',
        tested: { yes: false, text: 'Made for the Xenopixel V3, but not tried on a real one yet.' },
      };
    case 'notes':
      return {
        way,
        title: 'Download your design as notes',
        about:
          "KyberStation can't make files these sabers read. You can download the colors and timings and enter them in the app that came with your saber.",
        tested: null,
      };
    case 'find-out':
      return {
        way,
        title: 'Look at the page where you bought it',
        about:
          "It usually names the electronics, often as “board” or “core”. If it says Proffie or Xenopixel, choose that here. KyberStation can't make files for other electronics yet, but you can still design, save and share.",
        tested: null,
      };
  }
}

// ─── The steps ───

export const CARD_STEPS: readonly string[] = [
  'Turn the saber off, take out its SD card and put it in this computer.',
  'Press Open card and choose the card itself, not a folder on it.',
  'Press Use design next to the preset you want to change, or add your blade as a new one.',
  'Press Save deck to card. The old files are backed up on the card first.',
];

const PUT_BACK = 'Eject the card, put it back and turn the saber on.';

export function stepsFor(way: DeliveryWay, soundFolders: readonly string[]): readonly string[] {
  switch (way) {
    case 'sd-card':
      return [...CARD_STEPS, PUT_BACK];
    case 'software':
      return [
        "Download config.h. It is the settings file your saber's software is built from: your presets, how the saber is wired and how it reacts.",
        'Back up the software that is on your saber now. The guide shows how.',
        "Build ProffieOS, the saber's software, with your config.h.",
        "Put it on the saber. Use the file that ends in .dfu. The .iap file next to it won't start the saber.",
        soundFolders.length === 1
          ? `Put your sounds on the SD card, in a folder named ${soundFolders[0]}.`
          : `Put your sounds on the SD card, in folders named ${soundFolders.join(', ')}.`,
        'Put the card back and press the ignite button.',
      ];
    case 'paste-config':
      return [
        'Find the config.h for your saber. The shop often has it on its support page, or will send it if you ask.',
        'Open the saber list below and choose “Paste your config.h”.',
        'Paste the whole file and save. The next steps appear here.',
      ];
    case 'xenopixel':
      return [
        'Copy everything on the SD card to your computer first, as a backup.',
        'Download the ZIP and unpack it onto the card. The set folder and the numbered folders go at the top.',
        'Put your sounds in the numbered folders.',
        PUT_BACK,
      ];
    case 'notes':
    case 'find-out':
      return [];
  }
}

// ─── config.h ───

export interface NamedDesign {
  presetName: string;
  fontName: string;
  config: BladeConfig;
}

const fontFolder = (name: string | undefined) =>
  (name ?? '').replace(/[^\w]+/g, '_').toLowerCase() || 'my_blade';

export function openDesign(config: BladeConfig): NamedDesign {
  return { presetName: config.name ?? 'My blade', fontName: fontFolder(config.name), config };
}

/**
 * The presets an export carries: the saber's own card list, else the preset
 * list. Null when both are empty and only the open design is left.
 */
export function queuedDesigns(
  profile: SaberProfile | null | undefined,
  presetList: readonly PresetListEntry[],
): Array<NamedDesign & { id: string }> | null {
  const card = profile?.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile?.cardConfigs[0];
  const entries = card && card.entries.length > 0 ? card.entries : presetList;
  if (entries.length === 0) return null;
  return entries.map(({ id, presetName, fontName, config }) => ({ id, presetName, fontName, config }));
}

export function soundFolders(designs: readonly NamedDesign[]): string[] {
  return [...new Set(designs.map((d, i) => resolveExportFont(d.fontName, i).folder))];
}

/** A complete config.h for the active saber, or null when it isn't set up. */
export function buildSettingsFile(
  designs: readonly NamedDesign[],
  options: { editMode?: boolean; gestureDefines?: string[] } = {},
): string | null {
  const saber = useSaberProfileStore.getState().getActiveProfile();
  return buildChassisConfigFile(
    {
      hardwareProfileId: saber?.hardwareProfileId,
      customPasteConfig: saber?.customPasteConfig,
      tapThresholdG: saber?.tapThresholdG,
      ...options,
    },
    designs.map((d, i) =>
      configPreset(
        d.config,
        { fontName: resolveExportFont(d.fontName, i).configName, presetName: d.presetName },
        options.editMode,
      ),
    ),
  );
}

export function downloadText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
