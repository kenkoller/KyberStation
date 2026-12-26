// Taking a saber off your list of sabers, and bringing it back.

import { create } from 'zustand';
import { toastManager } from '@/lib/toastManager';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';

interface Removed {
  saber: SaberProfile;
  /** Its place on the list. */
  at: number;
  wasInUse: boolean;
}

/** Sabers that can still come back. The recordings of their names are kept until they can't. */
export const useRemovedSabers = create<{ removed: readonly Removed[] }>(() => ({ removed: [] }));

/** How long Undo is there, in milliseconds. */
export const UNDO_FOR = 12_000;

/** The presets on all its lists. */
export const presetsOn = (saber: SaberProfile): number => (saber.cardConfigs ?? []).reduce((n, card) => n + card.entries.length, 0);

const forget = (id: string) =>
  useRemovedSabers.setState((s) => ({ removed: s.removed.filter((r) => r.saber.id !== id) }));

export function removeSaber(id: string): void {
  const { profiles, activeProfileId, deleteProfile } = useSaberProfileStore.getState();
  const at = profiles.findIndex((p) => p.id === id);
  const saber = profiles[at];
  if (!saber) return;
  // First, or its recordings would be cleared out.
  useRemovedSabers.setState((s) => ({ removed: [...s.removed, { saber, at, wasInUse: activeProfileId === id }] }));
  deleteProfile(id);
  toastManager.addToast('success', `Removed “${saber.name}”`, UNDO_FOR, { label: 'Undo', run: () => bringBackSaber(id) });
  setTimeout(() => forget(id), UNDO_FOR);
}

export function bringBackSaber(id: string): void {
  const found = useRemovedSabers.getState().removed.find((r) => r.saber.id === id);
  if (!found) return;
  useSaberProfileStore.getState().putBackProfile(found.saber, found.at, found.wasInUse);
  forget(id);
}
