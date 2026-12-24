// A saber's board is chosen in one place and its chassis in another, so the
// two can contradict each other: "Proffie V2" with a chassis that has a V3.
// Its config.h would be for the chassis's board and not run on the other one.

import { byId } from '@kyberstation/hardware-profiles';

export type ProffieVersion = 'V2' | 'V3';

export interface BoardClash {
  /** The board the saber is down as. */
  board: string;
  /** What the chosen chassis is called, and the Proffieboard in it. */
  chassis: string;
  version: ProffieVersion;
  text: string;
}

const PROFFIE = /^Proffie\b/;
const VERSIONS: Readonly<Record<string, ProffieVersion>> = { 'Proffie V2': 'V2', 'Proffie V3': 'V3' };

export const boardLabel = (version: ProffieVersion) => `Proffie ${version}`;

/** The Proffieboard a chassis has, or null for a chassis we have no profile of. */
export function chassisBoard(chassisId: string | null | undefined): ProffieVersion | null {
  const hardware = chassisId ? byId(chassisId) : undefined;
  if (!hardware) return null;
  return hardware.boardId === 'proffieboard-v2' ? 'V2' : 'V3';
}

/** The Proffieboard a config.h is for. */
export function configBoard(configText: string): ProffieVersion | null {
  const found = /^[ \t]*#include[ \t]+"proffieboard_v([23])_/m.exec(configText);
  return found ? (`V${found[1]}` as ProffieVersion) : null;
}

/** Null when board and chassis fit, or when it can't be told: a clone can be either. */
export function boardClash(board: string | null | undefined, chassisId: string | null | undefined): BoardClash | null {
  const version = chassisBoard(chassisId);
  if (!version || !board) return null;
  const isProffie = PROFFIE.test(board);
  if (isProffie && (VERSIONS[board] ?? version) === version) return null;
  const { vendor, model } = byId(chassisId!)!;
  const chassis = `${vendor} ${model}`;
  return {
    board, chassis, version,
    text:
      `This saber is down as a ${board}, but the ${chassis} has a Proffieboard ${version}. ` +
      'Software for one does not run on the other. Look at the board in the hilt, or ask your shop.' +
      (board === 'Proffie V2' ? ' For a V2, paste the config.h your shop gave you: choose “Another saber” in the list.' : ''),
  };
}
