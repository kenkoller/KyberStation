// The boards you can pick in the editor, and what KyberStation can do for each.
//
// Only facts we could check are in here, with where they come from. A number
// we have no source for is left out rather than guessed: the picker shows what
// is there. "It compiles" and "it was tried on a saber" are two things, and
// `note` says which of them is true.

import { isParameterModulatable } from './parameterGroups';

/**
 * full-support:    every feature can be exported for this board.
 * partial-support: some of it can. `note` says what.
 * preview-only:    nothing we write goes on this board.
 */
export type BoardStatus = 'full-support' | 'partial-support' | 'preview-only';

export interface BoardProfile {
  id: string;
  displayName: string;
  manufacturer: string;
  status: BoardStatus;
  /** What works on it and what has been tried, in a sentence or two. */
  note: string;
  /** Program memory in bytes. Left out where the maker doesn't say. */
  flashSize?: number;
  /** Button connections on the board. Left out where the maker doesn't say. */
  buttonCount?: number;
  /** Routes run on ProffieOS only. */
  supportsModulation: boolean;
}

// Chips and memory: the board manager's boards.txt (V2 is an STM32L433CC with
// 256 KB, V3 an STM32L452RE with 512 KB). Buttons: proffieboard_v2_config.h
// and proffieboard_v3_config.h in ProffieOS. ProffieOS has no fixed limit for
// the number of LEDs: maxLedsPerStrip in config.h sets it.

const PROFFIE_V3_9: BoardProfile = {
  id: 'proffie-v3.9',
  displayName: 'Proffieboard V3.9',
  manufacturer: 'Fredrik Hubinette',
  status: 'full-support',
  note: 'Works on the two 89sabers boards we tried. A plain one has not been tried yet.',
  flashSize: 512 * 1024,
  buttonCount: 3,
  supportsModulation: true,
};

const PROFFIE_V2_2: BoardProfile = {
  id: 'proffie-v2.2',
  displayName: 'Proffieboard V2.2',
  manufacturer: 'Fredrik Hubinette',
  status: 'partial-support',
  note: 'Our code builds for it, but nobody has tried it on a saber yet. It has half the space of a V3, and you need the config.h of your shop.',
  flashSize: 256 * 1024,
  buttonCount: 3,
  // Every route builds for a V2 with room to spare: `routes-v2-*` in
  // scripts/compile-check/generate.mjs.
  supportsModulation: true,
};

const NOTES_ONLY = "KyberStation can't make files this board reads. You can design here and download your colors as notes.";

const GOLDEN_HARVEST_V3: BoardProfile = {
  // Its own firmware, set up with text files on the SD card: not ProffieOS.
  id: 'golden-harvest-v3',
  displayName: 'Golden Harvest V3',
  manufacturer: 'SaberTec',
  status: 'preview-only',
  note: NOTES_ONLY,
  supportsModulation: false,
};

const CFX: BoardProfile = {
  id: 'cfx',
  displayName: 'CFX (Crystal Focus X)',
  manufacturer: 'Plecter Labs',
  status: 'preview-only',
  note: NOTES_ONLY,
  supportsModulation: false,
};

const XENOPIXEL: BoardProfile = {
  id: 'xenopixel',
  displayName: 'Xenopixel',
  // Sold by many shops. We found no page that names one maker.
  manufacturer: 'Sold by many shops',
  status: 'partial-support',
  note: 'You can download files for the SD card of a Xenopixel V3. They have not been tried on a real one yet.',
  supportsModulation: false,
};

const VERSO: BoardProfile = {
  id: 'verso',
  displayName: 'Verso',
  manufacturer: 'KR Sabers',
  status: 'preview-only',
  note: NOTES_ONLY,
  supportsModulation: false,
};

export const BOARD_PROFILES: readonly BoardProfile[] = Object.freeze([
  PROFFIE_V3_9,
  PROFFIE_V2_2,
  GOLDEN_HARVEST_V3,
  CFX,
  XENOPIXEL,
  VERSO,
]);

const BOARD_INDEX: ReadonlyMap<string, BoardProfile> = new Map(
  BOARD_PROFILES.map((b) => [b.id, b]),
);

/** Default board for new blades: the only kind that has been tried. */
export const DEFAULT_BOARD_ID: BoardProfile['id'] = PROFFIE_V3_9.id;

export function getBoardProfile(id: string): BoardProfile | undefined {
  return BOARD_INDEX.get(id);
}

export function canBoardModulate(id: string): boolean {
  return BOARD_INDEX.get(id)?.supportsModulation ?? false;
}

/** Whether a slider can take a route on this board. */
export function isParameterModulatableOnBoard(boardId: string, paramPath: string): boolean {
  return canBoardModulate(boardId) && isParameterModulatable(paramPath);
}
