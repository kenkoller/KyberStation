import { create } from 'zustand';
import { DEFAULT_BLADE_LOOK, type BladeLook } from '@/lib/blade/light';

const KEY = 'kyberstation-blade-look';

function load(): BladeLook {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'eye' || saved === 'camera' ? saved : DEFAULT_BLADE_LOOK;
  } catch {
    return DEFAULT_BLADE_LOOK;
  }
}

interface BladeLookState {
  look: BladeLook;
  setLook: (look: BladeLook) => void;
}

/** How blades are drawn everywhere in the app. It never changes an export. */
export const useBladeLookStore = create<BladeLookState>((set) => ({
  look: typeof window === 'undefined' ? DEFAULT_BLADE_LOOK : load(),
  setLook: (look) => {
    set({ look });
    try {
      localStorage.setItem(KEY, look);
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  },
}));
