import { create } from 'zustand';

export type EditorLevel = 'simple' | 'advanced';

const KEY = 'kyberstation-editor-level';
/** Left behind by versions that had only the advanced editor. */
const OLD_VISITOR_KEYS = ['kyberstation-splash-seen', 'kyberstation-onboarding-complete'];

/** New visitors start in Simple; people who used the older editor keep it. */
export function savedEditorLevel(): EditorLevel {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'simple' || saved === 'advanced') return saved;
    return OLD_VISITOR_KEYS.some((k) => localStorage.getItem(k) !== null) ? 'advanced' : 'simple';
  } catch {
    return 'simple';
  }
}

interface EditorLevelState {
  level: EditorLevel;
  /** `remember: false` changes this visit only. */
  setLevel: (level: EditorLevel, options?: { remember?: boolean }) => void;
}

/** Which editor is open. Both edit the same design. */
export const useEditorLevelStore = create<EditorLevelState>((set) => ({
  level: typeof window === 'undefined' ? 'simple' : savedEditorLevel(),
  setLevel: (level, { remember = true } = {}) => {
    set({ level });
    if (!remember) return;
    try {
      localStorage.setItem(KEY, level);
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  },
}));
