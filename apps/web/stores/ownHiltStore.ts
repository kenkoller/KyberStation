import { create } from 'zustand';
import { OWN_HILT } from '@/lib/blade/previewSaber';
import { readHiltDesign, surpriseHilt } from '@/lib/hilts/build';
import type { HiltDesign } from '@/lib/hilts/types';
import { reportSaveFailure } from '@/lib/persistFailure';

// The hilts the user built. They are kept in this browser, and go along in the
// file when a saber that uses one is exported.

export interface OwnHilt extends HiltDesign {
  /** `mine-…`, so it can stand wherever a built-in hilt's id can. */
  id: string;
  displayName: string;
}

const KEY = 'kyberstation-own-hilts';
export const MAX_NAME = 60;
const STEPS = 60;
/** Changes of one slider within this time are undone together. */
const ONE_STEP_MS = 1000;

interface OwnHiltStore {
  hilts: OwnHilt[];
  /** Earlier and undone versions of each hilt. Gone after a reload. */
  past: Record<string, HiltDesign[]>;
  future: Record<string, HiltDesign[]>;
  /** Saves a copy of any hilt as one of the user's own, and returns its id. */
  add: (design: HiltDesign, name: string) => string;
  /** `step` names what is being dragged, so one drag is one step to undo. */
  change: (id: string, change: Partial<HiltDesign>, step?: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  undo: (id: string) => void;
  redo: (id: string) => void;
  /** Takes in the hilt from a saber's file. Null when it isn't one. */
  bring: (saved: unknown) => string | null;
}

function readOwnHilt(saved: unknown): OwnHilt | null {
  const design = readHiltDesign(saved);
  const { id, displayName } = (saved ?? {}) as Partial<OwnHilt>;
  if (!design || typeof id !== 'string' || !/^mine-[\w-]{1,64}$/.test(id)) return null;
  return { id, displayName: nameFrom(displayName), ...design };
}

const nameFrom = (name: unknown) => (typeof name === 'string' && name.trim().slice(0, MAX_NAME)) || 'My hilt';

function load(): OwnHilt[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.flatMap((h) => readOwnHilt(h) ?? []) : [];
  } catch {
    return [];
  }
}

function save(hilts: OwnHilt[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(hilts));
  } catch {
    reportSaveFailure('your hilts');
  }
}

/** The name, with a number behind it when it is taken. */
function freeName(hilts: OwnHilt[], wanted: string): string {
  const name = nameFrom(wanted);
  const taken = new Set(hilts.map((h) => h.displayName));
  if (!taken.has(name)) return name;
  const start = name.replace(/ \d+$/, '').slice(0, MAX_NAME - 4);
  for (let i = 2; ; i++) if (!taken.has(`${start} ${i}`)) return `${start} ${i}`;
}

const designOf = ({ id: _id, displayName: _name, ...design }: OwnHilt): HiltDesign => design;
const same = (a: OwnHilt, b: OwnHilt) => JSON.stringify(designOf(a)) === JSON.stringify(designOf(b));

let last = { id: '', step: '', at: 0 };

export const useOwnHiltStore = create<OwnHiltStore>((set, get) => {
  const keep = (hilts: OwnHilt[], more: Partial<OwnHiltStore> = {}) => {
    set({ hilts, ...more });
    save(hilts);
  };
  const find = (id: string) => get().hilts.find((h) => h.id === id);
  const put = (hilt: OwnHilt) => get().hilts.map((h) => (h.id === hilt.id ? hilt : h));

  /** One step back or forward: the top of `from` becomes the hilt, the hilt goes on `to`. */
  const step = (id: string, from: 'past' | 'future', to: 'past' | 'future') => {
    const hilt = find(id);
    const design = get()[from][id]?.at(-1);
    if (!hilt || !design) return;
    last = { id: '', step: '', at: 0 };
    keep(put({ id, displayName: hilt.displayName, ...design }), {
      [from]: { ...get()[from], [id]: get()[from][id]!.slice(0, -1) },
      [to]: { ...get()[to], [id]: [...(get()[to][id] ?? []), designOf(hilt)] },
    });
  };

  return {
    hilts: load(),
    past: {},
    future: {},

    add: (design, name) => {
      const id = `${OWN_HILT}${crypto.randomUUID()}`;
      const { hilts } = get();
      keep([...hilts, { id, displayName: freeName(hilts, name), ...(readHiltDesign(design) ?? surpriseHilt()) }]);
      return id;
    },

    change: (id, change, stepName = '') => {
      const hilt = find(id);
      const design = hilt && readHiltDesign({ ...hilt, ...change });
      if (!design) return;
      const now = Date.now();
      const goesOn = stepName !== '' && last.id === id && last.step === stepName && now - last.at < ONE_STEP_MS;
      last = { id, step: stepName, at: now };
      const past = get().past[id] ?? [];
      keep(put({ id, displayName: hilt.displayName, ...design }), {
        past: goesOn ? get().past : { ...get().past, [id]: [...past, designOf(hilt)].slice(-STEPS) },
        future: { ...get().future, [id]: [] },
      });
    },

    rename: (id, name) => {
      const hilt = find(id);
      if (hilt && name.trim()) keep(put({ ...hilt, displayName: nameFrom(name) }));
    },

    remove: (id) => keep(get().hilts.filter((h) => h.id !== id)),
    undo: (id) => step(id, 'past', 'future'),
    redo: (id) => step(id, 'future', 'past'),

    bring: (saved) => {
      const hilt = readOwnHilt(saved);
      if (!hilt) return null;
      const here = find(hilt.id);
      // The same hilt again, for example from the user's own backup.
      if (here && same(here, hilt)) return here.id;
      return get().add(hilt, hilt.displayName);
    },
  };
});
