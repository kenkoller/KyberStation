import { create } from 'zustand';

const ON = 'kyberstation-help';
const HINTED = 'kyberstation-help-hint';

function read(storage: () => Storage, key: string): boolean {
  try {
    return typeof window !== 'undefined' && storage().getItem(key) === 'yes';
  } catch {
    return false;
  }
}

function write(storage: () => Storage, key: string, yes: boolean): void {
  try {
    storage().setItem(key, yes ? 'yes' : 'no');
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
}

interface HelpStore {
  /** Pressing something explains it instead of using it. Kept for this visit only. */
  on: boolean;
  setOn: (on: boolean) => void;
  /** They know that Help exists, so nobody has to tell them again. */
  hinted: boolean;
  setHinted: () => void;
}

export const useHelpStore = create<HelpStore>((set, get) => ({
  on: read(() => sessionStorage, ON),
  setOn: (on) => {
    set({ on });
    write(() => sessionStorage, ON, on);
    if (on) get().setHinted();
  },
  hinted: read(() => localStorage, HINTED),
  setHinted: () => {
    set({ hinted: true });
    write(() => localStorage, HINTED, true);
  },
}));
