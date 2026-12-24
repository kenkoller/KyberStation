// @vitest-environment jsdom
// The hilts the user builds: changing them, keeping them, and taking them along with a saber.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { composeHilt, getAssembly, getPart, hiltSize, type HiltDesign } from '@/lib/hilts';
import { MAX_PIECES, addPart, alternatives, movePart, readHiltDesign, removePart, surpriseHilt } from '@/lib/hilts/build';

const ids = (d: Pick<HiltDesign, 'parts'>) => d.parts.map((p) => p.partId);
const graflex = getAssembly('graflex')!;

/** The stores as after a reload of the page. */
async function reload() {
  vi.resetModules();
  const { useOwnHiltStore } = await import('@/stores/ownHiltStore');
  const { useSaberProfileStore } = await import('@/stores/saberProfileStore');
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  const { resolveHilt } = await import('@/lib/hilts/choices');
  return { hilts: () => useOwnHiltStore.getState(), sabers: () => useSaberProfileStore.getState(), preview: () => usePreviewSaberStore.getState(), resolveHilt };
}

beforeEach(() => localStorage.clear());

describe('changing a hilt', () => {
  it('keeps the ends where they are', () => {
    const { parts } = graflex;
    expect(movePart(parts, 1, -1)).toBe(parts);
    expect(movePart(parts, 0, 1)).toBe(parts);
    expect(movePart(parts, 1, 1).map((p) => p.partId)).toEqual(['graflex-emitter', 't-tracks-grip', 'graflex-switch', 'classic-pommel']);
    expect(removePart(parts, 0)).toBe(parts);
    expect(removePart(parts, 3)).toBe(parts);
    expect(removePart(parts, 2)).toHaveLength(3);
  });

  it('adds between the ends, up to a limit', () => {
    let parts = graflex.parts;
    for (let i = 0; i < 20; i++) ({ parts } = addPart(parts, 'brass-band'));
    expect(parts).toHaveLength(MAX_PIECES + 2);
    expect(parts[0]!.partId).toBe('graflex-emitter');
    expect(parts.at(-1)!.partId).toBe('classic-pommel');
    expect(addPart(graflex.parts, 'chamber-slot')).toMatchObject({ at: 2 });
  });

  it('offers only parts for the same place', () => {
    expect(new Set(alternatives('graflex-emitter').map((p) => p.type))).toEqual(new Set(['emitter']));
  });
});

describe('a hilt from storage or a file', () => {
  it('loses what is unknown or out of range, and keeps the rest', () => {
    const read = readHiltDesign({
      parts: [{ partId: 'raw-pommel' }, { partId: 'gone' }, null, { partId: 'toString' }, { partId: 'plain-grip', finish: 'gold', accentColor: 'red' }, { partId: 'flat-top' }],
      finish: 'velvet', accent: '#ff0000', length: 400, width: 'x',
    })!;
    expect(read).toEqual({
      parts: [{ partId: 'flat-top' }, { partId: 'plain-grip', finish: 'gold' }, { partId: 'raw-pommel' }],
      accent: '#ff0000', length: 13,
    });
  });

  it('is refused when there is no hilt in it', () => {
    for (const junk of [null, 3, 'x', {}, { parts: 'x' }, { parts: [{ partId: 'gone' }] }]) expect(readHiltDesign(junk)).toBeNull();
  });
});

it('surprises with hilts that fit together', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const hilt = surpriseHilt(random);
    expect(readHiltDesign(hilt)).toEqual(hilt);
    expect(composeHilt(hilt)!.placements.some((p) => p.part.type === 'adapter')).toBe(false);
    expect(hiltSize(hilt)!.length).toBeGreaterThan(9);
    seen.add(ids(hilt).join());
  }
  expect(seen.size).toBeGreaterThan(150);
});

describe('the user’s hilts', () => {
  it('are there after a reload, under their own names', async () => {
    let app = await reload();
    const first = app.hilts().add(graflex, 'Graflex');
    const second = app.hilts().add(graflex, 'Graflex');
    app.hilts().rename(second, '  Mine  ');
    app.hilts().rename(first, '   ');
    app.hilts().change(second, { finish: 'black' });
    app = await reload();
    expect(app.hilts().hilts.map((h) => [h.id, h.displayName, h.finish])).toEqual([[first, 'Graflex', 'steel'], [second, 'Mine', 'black']]);
    expect(app.hilts().add(graflex, 'Graflex') && app.hilts().hilts.at(-1)!.displayName).toBe('Graflex 2');
    expect(app.hilts().add(graflex, 'Graflex 2') && app.hilts().hilts.at(-1)!.displayName).toBe('Graflex 3');
  });

  it('undo step by step, with one drag as one step', async () => {
    const app = await reload();
    const id = app.hilts().add(graflex, 'Graflex');
    const now = () => app.hilts().hilts[0]!;
    app.hilts().change(id, { finish: 'gold' });
    for (const length of [10, 10.5, 11, 11.5]) app.hilts().change(id, { length }, 'length');
    app.hilts().undo(id);
    expect(now()).toMatchObject({ finish: 'gold', length: hiltSize(graflex)!.length });
    app.hilts().undo(id);
    app.hilts().undo(id);
    expect(now().finish).toBe('steel');
    app.hilts().redo(id);
    app.hilts().redo(id);
    expect(now()).toMatchObject({ finish: 'gold', length: 11.5 });
    app.hilts().undo(id);
    app.hilts().change(id, { finish: 'black' });
    app.hilts().redo(id);
    expect(now().finish).toBe('black');
  });

  it('can be used by a saber, which shows the usual hilt when its own is gone', async () => {
    const app = await reload();
    const id = app.hilts().add(getAssembly('windu')!, 'Purple');
    app.preview().change({ hilt: id });
    expect(app.resolveHilt(app.preview().hilt).displayName).toBe('Purple');
    app.hilts().remove(id);
    expect(app.resolveHilt(app.preview().hilt).id).toBe(USUAL_SABER.hilt);
    expect(app.resolveHilt('graflex').id).toBe('flash-handle');
    expect(app.resolveHilt('graflex-svg').id).toBe('graflex');
    expect(app.resolveHilt('windu').id).toBe('windu');
  });
});

describe('a saber saved as a file', () => {
  async function savedSaber() {
    const app = await reload();
    const { id } = app.sabers().createProfile('Mace');
    app.sabers().switchProfile(id);
    app.preview().change({ hilt: app.hilts().add(getAssembly('windu')!, 'Purple') });
    return { app, file: app.sabers().exportProfile(id)! };
  }

  it('takes its hilt along to another computer', async () => {
    const { file } = await savedSaber();
    localStorage.clear();
    const app = await reload();
    const saber = app.sabers().importProfile(file)!;
    expect(app.resolveHilt(saber.preview!.hilt!)).toMatchObject({ displayName: 'Purple', parts: getAssembly('windu')!.parts });
  });

  it('doesn’t double the hilt when it is still here, and never overwrites a changed one', async () => {
    const { app, file } = await savedSaber();
    app.sabers().importProfile(file);
    expect(app.hilts().hilts).toHaveLength(1);
    app.hilts().change(app.hilts().hilts[0]!.id, { finish: 'gold' });
    const saber = app.sabers().importProfile(file)!;
    expect(app.hilts().hilts.map((h) => h.finish)).toEqual(['gold', 'steel']);
    expect(app.resolveHilt(saber.preview!.hilt!)).toMatchObject({ finish: 'steel', displayName: 'Purple 2' });
  });

  it('comes in without a damaged hilt', async () => {
    const { file } = await savedSaber();
    localStorage.clear();
    const app = await reload();
    const saber = app.sabers().importProfile(JSON.stringify({ ...JSON.parse(file), ownHilt: { id: 'mine-x', parts: 7 } }))!;
    expect(saber.name).toBe('Mace');
    expect(app.hilts().hilts).toEqual([]);
    expect(app.resolveHilt(saber.preview!.hilt!).id).toBe(USUAL_SABER.hilt);
  });
});

it('puts a hilt together at random that has one blade and no arms', () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) {
    const { parts } = surpriseHilt(random);
    const all = parts.map((p) => getPart(p.partId)!);
    expect(all.flatMap((p) => p.fittings).some((f) => f.kind === 'guard')).toBe(false);
    expect(all.some((p) => p.sections.at(-1)!.open), parts.at(-1)!.partId).toBe(false);
  }
});

it('has parts in every place of every built-in hilt that the builder can change', () => {
  for (const id of ids(graflex)) expect(alternatives(id)).toContain(getPart(id));
});
