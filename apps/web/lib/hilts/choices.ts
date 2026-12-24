import { useMemo } from 'react';
import { HILT_STYLES, SVG_HILT_STYLE_TO_ASSEMBLY, USUAL_SABER } from '@/lib/blade/previewSaber';
import { useOwnHiltStore, type OwnHilt } from '@/stores/ownHiltStore';
import { allAssemblies, getAssembly } from './assemblies';
import type { HiltAssembly, HiltKind } from './types';

// Which hilt the saber in the preview has. Its id (`PreviewSaber.hilt`) is one
// of the first hilts' own ids, a built-in hilt's id, or `mine-…`.

const KINDS: ReadonlyArray<{ kind: HiltKind; label: string }> = [
  { kind: 'straight', label: 'Straight' },
  { kind: 'curved', label: 'Curved' },
  { kind: 'short', label: 'Short' },
  { kind: 'guard', label: 'With a crossguard' },
  { kind: 'staff', label: 'Staff' },
];

export interface HiltChoice { id: string; label: string }
export interface HiltGroup { label: string; hilts: HiltChoice[] }

const idFor = (assembly: HiltAssembly) =>
  HILT_STYLES.find((s) => SVG_HILT_STYLE_TO_ASSEMBLY[s.id] === assembly.id)?.id ?? assembly.id;

const BUILT_IN: HiltGroup[] = KINDS.map(({ kind, label }) => ({
  label,
  hilts: allAssemblies().filter((a) => a.kind === kind).map((a) => ({ id: idFor(a), label: a.displayName })),
}));

const builtIn = (id: string) => getAssembly(SVG_HILT_STYLE_TO_ASSEMBLY[id] ?? id);
const pick = (id: string, own: OwnHilt[]): HiltAssembly | OwnHilt =>
  own.find((h) => h.id === id) ?? builtIn(id) ?? builtIn(USUAL_SABER.hilt)!;

/** The hilt to draw: pass it to HiltRenderer as `assembly`. An id that is gone gives the usual hilt. */
export const resolveHilt = (id: string): HiltAssembly | OwnHilt => pick(id, useOwnHiltStore.getState().hilts);

/** `resolveHilt` for a component: follows the hilt while the user changes it. */
export const useHilt = (id: string): HiltAssembly | OwnHilt => useOwnHiltStore((s) => pick(id, s.hilts));

/** The id itself, or the usual one when that hilt is gone. For marking the choice in a picker. */
export const useHiltId = (id: string): string =>
  useOwnHiltStore((s) => (s.hilts.some((h) => h.id === id) || builtIn(id) ? id : USUAL_SABER.hilt));

/** Every hilt there is, in groups for a picker. The user's own come first. */
export function useHiltChoices(): HiltGroup[] {
  const own = useOwnHiltStore((s) => s.hilts);
  return useMemo(() => {
    const mine = own.map((h) => ({ id: h.id, label: h.displayName }));
    return mine.length > 0 ? [{ label: 'Your hilts', hilts: mine }, ...BUILT_IN] : BUILT_IN;
  }, [own]);
}
