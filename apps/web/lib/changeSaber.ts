import { readStoredBoardId } from '@/hooks/useBoardProfile';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';

/** What a board in the board picker is called in a saved saber. */
const BOARD_NAMES: Readonly<Record<string, string>> = { 'proffie-v2.2': 'Proffie V2', xenopixel: 'Xenopixel V3', cfx: 'CFX' };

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
