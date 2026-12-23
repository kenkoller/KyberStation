import { create } from 'zustand';
import { reportSaveFailure } from '@/lib/persistFailure';

export const FAVORITES_KEY = 'kyberstation-favorites';

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]');
    return Array.isArray(saved) ? [...new Set(saved.filter((id): id is string => typeof id === 'string'))] : [];
  } catch {
    return [];
  }
}

interface FavoritesStore {
  /** Library preset ids, newest first. */
  ids: string[];
  /** Read the browser's copy. Call once the page has loaded. */
  load: () => void;
  toggle: (id: string) => void;
}

export const useFavoritesStore = create<FavoritesStore>((set, get) => ({
  ids: [],
  load: () => set({ ids: read() }),
  toggle: (id) => {
    const { ids } = get();
    const next = ids.includes(id) ? ids.filter((other) => other !== id) : [id, ...ids];
    set({ ids: next });
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    } catch {
      reportSaveFailure('your favorites');
    }
  },
}));
