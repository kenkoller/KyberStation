import { readStoredBoardId, writeStoredBoardId } from '@/hooks/useBoardProfile';
import { BOARD_NAMES, boardIdFor } from '@/lib/saberBoard';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';

export type SaberParts = Partial<Pick<SaberProfile, 'blade' | 'bladeLeds' | 'layout' | 'crystal' | 'battery'>>;

/** Change the saber in use. Without one, make it, so that nothing the owner tells us gets lost. */
export function changeSaber(parts: SaberParts): SaberProfile {
  const store = useSaberProfileStore.getState();
  let saber = store.getActiveProfile();
  if (!saber) {
    saber = store.createProfile('My saber', '', BOARD_NAMES[readStoredBoardId()] ?? 'Proffie V3');
    store.switchProfile(saber.id);
  }
  store.updateProfile(saber.id, parts);
  return useSaberProfileStore.getState().getActiveProfile()!;
}

/** A choice in the board picker. The saber in use remembers it. */
export function pickBoard(id: string): void {
  writeStoredBoardId(id);
  const { getActiveProfile, updateProfile } = useSaberProfileStore.getState();
  const saber = getActiveProfile();
  // "Proffie Clone" says more than the picker's V3 does.
  if (saber && BOARD_NAMES[id] && boardIdFor(saber.boardType) !== id) updateProfile(saber.id, { boardType: BOARD_NAMES[id] });
}
