// How a design gets onto each kind of saber, in plain words. The simple
// editor's SaberPanel and the advanced editor's ExportGuide both read this, so
// they recommend the same way and make the same claims.
//
// Claims follow the table in docs/RELEASE_PLAN.md ("What we advertise, and
// what we know"): only a saber someone has watched work counts as tested.

import type { BladeConfig } from '@kyberstation/engine';
import { byId, type HardwareProfile } from '@kyberstation/hardware-profiles';
import { writeStoredBoardId } from '@/hooks/useBoardProfile';
import { activeCard } from '@/lib/activeCard';
import { exportedBladeLeds } from '@/lib/bladeLeds';
import { boardLabel, chassisBoard, configBoard, type ProffieVersion } from '@/lib/boardMatch';
import { buildChassisConfigFile, configPreset, saberChoices } from '@/lib/chassisConfig';
import { customizedKnobs, getDeliverability, humanizeKnob } from '@/lib/deliverability';
import { resolveExportFont } from '@/lib/fontNames';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import type { PropChoice } from './propFiles';
import { saveFile } from './saveFile';
import type { SpokenName } from './spokenNames';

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
  list: readonly SaberChoice[] = ALL_SABERS,
): SaberId | null {
  const id = profile?.hardwareProfileId;
  if (!id) {
    // Boards we have no chassis for are only down by name.
    const board = profile?.boardType ?? '';
    const other = /^Xenopixel/.test(board) ? 'xenopixel' : /^(CFX|GH|Golden)/.test(board) ? 'other-board' : null;
    return list.find((s) => s.id === other)?.id ?? null;
  }
  if (id === CUSTOM_PASTE && list.some((s) => s.id === 'shop-proffieboard')) return 'shop-proffieboard';
  return list.find((s) => s.id === id)?.id ?? 'mine';
}

function hardwareFor(saber: SaberId, profile: SaberProfile | null | undefined): HardwareProfile | undefined {
  const id = saber === 'mine' ? profile?.hardwareProfileId : saber;
  return id ? byId(id) : undefined;
}

/** The chassis behind a choice, as far as the app knows it. */
export const chassisOf = (saber: SaberId | null, profile: SaberProfile | null | undefined): string | null =>
  (saber && hardwareFor(saber, profile)?.id) ?? null;

/** The Proffieboard that new software for this saber would be made for, or null when we make none. */
export const softwareBoard = (saber: SaberId | null, profile: SaberProfile | null | undefined): ProffieVersion | null =>
  (saber === 'mine' || saber === 'shop-proffieboard') && profile?.hardwareProfileId === CUSTOM_PASTE
    ? configBoard(profile.customPasteConfig ?? '')
    : chassisBoard(chassisOf(saber, profile));

/** Keep the chosen saber as the one the rest of the app makes files for. */
export function rememberSaber(saber: SaberId | null): void {
  if (!saber || saber === 'mine') return;
  const hardware = byId(saber);
  const store = useSaberProfileStore.getState();
  if (hardware && store.getActiveProfile()?.hardwareProfileId !== hardware.id) {
    store.assignChassis(hardware.id, `${hardware.vendor} ${hardware.model}`);
  }
}

/** What each choice without a chassis of its own is down as, and the board the pages show for it. */
const BOARDS: Partial<Record<SaberId, { boardType: string; boardId: string }>> = {
  'shop-proffieboard': { boardType: 'Proffie V3', boardId: 'proffie-v3.9' },
  xenopixel: { boardType: 'Xenopixel V3', boardId: 'xenopixel' },
  'other-board': { boardType: 'CFX', boardId: 'cfx' },
};

/** LEDs that config.h gives the main blade of this saber, when its owner or its maker has said. */
export const knownBladeLeds = (saber: SaberId | null, profile: SaberProfile | null | undefined): number | undefined =>
  saber ? exportedBladeLeds(knownSaber(profile) === saber ? profile : { hardwareProfileId: saber }) : undefined;

/** The setup wizard's answer: board, chassis and the pages' board all follow the saber. */
export function setUpSaber(saber: SaberId): void {
  if (saber === 'mine' || saber === 'unsure') return;
  const board = BOARDS[saber];
  if (!board) {
    rememberSaber(saber);
    const version = chassisBoard(saber) ?? 'V3';
    const { getActiveProfile, updateProfile } = useSaberProfileStore.getState();
    updateProfile(getActiveProfile()!.id, { boardType: boardLabel(version) });
    writeStoredBoardId(version === 'V2' ? 'proffie-v2.2' : 'proffie-v3.9');
    return;
  }
  const { getActiveProfile, createProfile, switchProfile, updateProfile } = useSaberProfileStore.getState();
  // Already set up this way: the config.h they pasted, or the board they picked, says more than we would.
  if (knownSaber(getActiveProfile()) === saber) return;
  const profile = getActiveProfile() ?? createProfile('My saber', '', board.boardType);
  switchProfile(profile.id);
  updateProfile(profile.id, { boardType: board.boardType, hardwareProfileId: undefined });
  writeStoredBoardId(board.boardId);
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

/** `canBuild`: the app makes the software itself, so nobody has to choose the simpler way to avoid that. */
export function recommendedWay(saber: SaberId, profile: SaberProfile | null | undefined, canBuild = false): DeliveryWay {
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
      return canBuild ? 'software' : 'sd-card';
    case 'compile-flash':
      return 'software';
    default:
      return 'paste-config';
  }
}

/** The other way a Proffie saber can take a design, if there is one. */
export function alternativeWay(saber: SaberId, profile: SaberProfile | null | undefined, canBuild = false): DeliveryWay | null {
  switch (recommendedWay(saber, profile, canBuild)) {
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
    .map((k) => (k.knob === 'style' ? 'how the blade moves and reacts' : humanizeKnob(k.knob)));
}

export function describeWay(
  way: DeliveryWay,
  saber: SaberId,
  profile: SaberProfile | null | undefined,
  config: BladeConfig,
  canBuild = false,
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
      if (canBuild) {
        return {
          way,
          title: 'Put it on your saber',
          about: bluetooth
            ? 'Over the USB cable, with everything in your design, moving styles included. It replaces the software from the shop and its presets, and controlling the saber from a phone app is untested afterwards.'
            : hardware?.id === 'stock-proffieboard-v3'
              ? 'Over the USB cable, with everything in your design. This is for a plain Proffieboard V3, not the older V2. If a shop built your saber, it needs that shop’s own settings.'
              : hardware
                ? 'Over the USB cable, with everything in your design.'
                : 'Over the USB cable. Made from the settings file you pasted, with your presets put in.',
          tested: tested
            ? {
                yes: true,
                text: bluetooth
                  ? `Tested from this page on a real ${hardware.vendor} ${hardware.model}.`
                  : `The software is tested on a real ${hardware.vendor} ${hardware.model}. Putting it on from this page has only been tried on a V3.9-BT.`,
              }
            : { yes: false, text: 'Not tested on this saber yet. A copy of its old software is your way back.' },
        };
      }
      return {
        way,
        title: 'Build new software for your saber',
        about: bluetooth
          ? 'This carries your whole design, moving styles included. It replaces the software from the shop and its presets, and controlling the saber from a phone app is untested afterwards.'
          : hardware?.id === 'stock-proffieboard-v3'
            ? 'You build it on your computer with free tools, after making a backup. This is for a plain Proffieboard V3, not the older V2. If a shop built your saber, it needs that shop’s own settings.'
            : hardware
              ? 'This saber needs new software to show your blade. You build it on your computer with free tools, after making a backup.'
              : 'Made from the settings file you pasted, with your presets put in. You build it on your computer with free tools, after making a backup.',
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
        tested: { yes: false, text: 'Made for the Xenopixel V3, but not tried on a real one yet. Some manuals number the looks differently, so your saber may show another one than you picked.' },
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
        'Switch the saber to update mode, also called DFU mode. Arduino does that for you. There is a guide for the other ways.',
        "Put it on the saber. Use the file that ends in .dfu. The .iap file next to it won't start the saber.",
        soundFolders.length === 1
          ? `Put your sounds on the SD card, in a folder named ${soundFolders[0]}.`
          : `Put your sounds on the SD card, in folders named ${soundFolders.join(', ')}.`,
        'Put the card back and press the ignite button.',
      ];
    case 'paste-config':
      return [
        'Find the config.h for your saber. The shop often has it on its support page, or will send it if you ask.',
        'Open the saber list below and choose “Another saber”.',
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
  /**
   * Says its name on the saber. Only for exports that bring the recording along
   * (`lib/namesForCard.ts`): config.h alone leaves it out.
   */
  spokenName?: SpokenName;
}

const fontFolder = (name: string | undefined) =>
  (name ?? '').replace(/[^\w]+/g, '_').toLowerCase() || 'my_blade';

export function openDesign(config: BladeConfig): NamedDesign {
  return { presetName: config.name ?? 'My blade', fontName: fontFolder(config.name), config };
}

/** The presets an export carries: the saber's list. Null when it is empty and only the open design is left. */
export function queuedDesigns(profile: SaberProfile | null | undefined): Array<NamedDesign & { id: string }> | null {
  const card = profile && activeCard(profile);
  if (!card?.entries.length) return null;
  return card.entries.map(({ id, presetName, fontName, config, spokenName }) => ({
    id,
    presetName,
    fontName,
    config,
    ...(card.sayNames && spokenName && { spokenName }),
  }));
}

export function soundFolders(designs: readonly NamedDesign[]): string[] {
  return [...new Set(designs.map((d, i) => resolveExportFont(d.fontName, i).folder))];
}

/**
 * A complete config.h for the active saber, or null when it isn't set up.
 * Folders in `foldersOnCard` keep their exact names.
 */
export function buildSettingsFile(
  designs: readonly NamedDesign[],
  { foldersOnCard, ...options }: { editMode?: boolean; foldersOnCard?: readonly string[] } & PropChoice = {},
): string | null {
  const saber = useSaberProfileStore.getState().getActiveProfile();
  return buildChassisConfigFile(
    {
      ...saberChoices(saber),
      ...options,
    },
    designs.map((d, i) =>
      configPreset(
        d.config,
        { fontName: resolveExportFont(d.fontName, i, foldersOnCard).configName, presetName: d.presetName },
        options.editMode,
      ),
    ),
  );
}

export const downloadText = (text: string, fileName: string): void => saveFile(text, fileName, 'text/plain');
