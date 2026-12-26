// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { BladeConfig } from '@kyberstation/engine';
import { generateStyleCode } from '@kyberstation/codegen';
import { ALL_PRESETS } from '@kyberstation/presets';
import { DEFAULT_FILTERS, filterPresets } from '@/components/gallery/galleryAB.types';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';

const mocks = vi.hoisted(() => ({
  toggle: vi.fn(), trigger: vi.fn(), release: vi.fn(), replayIgnition: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useBladeControls', () => ({
  useBladeControls: () => ({ engineRef: { current: { replayIgnition: mocks.replayIgnition } }, ...mocks }),
}));
vi.mock('@/components/simple/SimpleStage', () => ({ SimpleStage: () => null }));
vi.mock('@/components/simple/LookThumb', () => ({ LookThumb: () => null }));

import { SimpleEditor } from '@/components/simple/SimpleEditor';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { advancedParts, changesBlade, nameAfterEdit, swingReaction, withSwingReaction } from '@/lib/simple/design';
import { withLook } from '@/lib/effectLooks';
import { CLASH_CHOICES, IGNITIONS, RETRACTIONS, RETRACTION_SPEEDS, SHELVES, SPEEDS, SWING_CHOICES } from '@/lib/simple/looks';
import { RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { savedEditorLevel, useEditorLevelStore } from '@/stores/editorLevelStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { forLeds } from '@/lib/ledColor';

const design = () => useBladeStore.getState().config;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

function Editor() {
  useHistoryTracking();
  return <SimpleEditor audio={{ muted: true, toggleMute: vi.fn() } as never} />;
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useHistoryStore.getState().clearHistory();
  useUserPresetStore.setState({ presets: [] });
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useEditorLevelStore.setState({ level: 'simple' });
});
afterEach(cleanup);

describe('which editor opens', () => {
  it('new visitors get Simple', () => expect(savedEditorLevel()).toBe('simple'));
  it.each(['kyberstation-splash-seen', 'kyberstation-onboarding-complete'])('people with %s keep Advanced', (key) => {
    localStorage.setItem(key, 'true');
    expect(savedEditorLevel()).toBe('advanced');
  });
  it('the choice is remembered, unless told not to', () => {
    useEditorLevelStore.getState().setLevel('advanced', { remember: false });
    expect(savedEditorLevel()).toBe('simple');
    useEditorLevelStore.getState().setLevel('advanced');
    expect(savedEditorLevel()).toBe('advanced');
  });
});

describe('what Simple offers really exports', () => {
  const code = (c: Parameters<typeof generateStyleCode>[0]) => generateStyleCode(c, { comments: false });
  const vader = SHELVES[0].looks[1].config;

  it('every look has its own code', () => {
    const all = SHELVES.flatMap((s) => s.looks.map((l) => code(l.config)));
    expect(new Set(all).size).toBe(all.length);
  });
  it('every ignition and speed changes the code', () => {
    const all = IGNITIONS.map((i) => code({ ...vader, ignition: i.id }));
    expect(new Set(all).size).toBe(IGNITIONS.length);
    expect(new Set(SPEEDS.map((s) => code({ ...vader, ignitionMs: s.ms }))).size).toBe(SPEEDS.length);
  });
  it('every retraction and speed changes the code, and looks here as it does on the saber', () => {
    const all = RETRACTIONS.map((r) => code({ ...vader, retraction: r.id }));
    expect(new Set(all).size).toBe(RETRACTIONS.length);
    expect(new Set(RETRACTION_SPEEDS.map((s) => code({ ...vader, retractionMs: s.ms }))).size).toBe(RETRACTION_SPEEDS.length);
    for (const { id } of RETRACTIONS) {
      const style = RETRACTION_STYLES.find((s) => s.id === id);
      expect(style, id).toBeDefined();
      expect(style!.onSaber, id).toBeUndefined();
    }
  });
  it('swing reactions change the code, survive a share link and can be taken off', () => {
    for (const reaction of ['brighter', 'color'] as const) {
      const next = withSwingReaction(vader, reaction);
      expect(swingReaction(next)).toBe(reaction);
      expect(code(next)).not.toBe(code(vader));
      expect(code(decodeGlyphToConfig(encodeGlyphFromConfig(next)))).toBe(code(next));
      expect(code(withSwingReaction(next, 'none'))).toBe(code(withSwingReaction(vader, 'none')));
    }
  });
  it('every clash and swing effect changes the code, survives a share link and can be taken off', () => {
    for (const [effect, choices] of [['clash', CLASH_CHOICES], ['swing', SWING_CHOICES]] as const) {
      const designs = choices.map(({ id }) => withLook(vader, effect, id));
      expect(new Set(designs.map(code)).size, effect).toBe(choices.length);
      for (const next of designs) {
        expect(code(decodeGlyphToConfig(encodeGlyphFromConfig(next)))).toBe(code(next));
        expect(code(withLook(next, effect, null))).toBe(code(vader));
      }
    }
  });
  it('knows when a style ignores the blade color', () => {
    expect(changesBlade({ ...vader, style: 'prism' }, { baseColor: { r: 1, g: 2, b: 3 } })).toBe(false);
    expect(changesBlade({ ...vader, style: 'stable' }, { baseColor: { r: 1, g: 2, b: 3 } })).toBe(true);
  });
});

describe('names', () => {
  it('an edited film blade becomes "My blade"; a name someone chose stays', () => {
    expect(nameAfterEdit('Yoda', new Set())).toBe('My blade');
    expect(nameAfterEdit('Some preset', new Set(['Some preset']))).toBe('My blade');
    expect(nameAfterEdit("Kim's blade", new Set())).toBe("Kim's blade");
  });
});

describe('SimpleEditor', () => {
  it('opens a look, marks it and keeps the LED count', () => {
    useBladeStore.getState().updateConfig({ ledCount: 128 });
    render(<Editor />);
    press(/^Vader/);
    expect(design()).toMatchObject({ name: 'Vader', ledCount: 128 });
    expect(screen.getByRole('button', { name: /^Vader/ }).getAttribute('aria-pressed')).toBe('true');
    expect(mocks.replayIgnition).toHaveBeenCalled();
  });

  it('a retraction plays when picked, with its own speed', () => {
    render(<Editor />);
    openTab('On and off');
    const ignitionMs = design().ignitionMs;
    const group = (name: string) => within(screen.getByRole('group', { name }));
    fireEvent.click(group('How it turns off').getByRole('button', { name: /^Fade/ }));
    expect(design()).toMatchObject({ retraction: 'fadeout', ignitionMs });
    expect(useBladeStore.getState().replay?.what).toBe('retraction');
    fireEvent.click(group('Speed when it turns off').getByRole('button', { name: 'Fast' }));
    expect(design()).toMatchObject({ retractionMs: 300, ignitionMs });
    // Embers need time to show.
    fireEvent.click(group('How it turns off').getByRole('button', { name: /^Embers/ }));
    expect(design()).toMatchObject({ retraction: 'smoulder', retractionMs: 1800 });
  });

  it('marks an ignition and a retraction picked in Advanced', () => {
    useBladeStore.getState().updateConfig({ ignition: 'fuse', retraction: 'sever' });
    render(<Editor />);
    openTab('On and off');
    for (const name of [/^Fuse/, /^Sever/]) expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true');
  });

  it('changes a color, and Undo brings the design back', async () => {
    render(<Editor />);
    press(/^Vader/);
    act(() => { fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true }); });
    expect(design().name).toBe(DEFAULT_CONFIG.name);
    openTab('Color');
    fireEvent.click(screen.getAllByRole('button', { name: 'Green' })[0]);
    expect(design()).toMatchObject({ name: 'My blade', baseColor: forLeds({ r: 20, g: 255, b: 20 }) });
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(false));
    press('Undo');
    expect(design()).toEqual(DEFAULT_CONFIG);
  });

  it('holds a lockup for as long as the button is down', () => {
    render(<Editor />);
    const hold = screen.getByRole('button', { name: 'Hold for lockup' });
    fireEvent.pointerDown(hold);
    expect(mocks.trigger).toHaveBeenCalledWith('lockup');
    expect(mocks.release).not.toHaveBeenCalled();
    fireEvent.pointerUp(hold);
    fireEvent.pointerLeave(hold);
    expect(mocks.release).toHaveBeenCalledExactlyOnceWith('lockup');
  });

  it('saves under a name, and offers to replace one with the same name', () => {
    render(<Editor />);
    const save = (button: string) => {
      press('Save');
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mine' } });
      fireEvent.click(within(button));
    };
    const within = (button: string) =>
      [...screen.getByRole('dialog').querySelectorAll('button')].find((b) => b.textContent === button)!;
    save('Save');
    expect(useUserPresetStore.getState().presets.map((p) => p.name)).toEqual(['Mine']);
    expect(screen.getByRole('region', { name: 'My blades' })).toBeTruthy();
    act(() => useBladeStore.getState().updateConfig({ style: 'fire' }));
    save('Save');
    expect(useUserPresetStore.getState().presets).toHaveLength(1);
    expect(useUserPresetStore.getState().presets[0].config.style).toBe('fire');

    // Another design, so saving it must not touch the first one unasked.
    const openAnother = () =>
      act(() => useBladeStore.getState().loadPreset({ ...DEFAULT_CONFIG, name: 'Another', style: 'aurora' }));
    openAnother();
    save('Replace it');
    expect(useUserPresetStore.getState().presets.map((p) => p.config.style)).toEqual(['aurora']);
    openAnother();
    save('Keep both');
    expect(useUserPresetStore.getState().presets).toHaveLength(2);
  });

  it('says so when a design runs pasted code, instead of offering dead controls', () => {
    act(() => useBladeStore.getState().updateConfig({ importedRawCode: 'StylePtr<Blue>()' }));
    render(<Editor />);
    openTab('Color');
    expect(screen.queryByRole('button', { name: 'Green' })).toBeNull();
    press('Open Advanced');
    expect(useEditorLevelStore.getState().level).toBe('advanced');
  });

  it('finds other advanced settings', () => {
    const { config } = useBladeStore.getState();
    expect(advancedParts(config)).toBeNull();
    expect(advancedParts({ ...config, dualModeIgnition: true })).toBe('settings');
    for (const key of ['layers', 'reactions'] as const) {
      const preset = ALL_PRESETS.find((p) => !p.config.importedRawCode && (p.config[key] as unknown[] | undefined)?.length)!;
      expect(advancedParts(preset.config as BladeConfig), preset.name).toBe('settings');
      expect(advancedParts({ ...config, [key]: [] })).toBeNull();
    }
  });

  describe('the gallery inside Pick a look', () => {
    beforeEach(() => {
      vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
      Element.prototype.scrollIntoView = vi.fn();
    });
    afterEach(() => vi.unstubAllGlobals());

    const browse = () => press('Browse all blades');
    const cards = () => within(screen.getByRole('list', { name: 'Blades' })).getAllByRole('button');
    const search = (value: string) => fireEvent.change(screen.getByLabelText('Search the gallery'), { target: { value } });

    it('finds a blade, opens it on this saber, and stays open for the next', async () => {
      useBladeStore.getState().updateConfig({ ledCount: 128, stripType: 'dual-neo' });
      render(<Editor />);
      browse();
      expect(document.activeElement?.textContent).toBe('Back');
      search('padawan');
      fireEvent.click(screen.getByRole('button', { name: /^Obi-Wan Kenobi \(Padawan\)/ }));
      expect(design()).toMatchObject({ name: 'Obi-Wan Kenobi (Padawan)', ledCount: 128, stripType: 'dual-neo' });
      expect(mocks.replayIgnition).toHaveBeenCalled();
      const first = design();
      const open = () => cards().filter((c) => c.getAttribute('aria-pressed') === 'true');
      expect(open()).toHaveLength(1);
      await waitFor(() => expect(useHistoryStore.getState().canUndo).toBe(true));

      search('');
      fireEvent.click(cards()[5]);
      expect(design()).not.toEqual(first);
      press('Undo');
      expect(design()).toEqual(first);
    });

    it('filters, says how many match, and clears', () => {
      render(<Editor />);
      browse();
      const all = cards().length;
      fireEvent.change(screen.getByRole('combobox', { name: 'Side' }), { target: { value: 'sith' } });
      fireEvent.change(screen.getByRole('combobox', { name: 'Color' }), { target: { value: 'green' } });
      const matches = filterPresets(ALL_PRESETS, { ...DEFAULT_FILTERS, faction: 'sith', colorFamily: 'green' }).length;
      expect(matches).toBeGreaterThan(0);
      expect(screen.getByText(`${matches} ${matches === 1 ? 'blade' : 'blades'}`)).toBeTruthy();
      search('no such blade');
      expect(screen.getByText(/^No blades match/)).toBeTruthy();
      press('Clear filters');
      expect(cards()).toHaveLength(all);
      press('Show more');
      expect(cards().length).toBeGreaterThan(all);
    });

    it('is still there, with the same search, after changing the color', () => {
      render(<Editor />);
      browse();
      search('padawan');
      fireEvent.click(cards()[0]);
      openTab('Color');
      fireEvent.click(screen.getAllByRole('button', { name: 'Green' })[0]);
      expect(design().name).toBe('My blade');
      openTab('Pick a look');
      expect(screen.getByLabelText<HTMLInputElement>('Search the gallery').value).toBe('padawan');
      press('Back');
      expect(document.activeElement?.textContent).toBe('Browse all blades');
    });

    it('says which blades are written in code, before and after opening one', () => {
      const { name } = ALL_PRESETS.find((p) => p.config.importedRawCode)!;
      render(<Editor />);
      browse();
      search(name);
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}\\s*Written in code`) }));
      openTab('Color');
      expect(screen.getByText(/^This blade is written in code/)).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Green' })).toBeNull();
    });
  });

  it('asks for the saber once, at the last step', async () => {
    render(<Editor />);
    openTab('Put it on my saber');
    await screen.findByRole('button', { name: '89sabers V3.9' }, { timeout: 20_000 });
    expect(screen.queryByRole('button', { name: 'Open the SD card' })).toBeNull();
    press('89sabers V3.9-BT');
    expect(useSaberProfileStore.getState().profiles).toHaveLength(0);
    press('Open the SD card');
    expect(useSaberProfileStore.getState().getActiveProfile()?.hardwareProfileId).toBe('89sabers-v3.9-bt');
    expect(screen.getByRole('dialog', { name: 'Copy to your SD card' })).toBeTruthy();
  }, 30_000);

  it('keeps the chosen saber when you look at another tab, and gives it the list', async () => {
    render(<Editor />);
    openTab('Put it on my saber');
    await screen.findByRole('button', { name: '89sabers V3.9' }, { timeout: 20_000 });
    press('89sabers V3.9-BT');
    openTab('Pick a look');
    openTab('Put it on my saber');
    expect(screen.getByRole('group', { name: 'Your saber' }).textContent).toContain('89sabers V3.9-BT');
    press(/Add to saber/);
    const saber = useSaberProfileStore.getState().getActiveProfile()!;
    expect(saber.hardwareProfileId).toBe('89sabers-v3.9-bt');
    expect(saber.cardConfigs[0]!.entries).toHaveLength(1);
  }, 30_000);

  it('folds the question away once it is answered, with the next step under it', async () => {
    render(<Editor />);
    press('Put it on my saber');
    expect(screen.getByRole('tab', { name: 'Put it on my saber' }).getAttribute('aria-selected')).toBe('true');
    await screen.findByRole('button', { name: '89sabers V3.9' }, { timeout: 20_000 });
    press('89sabers V3.9-BT');
    expect(screen.queryByRole('button', { name: '89sabers V3.9' })).toBeNull();
    const change = screen.getByRole('button', { name: 'Change which saber you have' });
    expect(document.activeElement).toBe(change);
    const next = screen.getByRole('button', { name: 'Open the SD card' });
    const list = screen.getByRole('button', { name: /Add to saber/ });
    expect(change.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(next.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(change);
    expect(screen.getByRole('button', { name: '89sabers V3.9-BT' }).getAttribute('aria-pressed')).toBe('true');
  }, 30_000);

  it('downloads a config.h made for the chosen saber', async () => {
    let file: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob) => ((file = b), 'blob:x')) as never;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<Editor />);
    press(/^Vader/);
    openTab('Put it on my saber');
    await screen.findByRole('button', { name: '89sabers V3.9' }, { timeout: 20_000 });
    press('89sabers V3.9');
    press('Download the file');
    const text = await new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.readAsText(file!);
    });
    expect(text).toContain('Preset presets[]');
    expect(text).toContain('"vader"');
  });
});
