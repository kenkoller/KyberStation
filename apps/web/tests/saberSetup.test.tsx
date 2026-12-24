// @vitest-environment jsdom
// A saved saber holds its blade, its other blades, its crystal and its battery.
// All of it comes along in config.h, in every estimate, and in a saved file.
import { bladeStart } from '@kyberstation/codegen';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { CATALOGUE, BLADES_WITH_LEDS, BLADES_WITHOUT_LEDS, catalogueBlade, chooseBlade, readSaberBlade } from '@/lib/bladeCatalogue';
import { bladeOptions, buildChassisConfigFile, configPreset, plainBladeOptions, saberChoices } from '@/lib/chassisConfig';
import { validateBladeConfig } from '@/lib/bladeConfigIO';
import { changeSaber } from '@/lib/changeSaber';
import { fitsYourSaber } from '@/lib/fitsYourSaber';
import { allLeds, lightsOf, readCrystal, readLayout, topologyOf } from '@/lib/saberSetup';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useSaberProfileStore, type SaberProfile } from '@/stores/saberProfileStore';
import { STOCK_PROFFIEBOARD_V3 } from '@kyberstation/hardware-profiles';

const sabers = () => useSaberProfileStore.getState();
const active = () => sabers().getActiveProfile()!;
const freshBlade = useBladeStore.getInitialState();
const freshSabers = useSaberProfileStore.getInitialState();

beforeEach(() => {
  localStorage.clear();
  useBladeStore.setState(freshBlade, true);
  useSaberProfileStore.setState(freshSabers, true);
});
afterEach(cleanup);

const ALL_OF_IT = {
  blade: { model: 'kr-v2', inches: 35, strips: 2 },
  bladeLeds: 132,
  layout: { shape: 'crossguard' as const, otherLeds: 26, wiring: 'chained' as const, wires: [{ dataPin: 'blade3Pin' as const, powerPins: ['bladePowerPin4', 'bladePowerPin5'] }] },
  crystal: { leds: 4, wire: { dataPin: 'blade4Pin' as const, powerPins: ['bladePowerPin6'] } },
  battery: { id: 'custom', capacityMah: 2500, maxDischargeA: 20, cells: 2, holds: 80 },
};

describe('a saved saber', () => {
  it('keeps all of it in a file, in a copy, and after a reload', async () => {
    changeSaber(ALL_OF_IT);
    expect(sabers().importProfile(sabers().exportProfile(active().id)!)).toMatchObject(ALL_OF_IT);
    expect(sabers().duplicateProfile(active().id)).toMatchObject(ALL_OF_IT);
    vi.resetModules();
    const again = await import('@/stores/saberProfileStore');
    expect(again.useSaberProfileStore.getState().profiles[0]).toMatchObject(ALL_OF_IT);
  });

  it('drops what a file has wrong, and keeps the rest', () => {
    const file = { ...JSON.parse(sabers().exportProfile(changeSaber(ALL_OF_IT).id)!), layout: { shape: 'triple' }, crystal: { leds: -1 }, blade: { model: 'gone', inches: 35, strips: 900 }, battery: 7 };
    const saber = sabers().importProfile(JSON.stringify(file))!;
    expect(saber.blade).toEqual({ inches: 35 });
    expect([saber.layout, saber.crystal, saber.battery]).toEqual([undefined, undefined, undefined]);
    expect(saber.bladeLeds).toBe(132);
    expect(readLayout({ shape: 'crossguard', wiring: 'by magic', wires: [{ dataPin: 'blade9Pin' }] })).toEqual({ shape: 'crossguard' });
    expect(readCrystal({ leds: 3, wire: 'before' })).toEqual({ leds: 3, wire: 'before' });
  });

  it('takes over the battery all sabers used to share', async () => {
    sabers().createProfile('One');
    sabers().createProfile('Two');
    localStorage.setItem('kyberstation-battery-selection', JSON.stringify({ id: '21700-p42a' }));
    vi.resetModules();
    const again = await import('@/stores/saberProfileStore');
    expect(again.useSaberProfileStore.getState().profiles.map((p) => p.battery?.id)).toEqual(['21700-p42a', '21700-p42a']);
    expect(localStorage.getItem('kyberstation-battery-selection')).toBeNull();
  });
});

describe('config.h', () => {
  const design = { ...DEFAULT_CONFIG, otherBlades: { color: { r: 255, g: 0, b: 0 }, afterMain: true }, crystal: { look: 'heartbeat' as const, always: true } };
  const presets = [configPreset(design, { fontName: 'one', presetName: 'One' }), configPreset(DEFAULT_CONFIG, { fontName: 'two', presetName: 'Two' })];

  it('has a blade for each, and a style for each blade in every preset', () => {
    const saber = { ...changeSaber(ALL_OF_IT), hardwareProfileId: 'stock-proffieboard-v3' } as SaberProfile;
    const file = buildChassisConfigFile(saberChoices(saber), presets)!;
    expect(file).toMatch(/#define NUM_BLADES 4\b/);
    expect(file.match(/SubBlade\(/g)).toHaveLength(2);
    expect(file).toContain('IgnitionDelay<300,');
    expect(file).toContain('#define IDLE_OFF_TIME 600000');
    expect(file).toContain('blade4Pin');
    const body = file.slice(file.indexOf('Preset '), file.indexOf('BladeConfig '));
    expect(body.match(/StylePtr</g)).toHaveLength(8);
  });

  it('is unchanged for a saber with one blade', () => {
    const plain = buildChassisConfigFile({ hardwareProfileId: 'stock-proffieboard-v3' }, [presets[1]!])!;
    expect(plain).toMatch(/#define NUM_BLADES 1\b/);
    expect(plain).not.toMatch(/IDLE_OFF_TIME|SHARED_POWER_PINS|SubBlade/);
  });

  it('keeps the crystal the maker wired, and gives it the design’s look', () => {
    const file = buildChassisConfigFile({ hardwareProfileId: '89sabers-v3.9', crystal: ALL_OF_IT.crystal }, presets)!;
    expect(file).toMatch(/#define NUM_BLADES 2\b/);
    expect(file).toContain('WS281XBladePtr<30, blade2Pin');
    expect(file).not.toContain('blade4Pin');
    expect(file).toContain('TransitionLoop<');
  });

  it('leaves a pasted one alone', () => {
    const customPasteConfig = '#define NUM_BLADES 2\nPreset presets[] = {\n  { "old", "", StylePtr<Red>(), StylePtr<Red>(), "old" }\n};\nBladeConfig blades[] = { { 0, A(), B(), CONFIGARRAY(presets) } };\n';
    const file = buildChassisConfigFile({ hardwareProfileId: 'custom-paste', customPasteConfig, layout: ALL_OF_IT.layout, crystal: ALL_OF_IT.crystal }, presets)!;
    expect(file).toContain('BladeConfig blades[] = { { 0, A(), B(), CONFIGARRAY(presets) } };');
    expect(file).toMatch(/#define NUM_BLADES 2\b/);
    expect(file).not.toMatch(/SubBlade|IgnitionDelay|blade4Pin/);
  });

  it('counts the longest strip', () => {
    expect(bladeOptions(STOCK_PROFFIEBOARD_V3, presets, { mainLeds: 120, layout: { shape: 'folded' } }).maxLedsPerStrip).toBeGreaterThanOrEqual(240);
    expect(plainBladeOptions(presets, 144, { layout: { shape: 'staff' } }).numBlades).toBe(2);
  });
});

it('refuses a design with nonsense in the new settings', () => {
  expect(validateBladeConfig({ ...DEFAULT_CONFIG, litPart: 0.5, crystal: { look: 'steady' }, otherBlades: { delayMs: 100 } })).toBe(true);
  const own = [{ look: { ...DEFAULT_CONFIG, style: 'fire' }, start: { delayMs: 100 } }, null];
  expect(validateBladeConfig({ ...DEFAULT_CONFIG, otherBlades: { own } })).toBe(true);
  const nonsense = [{ own: 'fire' }, { own: [{ look: { style: 5 } }] }, { own: [{ start: { delayMs: 'soon' } }] }, { own: [null, null, null] }];
  for (const wrong of [
    { litPart: 'half' }, { litPart: 7 }, { crystal: 'red' }, { crystal: { look: 'steady', color: 'red' } }, { otherBlades: { color: {} } },
    ...nonsense.map((otherBlades) => ({ otherBlades })),
  ]) {
    expect(validateBladeConfig({ ...DEFAULT_CONFIG, ...wrong }), JSON.stringify(wrong)).toBe(false);
  }
});

describe('the estimates', () => {
  it('count every strip of every blade, and the crystal', () => {
    const lights = lightsOf(ALL_OF_IT, { stripType: 'single' });
    expect(lights).toEqual({ mainStrips: 2, otherStrips: 1, crystalLeds: 4 });
    expect(allLeds(topologyOf(ALL_OF_IT.layout, 132), lights)).toBe(132 * 2 + 26 * 2 + 4);
    expect(allLeds(topologyOf(ALL_OF_IT.layout, 132), lights, 0.5)).toBe(66 * 2 + 26 * 2 + 4);
    // Both edges of a folded strip are the main blade.
    const folded = topologyOf({ shape: 'folded' }, 132);
    expect(allLeds(folded, lightsOf({ layout: { shape: 'folded' }, blade: { strips: 1 } }, {}))).toBe(264);
    expect(allLeds(folded, lightsOf({ layout: { shape: 'folded' }, blade: { strips: 1 } }, {}), 0.5)).toBe(132);
    expect(allLeds(topologyOf({ shape: 'staff' }, 100), lightsOf({ layout: { shape: 'staff' }, blade: { strips: 2 } }, {}))).toBe(400);
  });

  it('use the battery of the saber on every page', () => {
    changeSaber({ battery: { id: 'custom', capacityMah: 1000, maxDischargeA: 2 } });
    render(<HardwarePanel />);
    expect(screen.getByTestId('hw-battery-spec').textContent).toContain('1,000 mAh and up to 2 A');
    expect(screen.getByTestId('hw-battery-warning').textContent).toContain('up to 2 A');
    fireEvent.change(screen.getByTestId('hw-battery-amps'), { target: { value: '40' } });
    expect(active().battery).toMatchObject({ capacityMah: 1000, maxDischargeA: 40 });
    expect(screen.queryByTestId('hw-battery-warning')).toBeNull();
  });
});

describe('the blades shops sell', () => {
  it('name their source, and a number of LEDs only when a shop does', () => {
    expect(new Set(CATALOGUE.map((b) => b.id)).size).toBe(CATALOGUE.length);
    for (const blade of CATALOGUE) {
      expect(blade.source, blade.id).toMatch(/^https:\/\//);
      expect(blade.widths.every((w) => w === 1 || w === 0.875), blade.id).toBe(true);
    }
    expect(BLADES_WITH_LEDS.every((b) => b.lengths.every((l) => l.leds! > 40 && l.leds! < 160))).toBe(true);
    expect(BLADES_WITHOUT_LEDS.every((b) => b.lengths.every((l) => l.leds === undefined))).toBe(true);
  });

  it('set the LEDs, strips, width and tip', () => {
    render(<HardwarePanel />);
    fireEvent.change(screen.getByLabelText('Which blade'), { target: { value: 'quantum' } });
    expect(active()).toMatchObject({ blade: { model: 'quantum', inches: 35.5, strips: 4 }, bladeLeds: 132 });
    expect(useBladeStore.getState().config).toMatchObject({ ledCount: 132, stripType: 'quad-neo' });
    fireEvent.click(within(screen.getByRole('group', { name: 'Blade length' })).getByRole('button', { name: /^29.25/ }));
    expect(useBladeStore.getState().config.ledCount).toBe(108);
    // It stays yours to correct.
    fireEvent.change(screen.getByTestId('hw-led-override'), { target: { value: '110' } });
    expect(active()).toMatchObject({ blade: { model: 'quantum', inches: 29.25 }, bladeLeds: 110 });
  });

  it('ask for the LEDs when no shop names them, and leave yours as they are', () => {
    render(<HardwarePanel />);
    const before = useBladeStore.getState().config.ledCount;
    fireEvent.change(screen.getByLabelText('Which blade'), { target: { value: 'sabermach-flat' } });
    expect(useBladeStore.getState().config.ledCount).toBe(before);
    expect(active().bladeLeds).toBeUndefined();
    expect(screen.getByTestId('hw-blade-source').textContent).toContain('We found no number of LEDs');
    // The cover in the shop's photos comes with it.
    expect(usePreviewSaberStore.getState()).toMatchObject({ shape: 'sword', outline: 'slant', cover: 'edge', coverColor: 'black' });
    fireEvent.change(screen.getByLabelText('Which blade'), { target: { value: 'nsabers-flat' } });
    expect(usePreviewSaberStore.getState()).toMatchObject({ shape: 'sword', cover: 'none' });
  });

  it('only a flat one has a cover', () => {
    for (const blade of CATALOGUE) expect(Boolean(blade.flat) && blade.shape !== 'sword', blade.id).toBe(false);
  });

  it('keep what the shop leaves out', () => {
    const blade = catalogueBlade('kr-v3')!;
    expect(chooseBlade(blade, blade.lengths[0]!, { strips: 2, width: 1 })).toEqual({ blade: { model: 'kr-v3', inches: 32, strips: 2 }, leds: 122, look: { shape: 'round' } });
    expect(readSaberBlade({ inches: 400 })).toBeUndefined();
  });
});

describe('the Hardware page', () => {
  const Page = () => { useBladeEngine(); return <HardwarePanel />; };

  it('sets up a crossguard, and asks for what it can’t know', () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: /^Crossguard/ }));
    expect(useBladeStore.getState().topology.presetId).toBe('crossguard');
    expect(screen.getByTestId('hw-layout-problems').textContent).toContain('how many LEDs each side blade has');
    fireEvent.change(screen.getByTestId('hw-other-leds'), { target: { value: '26' } });
    expect(screen.queryByTestId('hw-layout-problems')).toBeNull();
    fireEvent.change(within(screen.getByRole('region', { name: 'Side blade 2' })).getByLabelText('Lights up'), { target: { value: 'after' } });
    expect([1, 2].map((blade) => bladeStart(useBladeStore.getState().config, blade))).toEqual([{}, { afterMain: true }]);
    // The same data wire twice can't work.
    fireEvent.change(screen.getAllByLabelText('Data wire')[0]!, { target: { value: 'bladePin' } });
    expect(screen.getByTestId('hw-layout-problems').textContent).toContain('Data 1 has two things on it');
  });

  it('gives a crystal its own look, and says what that costs while the saber is off', () => {
    render(<Page />);
    expect(screen.queryByLabelText('In this design it is')).toBeNull();
    fireEvent.click(screen.getByLabelText('My saber has a crystal chamber that lights up'));
    expect(active()?.crystal).toBeUndefined();
    fireEvent.change(screen.getByTestId('hw-crystal-leds'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('In this design it is'), { target: { value: 'breathe' } });
    fireEvent.click(screen.getByLabelText('Also while the blade is off'));
    expect(useBladeStore.getState().config.crystal).toEqual({ look: 'breathe', always: true });
    expect(screen.getByTestId('hw-crystal-cost').textContent).toMatch(/up to \d+ mA.*\d+ hours.*10 minutes/);
  });

  it('shortens the blade in inches, and back to nothing', () => {
    changeSaber({ blade: { inches: 36 } });
    render(<Page />);
    const slider = screen.getByLabelText('How much of the blade lights up');
    expect(screen.getByTestId('hw-lit-part').textContent).toContain('Uses all 36 inches');
    fireEvent.change(slider, { target: { value: '67' } });
    expect(useBladeStore.getState().config.litPart).toBe(0.67);
    expect(slider.getAttribute('aria-valuetext')).toBe('Uses 24 of 36 inches');
    fireEvent.change(slider, { target: { value: '100' } });
    expect(useBladeStore.getState().config.litPart).toBeUndefined();
  });
});

describe('whether a design fits', () => {
  const ask = (parts: Partial<SaberProfile> | null, config = DEFAULT_CONFIG, boardId = 'proffie-v3.9') => {
    const saber = parts && ({ ...sabers().createProfile('Mine'), ...parts } as SaberProfile);
    return fitsYourSaber({ config, saber, boardId });
  };
  const software = { hardwareProfileId: '89sabers-v3.9', boardType: 'Proffie V3' };

  it('is asked before there is a saber', () => {
    expect(ask(null).verdict).toBe('ask');
  });

  it('is a yes for a saber that takes our software', () => {
    expect(ask(software, { ...DEFAULT_CONFIG, ledCount: 128 })).toEqual({ verdict: 'fits', headline: 'Fits your saber', points: [], notes: [] });
    expect(ask(software, { ...DEFAULT_CONFIG, ledCount: 144 }).notes[0]).toContain('128 LEDs and this preview 144');
    const crystal = { ...DEFAULT_CONFIG, ledCount: 128, crystal: { look: 'steady' as const } };
    expect(ask(software, crystal).notes).toEqual([]);
    expect(ask({ ...software, hardwareProfileId: 'stock-proffieboard-v3' }, { ...crystal, ledCount: 144 }).notes[0]).toContain('Your saber has none');
  });

  it('names what an SD card or a Xenopixel leaves out', () => {
    const sd = { hardwareProfileId: '89sabers-v3.9-bt', boardType: 'Proffie V3' };
    const short = { ...DEFAULT_CONFIG, litPart: 0.6 };
    expect(ask(sd, short)).toMatchObject({ verdict: 'partly', points: [expect.stringMatching(/shorter blade.*New software/)] });
    expect(ask({ boardType: 'Xenopixel V3' }, short, 'xenopixel')).toMatchObject({ verdict: 'partly', points: [expect.stringContaining('shorter blade')] });
  });

  it('is a no for the wrong board, no room, unfinished wiring, and boards we write nothing for', () => {
    expect(ask({ ...software, boardType: 'Proffie V2' }).headline).toBe('Check your board first');
    expect(ask({ ...software, layout: { shape: 'crossguard' } })).toMatchObject({ verdict: 'no', points: ['Say how many LEDs each side blade has.'] });
    expect(ask({ boardType: 'CFX' }, DEFAULT_CONFIG, 'cfx').verdict).toBe('no');
    expect(ask({ hardwareProfileId: undefined, boardType: 'Proffie V3' }).verdict).toBe('ask');
  });
});

it('shows the real number in the gauge when a design asks for more than the board should give', () => {
  // Yellow, so it can't be mistaken for the 17.3 A of all LEDs in white.
  useBladeStore.getState().updateConfig({ baseColor: { r: 255, g: 255, b: 0 }, ledCount: 144, stripType: 'dual-neo' });
  render(<HardwarePanel />);
  expect(within(screen.getByTestId('hw-power-readout')).getByText('11.6')).toBeTruthy();
});
