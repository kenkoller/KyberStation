// ─── The blades of the saber in use, and the one being edited ───
//
// packages/codegen/src/bladeLooks.ts holds the looks; this says which blades
// there are to pick from and what they are called. `useBladeStore`'s design is
// that of the edited blade. What is saved, shared, exported or pictured is
// `theWholeDesign()`, with the main blade's look on top.

import { useMemo } from 'react';
import { editBlade, editedBlade, wholeDesign, withLook } from '@kyberstation/codegen';
import { separateBlades, wiringOf } from '@kyberstation/hardware-profiles';
import type { BladeConfig } from '@kyberstation/engine';
import { readStoredBoardId, useBoardProfile } from '@/hooks/useBoardProfile';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { wiringProfile } from './saberSetup';

type Saber = Pick<SaberProfile, 'hardwareProfileId' | 'layout'> | null | undefined;

export interface BladeChoice {
  /** The blades that can look different, the main one first. Empty when there is nothing to pick. */
  names: string[];
  /** Why the saber's other blades can't have looks of their own. */
  why?: string;
}

/** Which blades of this saber can have a look of their own. */
export function bladesOf(saber: Saber, boardId: string): BladeChoice {
  const layout = saber?.layout;
  if (layout?.shape !== 'staff' && layout?.shape !== 'crossguard') return { names: [] };
  const staff = layout.shape === 'staff';
  if (!boardId.startsWith('proffie')) return { names: [], why: 'Files for this board describe one blade, so the others can’t have a look of their own.' };
  if (!wiringProfile(saber)) return { names: [], why: 'Your pasted config.h decides what the other blades show.' };
  if (wiringOf(layout) === 'copies') {
    return {
      names: [],
      why: staff
        ? 'The second blade is soldered to the main blade’s data wire, so it can only repeat the main blade.'
        : 'The side blades are soldered to the main blade’s data wire, so they can only repeat the main blade.',
    };
  }
  const others = staff ? ['Second blade'] : separateBlades(layout) === 1 ? ['Side blades'] : ['Side blade 1', 'Side blade 2'];
  return { names: ['Main blade', ...others] };
}

const inUse = (): BladeChoice => bladesOf(useSaberProfileStore.getState().getActiveProfile(), readStoredBoardId());

/** How many blades besides the main one can have a look. */
export const otherBladeCount = (): number => Math.max(0, inUse().names.length - 1);

/** The blades of the saber in use, and which of them is being edited. */
export function useBlades(): BladeChoice & { edited: number; count: number } {
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const edited = useBladeStore((s) => editedBlade(s.config));
  const { boardId } = useBoardProfile();
  const choice = bladesOf(saber, boardId);
  return { ...choice, edited, count: Math.max(0, choice.names.length - 1) };
}

/** The open design with the main blade's look on top, whichever blade is being edited. */
export const theWholeDesign = () => wholeDesign(useBladeStore.getState().config);
export const useWholeDesign = () => useBladeStore((s) => wholeDesign(s.config));

/** Only the blade being edited, for previews and lists that belong to its page. */
export const useEditedBlade = (): BladeConfig => {
  const config = useBladeStore((s) => s.config);
  return useMemo(() => ({ ...config, otherBlades: undefined }), [config]);
};

/** The controls change this blade from now on. */
export function goToBlade(blade: number): void {
  const { config, setConfig } = useBladeStore.getState();
  if (blade !== editedBlade(config)) setConfig(editBlade(config, blade, otherBladeCount()));
}

/** Back to the main blade when the saber doesn't have the one that is being edited. */
export const onBladesThereAre = (config: BladeConfig): BladeConfig =>
  (editedBlade(config) > otherBladeCount() ? wholeDesign(config) : config);

/** Another look for the blade being edited. The other blades keep looks of their own. */
export function onThisBlade(look: BladeConfig, open: BladeConfig = useBladeStore.getState().config): BladeConfig {
  const blade = editedBlade(open);
  if (blade > 0) return withLook(open, blade, otherBladeCount(), look);
  const { otherBlades } = open;
  return otherBlades?.own && !look.otherBlades && otherBladeCount() > 0 ? { ...look, otherBlades } : look;
}
