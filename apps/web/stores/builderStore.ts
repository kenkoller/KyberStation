// The boards we can make software for. The pages that put a design on a saber
// show another way for a saber with another board.

import { useEffect } from 'react';
import { create } from 'zustand';
import type { ProffieVersion } from '@/lib/boardMatch';
import { boardsWeBuildFor } from '@/lib/install/builder';

export const useBuilderStore = create<{ boards: readonly ProffieVersion[] }>(() => ({ boards: [] }));

let asked = false;

/** Whether we can make software for a saber with this board. See `softwareBoard` in lib/saberPaths.ts. */
export function useBuilder(board: ProffieVersion | null): boolean {
  const boards = useBuilderStore((s) => s.boards);
  useEffect(() => {
    if (asked) return;
    asked = true;
    void boardsWeBuildFor().then((found) => {
      if (found.length > 0) useBuilderStore.setState({ boards: found });
      // The connection may only be gone for a moment: the next page asks again.
      else asked = false;
    });
  }, []);
  return board !== null && boards.includes(board);
}
