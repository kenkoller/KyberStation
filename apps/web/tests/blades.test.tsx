// @vitest-environment jsdom
//
// A look of its own for each blade: which blades there are, the bar to pick
// one, and that everything that leaves the editor has the main blade on top.
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bladeStart, designComment, designOfBlade, editBlade, editedBlade, readDesigns, generateStyleCode, ownLook, wholeDesign, withLook } from '@kyberstation/codegen';
import { BladeEngine, type BladeConfig } from '@kyberstation/engine';
import { BladeBar } from '@/components/editor/composition/BladeBar';
import { OtherBladesPart } from '@/components/editor/hardware/OtherBladesPart';
import { PhasesPanel } from '@/components/editor/composition/PhasesPanel';
import { LookPanel } from '@/components/simple/panels';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { useSaberShape } from '@/hooks/useSaberShape';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { addConfigToQueue } from '@/lib/addToQueue';
import { deserializeConfig, serializeConfig } from '@/lib/bladeConfigIO';
import { bladesOf, goToBlade, theWholeDesign } from '@/lib/blades';
import { msToLight } from '@/lib/blade/litEngine';
import { buildChassisConfigFile, configPreset } from '@/lib/chassisConfig';
import { applyEngineRenderPlan, planEngineRender, playedConfig } from '@/lib/engineRenderMode';
import { fitsYourSaber } from '@/lib/fitsYourSaber';
import { savedDesignFor } from '@/lib/import/savedDesign';
import { addPhase } from '@/lib/phases';
import { topologyOf } from '@/lib/saberSetup';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { useUserPresetStore } from '@/stores/userPresetStore';

const RED = { r: 255, g: 0, b: 0 };
const GREEN = { r: 0, g: 255, b: 0 };
const blade = () => useBladeStore.getState();
const sabers = () => useSaberProfileStore.getState();
const V3 = 'stock-proffieboard-v3';

function saber(layout: SaberProfile['layout'], more: Partial<SaberProfile> = {}) {
  const { id } = sabers().createProfile('Mine');
  sabers().updateProfile(id, { hardwareProfileId: V3, layout, ...more });
  sabers().switchProfile(id);
  return id;
}
const STAFF = { shape: 'staff' as const };
const GUARD = { shape: 'crossguard' as const, otherLeds: 20 };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('kyberstation-board', 'proffie-v3.9');
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useHistoryStore.setState(useHistoryStore.getInitialState(), true);
});
afterEach(cleanup);

describe('which blades can have a look', () => {
  it('follows the shape and the wires', () => {
    const names = (layout: SaberProfile['layout'], id: string | undefined = V3) => bladesOf({ layout, hardwareProfileId: id }, 'proffie-v3.9').names;
    expect(names(undefined)).toEqual([]);
    expect(names({ shape: 'folded' })).toEqual([]);
    expect(names(STAFF)).toEqual(['Main blade', 'Second blade']);
    expect(names(GUARD)).toEqual(['Main blade', 'Side blade 1', 'Side blade 2']);
    expect(names({ ...GUARD, wiring: 'shared' })).toEqual(['Main blade', 'Side blades']);
    for (const shape of ['staff', 'crossguard'] as const) {
      const copies = bladesOf({ layout: { shape, wiring: 'copies' }, hardwareProfileId: V3 }, 'proffie-v3.9');
      expect(copies).toMatchObject({ names: [], why: expect.stringContaining('can only repeat the main blade') });
    }
    expect(bladesOf({ layout: STAFF, hardwareProfileId: 'custom-paste' }, 'proffie-v3.9').why).toContain('config.h');
    expect(bladesOf({ layout: STAFF }, 'xenopixel').why).toContain('one blade');
  });
});

describe('the bar', () => {
  it('is only there for a saber with several blades', () => {
    const { container } = render(<BladeBar />);
    expect(container.textContent).toBe('');
    cleanup();
    saber(STAFF);
    render(<BladeBar />);
    expect(within(screen.getByRole('group', { name: 'Blade to edit' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Main blade', 'Second blade']);
  });

  it('makes the controls work on the blade you pick', () => {
    saber(STAFF);
    render(<BladeBar />);
    const before = blade().config;
    fireEvent.click(screen.getByRole('button', { name: 'Second blade' }));
    // Looking is not changing.
    expect(theWholeDesign()).toEqual(before);
    blade().updateConfig({ baseColor: RED, ignitionMs: 900 });
    expect(blade().config.baseColor).toEqual(RED);
    expect(theWholeDesign().baseColor).toEqual(before.baseColor);
    expect(designOfBlade(blade().config, 1)).toMatchObject({ baseColor: RED, ignitionMs: 900 });
    fireEvent.click(screen.getByRole('button', { name: 'Main blade' }));
    expect(blade().config).toMatchObject({ baseColor: before.baseColor, ignitionMs: before.ignitionMs });
    expect(ownLook(blade().config, 1)?.look).toMatchObject({ baseColor: RED });
  });

  it('gives a blade the look of another, and takes it away', () => {
    saber(GUARD);
    useUserPresetStore.setState({ presets: [{ id: 'a', name: 'My green one', tags: [], config: { ...DEFAULT_CONFIG, baseColor: GREEN, ledCount: 99 }, createdAt: 1, updatedAt: 1 }] });
    render(<OtherBladesPart />);
    const second = within(screen.getByRole('region', { name: 'Side blade 2' }));
    fireEvent.click(second.getByRole('button', { name: 'Own look, from the main blade' }));
    expect([1, 2].map((b) => Boolean(ownLook(blade().config, b)?.look))).toEqual([false, true]);
    act(() => blade().setConfig(withLook(blade().config, 2, 2, { ...DEFAULT_CONFIG, baseColor: RED })));

    fireEvent.click(second.getByRole('button', { name: 'Swap with side blade 1' }));
    expect([1, 2].map((b) => Boolean(ownLook(blade().config, b)?.look))).toEqual([true, false]);
    const first = within(screen.getByRole('region', { name: 'Side blade 1' }));
    fireEvent.click(first.getByRole('button', { name: 'Use it on both side blades' }));
    expect([1, 2].map((b) => designOfBlade(blade().config, b).baseColor)).toEqual([RED, RED]);
    fireEvent.click(second.getByRole('button', { name: 'Same as the main blade' }));
    fireEvent.click(first.getByRole('button', { name: 'Swap with the main blade' }));
    expect(blade().config.baseColor).toEqual(RED);
    expect(blade().config.ledCount).toBe(DEFAULT_CONFIG.ledCount);
  });

  it('takes a look from My blades', async () => {
    saber(STAFF);
    useUserPresetStore.setState({ presets: [{ id: 'a', name: 'My green one', tags: [], config: { ...DEFAULT_CONFIG, baseColor: GREEN, ledCount: 99 }, createdAt: 1, updatedAt: 1 }] });
    render(<OtherBladesPart />);
    fireEvent.click(screen.getByRole('button', { name: 'Pick another look' }));
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search looks' }), { target: { value: 'my green' } });
    fireEvent.click(screen.getByRole('option', { name: /My green one/ }));
    expect(designOfBlade(blade().config, 1)).toMatchObject({ baseColor: GREEN, ledCount: DEFAULT_CONFIG.ledCount });
  });
});

describe('the color of blades that follow the main one', () => {
  it('can change while such a blade is being edited, without giving it a look', () => {
    saber(STAFF);
    goToBlade(1);
    render(<OtherBladesPart />);
    fireEvent.change(screen.getByLabelText(/^Color of the second blade/), { target: { value: 'own' } });
    fireEvent.change(screen.getByLabelText('Its color'), { target: { value: '#ff0000' } });
    expect(blade().config.baseColor).toEqual(RED);
    expect(theWholeDesign().otherBlades).toEqual({ color: RED });
  });

  it('starts together, later or after the main blade', () => {
    saber(STAFF);
    render(<OtherBladesPart />);
    fireEvent.change(screen.getByLabelText('Lights up'), { target: { value: 'after' } });
    expect(blade().config.otherBlades).toEqual({ afterMain: true });
    expect(bladeStart(blade().config, 1)).toEqual({ afterMain: true });
  });
});

describe('phases', () => {
  it('belong to the main blade, and the page says so', () => {
    saber(STAFF);
    blade().setConfig(addPhase(DEFAULT_CONFIG));
    goToBlade(1);
    render(<PhasesPanel triggerEffect={vi.fn()} releaseEffect={vi.fn()} />);
    expect(screen.getByText(/follows the main blade, so it changes phase together/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Add a/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Go to the main blade' }));
    expect(screen.getByRole('list', { name: 'Phases' })).toBeTruthy();
  });

  it('stay with the main blade in what is exported', () => {
    saber(STAFF);
    blade().setConfig(addPhase(DEFAULT_CONFIG));
    goToBlade(1);
    blade().updateConfig({ baseColor: RED });
    expect(theWholeDesign().phases).toHaveLength(2);
    expect(designOfBlade(blade().config, 1).phases).toBeUndefined();
  });
});

describe('Simple', () => {
  it('puts a look on the blade you are editing, and leaves the others', () => {
    saber(STAFF);
    goToBlade(1);
    const main = theWholeDesign();
    const { container } = render(<LookPanel replay={vi.fn()} gallery={null} onGallery={vi.fn()} />);
    const looks = container.querySelectorAll<HTMLButtonElement>('button[aria-pressed="false"]');
    fireEvent.click(looks[looks.length - 1]!);
    expect(editedBlade(blade().config)).toBe(1);
    expect({ ...theWholeDesign(), otherBlades: undefined }).toEqual({ ...main, otherBlades: undefined });
    expect(ownLook(blade().config, 1)?.look).toBeTruthy();
  });
});

/** The design with the second blade open and changed. */
function halfway(): { open: BladeConfig; whole: BladeConfig } {
  const design = withLook({ ...DEFAULT_CONFIG, name: 'Two sides' }, 1, 1, { ...DEFAULT_CONFIG, style: 'fire', baseColor: RED });
  return { open: editBlade(design, 1, 1), whole: design };
}

describe('what leaves the editor has the main blade on top', () => {
  it('in a file, a link, the saber’s list, My blades and the exported code', () => {
    const id = saber(STAFF);
    const { open, whole } = halfway();
    expect(open.style).toBe('fire');
    expect(deserializeConfig(serializeConfig(open))).toEqual(whole);
    expect(encodeGlyphFromConfig(open)).toBe(encodeGlyphFromConfig(whole));
    expect(decodeGlyphToConfig(encodeGlyphFromConfig(open))).toEqual(whole);
    addConfigToQueue(open);
    expect(sabers().profiles.find((p) => p.id === id)!.cardConfigs[0]!.entries[0]!.config).toEqual(whole);
    const saved = useUserPresetStore.getState().savePreset('Two sides', open);
    expect(useUserPresetStore.getState().presets.find((p) => p.id === saved)!.config).toEqual(whole);
    const file = (design: BladeConfig) => buildChassisConfigFile({ hardwareProfileId: V3, layout: STAFF }, [configPreset(design, { fontName: 'a', presetName: 'A' })])!;
    expect(file(open)).toBe(file(whole));
    expect(file(whole)).toContain('StyleFire');
    act(() => blade().setConfig(open));
    const code = generateStyleCode(theWholeDesign(), { comments: true });
    expect(code).toBe(generateStyleCode(whole, { comments: true }));
    expect(designComment(open, code)).toBe(designComment(whole, code));
    expect(savedDesignFor(readDesigns(`${code}\n${designComment(open, code)}`), code)).toEqual(whole);
  });

  it('opens again on the main blade', () => {
    saber(STAFF);
    blade().loadPreset(halfway().open);
    expect(editedBlade(blade().config)).toBe(0);
    expect(blade().config.style).toBe(DEFAULT_CONFIG.style);
  });
});

describe('undo, other designs and other sabers', () => {
  it('goes back across a switch', () => {
    vi.useFakeTimers();
    saber(STAFF);
    const { result } = renderHook(() => { useHistoryTracking(); return useUndoRedo(); });
    const wait = () => vi.advanceTimersByTime(2000);
    wait();
    blade().updateConfig({ baseColor: GREEN });
    wait();
    goToBlade(1);
    wait();
    blade().updateConfig({ baseColor: RED });
    wait();
    result.current.undo();
    expect(designOfBlade(blade().config, 1).baseColor).toEqual(GREEN);
    for (let i = 0; i < 10; i++) result.current.undo();
    expect(editedBlade(blade().config)).toBe(0);
    expect(blade().config.baseColor).toEqual(DEFAULT_CONFIG.baseColor);
    vi.useRealTimers();
  });

  it('never leaves you on a blade that isn’t there', () => {
    const id = saber(GUARD);
    renderHook(() => useSaberShape());
    goToBlade(2);
    blade().updateConfig({ baseColor: RED });
    sabers().updateProfile(id, { layout: { ...GUARD, wiring: 'shared' } });
    cleanup();
    renderHook(() => useSaberShape());
    expect(editedBlade(blade().config)).toBe(0);
    expect(ownLook(blade().config, 2)?.look).toMatchObject({ baseColor: RED });
    goToBlade(2);
    expect(editedBlade(blade().config)).toBe(0);
  });

  it('shows and exports the main blade on a saber with one, and keeps the rest', () => {
    const { whole } = halfway();
    const plain = buildChassisConfigFile({ hardwareProfileId: V3 }, [configPreset(whole, { fontName: 'a', presetName: 'A' })])!;
    expect(plain).toMatch(/#define NUM_BLADES 1\b/);
    // The design comment keeps it; the saber doesn't get it.
    expect(plain.replace(/\/\* KyberStation design[\s\S]*?\*\//g, '')).not.toContain('StyleFire');
    expect(plain).toMatch(/KyberStation design[\s\S]*"own":\[\{"look":\{[^}]*/);
    const profile = { id: 'x', name: 'x', hardwareProfileId: V3 } as SaberProfile;
    expect(fitsYourSaber({ config: whole, saber: profile, boardId: 'proffie-v3.9' }).notes.join()).toContain('The design keeps them');
    const copies = { ...profile, layout: { shape: 'staff', wiring: 'copies' } } as SaberProfile;
    expect(fitsYourSaber({ config: whole, saber: copies, boardId: 'proffie-v3.9' }).notes.join()).toContain('can only repeat the main blade');
  });
});

describe('the preview', () => {
  it('lights each blade with its own look and times', () => {
    const { open } = halfway();
    const design = { ...open, ignitionMs: 200 };
    const engine = new BladeEngine(topologyOf(STAFF, 40));
    applyEngineRenderPlan(engine, planEngineRender(design, { boardId: 'proffie-v3.9', hardwarePreview: true, topology: engine.topology }));
    engine.ignite(playedConfig(design));
    for (let ms = 0; ms < 2000; ms += 16) engine.update(16, playedConfig(design));
    const strongest = (i: number) => {
      const sum = [0, 0, 0];
      engine.bladeLeds(i).buffer.forEach((value, k) => { sum[k % 3]! += value; });
      return sum.indexOf(Math.max(...sum));
    };
    expect([strongest(0), strongest(1)]).toEqual([2, 0]);
  });

  it('waits for the slowest blade', () => {
    const design = withLook({ ...DEFAULT_CONFIG, ignitionMs: 300 }, 1, 1, { ...DEFAULT_CONFIG, ignitionMs: 900 });
    expect(msToLight(design, 0)).toBe(300);
    expect(msToLight(design, 1)).toBe(900);
    expect(msToLight({ ...design, otherBlades: { ...design.otherBlades, afterMain: true } }, 1)).toBe(1200);
  });
});

it('means the same as before for a design with only a color and a start', () => {
  const old: BladeConfig = { ...DEFAULT_CONFIG, otherBlades: { color: RED, delayMs: 200 } };
  expect(wholeDesign(old)).toBe(old);
  expect(designOfBlade(old, 1).baseColor).toEqual(RED);
  expect(decodeGlyphToConfig(encodeGlyphFromConfig(old))).toEqual(old);
});
