import { create } from 'zustand';
import { checkCode, finishedCode, type CodeProblem } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { LIVE_CODE, designCode } from '@/lib/liveCode';
import { getPresetLoadCount, useBladeStore } from './bladeStore';

// The text being typed. It becomes part of the design as soon as it is right,
// so half-finished code never reaches the blade, a saved design or an export.

type CodeFields = Pick<BladeConfig, 'importedRawCode' | 'importedAt' | 'importedSource' | 'altPhaseColors' | 'detectedEffectIds'>;

interface LiveCodeStore {
  /** What was typed, and the design code it was typed over. Null: show the design's code. */
  draft: { text: string; over: string } | null;
  /** Names ProffieOS doesn't have that the person said are their own templates. */
  ownNames: string[];
  /** The code that was set aside when the controls took over. */
  setAside: { fields: CodeFields; design: number } | null;

  type: (text: string) => void;
  /** Give the draft to the design if it is right. Says whether the design now has it. */
  apply: () => boolean;
  discard: () => void;
  allowName: (name: string) => void;
  useControls: () => void;
  useCodeAgain: () => void;
}

/** The problems that keep code from the blade. */
export function openProblems(problems: readonly CodeProblem[], code: string, ownNames: readonly string[]): CodeProblem[] {
  return problems.filter((p) => !(p.unknownName && ownNames.includes(code.slice(p.start, p.end))));
}

/** What the editor shows for this design. */
export function editorText(draft: LiveCodeStore['draft'], designText: string): string {
  return draft && draft.over === designText ? draft.text : designText;
}

export const useLiveCodeStore = create<LiveCodeStore>((set, get) => ({
  draft: null,
  ownNames: [],
  setAside: null,

  type: (text) => {
    const over = designCode(useBladeStore.getState().config);
    set({ draft: text === over ? null : { text, over } });
  },

  apply: () => {
    const { draft, ownNames } = get();
    const { config, updateConfig } = useBladeStore.getState();
    if (!draft) return true;
    if (draft.over !== designCode(config)) {
      set({ draft: null });
      return false;
    }
    const { root, problems } = checkCode(draft.text);
    if (!root || openProblems(problems, draft.text, ownNames).length > 0) return false;
    const code = finishedCode(draft.text, root);
    if (code !== config.importedRawCode) {
      const from = config.importedRawCode ? config.importedSource : LIVE_CODE;
      updateConfig({
        importedRawCode: code,
        importedAt: config.importedAt ?? Date.now(),
        importedSource: !from || from.endsWith(LIVE_CODE) ? from ?? LIVE_CODE : `${from}, edited in ${LIVE_CODE}`,
      });
    }
    // Keep the text as typed: the code may have gained a StylePtr around it.
    set({ draft: draft.text === code ? null : { text: draft.text, over: code } });
    return true;
  },

  discard: () => set({ draft: null }),
  allowName: (name) => set((s) => ({ ownNames: [...s.ownNames.filter((n) => n !== name), name] })),

  useControls: () => {
    const { config, convertImportToNative } = useBladeStore.getState();
    const { importedRawCode, importedAt, importedSource, altPhaseColors, detectedEffectIds } = config;
    if (importedRawCode) {
      set({
        setAside: {
          fields: { importedRawCode, importedAt, importedSource, altPhaseColors, detectedEffectIds },
          design: getPresetLoadCount(),
        },
      });
    }
    convertImportToNative();
    set({ draft: null });
  },

  useCodeAgain: () => {
    const { setAside } = get();
    if (!setAside || setAside.design !== getPresetLoadCount()) return;
    const fields = Object.fromEntries(Object.entries(setAside.fields).filter(([, value]) => value !== undefined));
    useBladeStore.getState().updateConfig(fields);
    set({ draft: null, setAside: null });
  },
}));
