// Which part of "Put it on my saber" is open in Advanced. Kept outside the
// page, because the button in the header opens it from anywhere.

import { create } from 'zustand';
import type { OutputStepId } from '@/components/editor/output/outputCatalog';
import { mayDropDeck } from '@/lib/unsavedDeck';
import type { BoardId } from '@/lib/zipExporter';
import { useUIStore } from './uiStore';

interface SaberPageStore {
  part: OutputStepId;
  /** The kind of saber the SD card page starts on. */
  board?: BoardId;
  /** Counts up each time something opens a part, for phones, which show the list or the part. */
  opened: number;
  open: (part: OutputStepId, board?: BoardId) => void;
}

export const useSaberPageStore = create<SaberPageStore>((set) => ({
  part: 'start',
  opened: 0,
  open: (part, board) => {
    if (mayDropDeck()) set((s) => ({ part, board, opened: s.opened + 1 }));
  },
}));

/** Advanced goes to the page, at the steps for the saber or at another part of it. */
export function openSaberPage(part: OutputStepId = 'start', board?: BoardId): void {
  useSaberPageStore.getState().open(part, board);
  useUIStore.getState().setActiveSection('output');
}
