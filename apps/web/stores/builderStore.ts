// The boards we can make software for. The pages that put a design on a saber
// show another way for a saber with another board.

import { useEffect } from 'react';
import { create } from 'zustand';
import type { ProffieVersion } from '@/lib/boardMatch';
import { boardsWeBuildFor } from '@/lib/install/builder';

export const useBuilderStore = create<{ boards: readonly ProffieVersion[] }>(() => ({ boards: [] }));

/** How long to wait when nothing answers, in milliseconds. After that, the next page that needs it asks. */
export const ASK_AGAIN = [2_000, 8_000, 30_000];

let asking = false;

/** The connection may only be gone for a moment, and without an answer the one button isn't there. */
async function ask(): Promise<void> {
  if (asking || useBuilderStore.getState().boards.length > 0) return;
  asking = true;
  for (let i = 0; ; i++) {
    const found = await boardsWeBuildFor();
    if (found.length > 0) useBuilderStore.setState({ boards: found });
    if (found.length > 0 || i >= ASK_AGAIN.length) break;
    await new Promise((done) => setTimeout(done, ASK_AGAIN[i]));
  }
  asking = false;
}

/** Whether we can make software for a saber with this board. See `softwareBoard` in lib/saberPaths.ts. */
export function useBuilder(board: ProffieVersion | null): boolean {
  const boards = useBuilderStore((s) => s.boards);
  useEffect(() => void ask(), [boards]);
  return board !== null && boards.includes(board);
}
