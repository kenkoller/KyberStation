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
  open: (part: OutputStepId, board?: BoardId) => void;
}

export const useSaberPageStore = create<SaberPageStore>((set) => ({
  part: 'start',
  open: (part, board) => {
    if (mayDropDeck()) set({ part, board });
  },
}));

/** Advanced goes to the page, at the steps for the saber or at another part of it. */
export function openSaberPage(part: OutputStepId = 'start', board?: BoardId): void {
  useSaberPageStore.getState().open(part, board);
  useUIStore.getState().setActiveSection('output');
}
