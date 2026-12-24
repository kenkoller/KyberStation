import { create } from 'zustand';

const KEY = 'kyberstation-ticker';

function load(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

/** The strip of scrolling Aurebesh at the bottom of the screen. Off by default. */
export const useTickerStore = create<{ on: boolean; setOn: (on: boolean) => void }>((set) => ({
  on: typeof window === 'undefined' ? false : load(),
  setOn: (on) => {
    set({ on });
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  },
}));
