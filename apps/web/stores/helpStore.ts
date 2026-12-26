import { create } from 'zustand';

const HINTED = 'kyberstation-help-hint';

function readHinted(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem(HINTED) === 'yes';
  } catch {
    return false;
  }
}

interface HelpStore {
  /** Pressing something explains it instead of using it. Off again after a reload, so nobody comes back to buttons that seem broken. */
  on: boolean;
  setOn: (on: boolean) => void;
  /** They know that Help exists, so nobody has to tell them again. */
  hinted: boolean;
  setHinted: () => void;
}

export const useHelpStore = create<HelpStore>((set, get) => ({
  on: false,
  setOn: (on) => {
    set({ on });
    if (on) get().setHinted();
  },
  hinted: readHinted(),
  setHinted: () => {
    set({ hinted: true });
    try {
      localStorage.setItem(HINTED, 'yes');
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  },
}));
