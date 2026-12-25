// The presets that go on a saber: one list, the same wherever it shows.

import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import type { BladeConfig } from '@kyberstation/engine';
import { activeCard } from '@/lib/activeCard';
import { sameDesign } from '@/lib/addToQueue';
import { sanitizeFontName } from '@/lib/fontNames';
import type { SpokenName } from '@/lib/spokenNames';
import { didProfilesPersist, useSaberProfileStore, type CardConfig, type CardPresetEntry } from '@/stores/saberProfileStore';

const NONE: CardPresetEntry[] = [];

function activeList() {
  const saber = useSaberProfileStore.getState().getActiveProfile();
  const card = saber && activeCard(saber);
  return saber && card ? { saber, card } : null;
}

const never = () => () => {};

/** The list of the saber in use. */
export function useSaberList(): { saberName: string | undefined; boardType: string | undefined; entries: CardPresetEntry[]; sayNames: boolean } {
  const stored = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  // The page as it is sent knows no sabers, and the first picture has to match it.
  const here = useSyncExternalStore(never, () => true, () => false);
  const saber = here ? stored : undefined;
  const card = saber && activeCard(saber);
  return { saberName: saber?.name, boardType: saber?.boardType, entries: card?.entries ?? NONE, sayNames: card?.sayNames === true };
}

// ─── Changes, and taking the last one back ───

interface Change {
  /** What was done, such as: Took "Sting" off the list. */
  says: string;
  saberId: string;
  cardId: string;
  before: CardPresetEntry[];
  after: CardPresetEntry[];
}

export const useLastListChange = create<{ change: Change | null }>(() => ({ change: null }));

function change(says: string | null, next: (entries: CardPresetEntry[]) => CardPresetEntry[]): void {
  const list = activeList();
  if (!list) return;
  const { saber, card } = list;
  useSaberProfileStore.getState().setCardEntries(saber.id, card.id, next(card.entries));
  const after = activeList()!.card.entries;
  useLastListChange.setState({ change: says === null ? null : { says, saberId: saber.id, cardId: card.id, before: card.entries, after } });
}

/** What Undo would take back. Nothing once the list has changed in another way. */
export function useUndoableChange(): Change | null {
  const last = useLastListChange((s) => s.change);
  const { entries } = useSaberList();
  return last?.after === entries ? last : null;
}

export function undoListChange(): void {
  const last = useLastListChange.getState().change;
  if (!last) return;
  useSaberProfileStore.getState().setCardEntries(last.saberId, last.cardId, last.before);
  useLastListChange.setState({ change: null });
}

const names = (gone: CardPresetEntry[]) => (gone.length === 1 ? `"${gone[0].presetName}"` : `${gone.length} presets`);

export function takeOff(ids: ReadonlySet<string>): void {
  const gone = (activeList()?.card.entries ?? NONE).filter((e) => ids.has(e.id));
  if (gone.length > 0) change(`Took ${names(gone)} off the list`, (entries) => entries.filter((e) => !ids.has(e.id)));
}

export function movePreset(from: number, to: number): void {
  change(null, (entries) => {
    const next = [...entries];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
}

export function renamePreset(id: string, presetName: string): void {
  const name = presetName.trim().slice(0, 100);
  if (name) change(null, (entries) => entries.map((e) => (e.id === id ? { ...e, presetName: name } : e)));
}

export function setPresetSounds(id: string, folder: string): void {
  if (folder.trim()) change(null, (entries) => entries.map((e) => (e.id === id ? { ...e, fontName: sanitizeFontName(folder) } : e)));
}

/** Gives each preset a folder that is on the card, under exactly the name it has there. */
export function setSoundsOnCard(folders: ReadonlyMap<string, string>): void {
  change(null, (entries) => entries.map((e) => (folders.has(e.id) ? { ...e, fontName: folders.get(e.id)! } : e)));
}

/** Puts the design as it is now in the place of the one on the list. */
export function updatePreset(id: string, config: BladeConfig): void {
  const old = activeList()?.card.entries.find((e) => e.id === id);
  if (old) change(`Changed "${old.presetName}" on the list`, (entries) => entries.map((e) => (e.id === id ? { ...e, config, source: { type: 'inline' } } : e)));
}

// ─── Spoken names ───

/** Whether the saber says the names. The recordings stay when it is turned off. */
export function setSayNames(on: boolean): void {
  const list = activeList();
  if (list) useSaberProfileStore.getState().setSayNames(list.saber.id, list.card.id, on);
}

/** Only `lib/nameRecordings.ts` gives one: the recording has to be kept first. */
export function setSpokenName(id: string, spokenName: SpokenName | undefined): void {
  const old = activeList()?.card.entries.find((e) => e.id === id);
  if (!old) return;
  const says = !old.spokenName ? null : spokenName ? `Replaced the recording for "${old.presetName}"` : `Removed the recording for "${old.presetName}"`;
  change(says, (entries) => entries.map((e) => (e.id === id ? { ...e, spokenName } : e)));
}

// ─── The open design ───

/**
 * Where a design is on a list: `same` when it is there as it looks now, and not
 * when only an older one of that name is.
 */
export function onList<T extends { presetName: string; config: BladeConfig }>(entries: readonly T[], config: BladeConfig): { entry: T; same: boolean } | null {
  const same = entries.find((e) => sameDesign(e.config, config));
  if (same) return { entry: same, same: true };
  const older = config.name ? entries.find((e) => e.presetName === config.name) : undefined;
  return older ? { entry: older, same: false } : null;
}

// ─── The list of older versions ───

const OLD_LIST = 'kyberstation-preset-list';

/**
 * Up to 0.24 the Export page had a list of its own, next to the one of the
 * saber. It becomes the saber's list, or its second one when the saber has one.
 */
export function adoptOldList(): void {
  let old: CardPresetEntry[];
  try {
    const stored = JSON.parse(localStorage.getItem(OLD_LIST) ?? 'null') as { entries?: unknown } | null;
    if (!stored) return;
    old = (Array.isArray(stored.entries) ? stored.entries : [])
      .filter((e) => e && typeof e.presetName === 'string' && e.config && typeof e.config === 'object')
      .map((e, order) => ({ id: String(e.id), order, presetName: e.presetName, fontName: e.fontName || sanitizeFontName(e.presetName), source: { type: 'inline' }, config: e.config }));
  } catch {
    return;
  }
  const store = useSaberProfileStore.getState();
  if (old.length > 0) {
    const saber = store.getActiveProfile() ?? store.createProfile('My Saber');
    const has = (card: CardConfig) => card.entries.some((e) => e.id === old[0].id);
    if (!saber.cardConfigs.some(has)) {
      const card = activeCard(saber);
      store.setCardEntries(saber.id, card?.entries.length === 0 ? card.id : store.addCardConfig(saber.id, 'Older list'), old);
    }
    if (!didProfilesPersist()) return;
  }
  try {
    localStorage.removeItem(OLD_LIST);
  } catch {
    // It is looked at again next time, and found on the saber.
  }
}
