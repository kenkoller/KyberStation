// The board the pages show, and the one a saved saber is down as. A saber's
// board has more names (clones, versions) than the board picker has choices.

import { readStoredBoardId, writeStoredBoardId } from '@/hooks/useBoardProfile';

/** What each choice in the board picker is called in a saved saber. */
export const BOARD_NAMES: Readonly<Record<string, string>> = {
  'proffie-v3.9': 'Proffie V3',
  'proffie-v2.2': 'Proffie V2',
  'golden-harvest-v3': 'GH V3',
  cfx: 'CFX',
  xenopixel: 'Xenopixel V3',
  verso: 'Verso',
};

/** The choice in the board picker for a saber's board, or null for a board it doesn't have. */
export function boardIdFor(boardType: string): string | null {
  const exact = Object.keys(BOARD_NAMES).find((id) => BOARD_NAMES[id] === boardType);
  if (exact) return exact;
  if (/^Proffie\b/.test(boardType)) return 'proffie-v3.9';
  if (/^(GH|Golden)\b/.test(boardType)) return 'golden-harvest-v3';
  return /^Xenopixel\b/.test(boardType) ? 'xenopixel' : null;
}

/** Shows the board of the saber now in use. */
export function showBoardOf(saber: { boardType: string } | undefined): void {
  const id = saber && boardIdFor(saber.boardType);
  if (id && id !== readStoredBoardId()) writeStoredBoardId(id);
}
