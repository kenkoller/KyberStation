// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EFFECT_LOOKS, generateStyleCode, LOOK_EFFECTS, readDesigns, REACTION_ACTIONS, type LookEffect } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { CombatEffectsColumnA } from '@/components/editor/combat-effects/CombatEffectsColumnA';
import { CombatEffectsColumnB } from '@/components/editor/combat-effects/CombatEffectsColumnB';
import { LookPicker } from '@/components/editor/combat-effects/LookPicker';
import { ReactionsPanel } from '@/components/editor/composition/ReactionsPanel';
import { EffectPanel } from '@/components/editor/EffectPanel';
import { configPreset } from '@/lib/chassisConfig';
import { colorOf, LOOK_COLORS, lookTryout, withLook, withLookSetting } from '@/lib/effectLooks';
import { savedDesignFor } from '@/lib/import/savedDesign';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const config = () => useBladeStore.getState().config;
const code = (c: BladeConfig = config()) => generateStyleCode(c as Parameters<typeof generateStyleCode>[0], { comments: false });
const handlers = () => ({ triggerEffect: vi.fn(), releaseEffect: vi.fn() });
const tryIt = (label: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Try it ?: ${label}$`) }));
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const swing = () => useBladeStore.getState().motionSim.swing;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useBladeStore.setState({ isOn: true });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('choosing a look', () => {
  it('changes the design, and Plain takes every trace of it away', () => {
    const look = withLook(DEFAULT_CONFIG, 'clash', 'fracture');
    const set = withLookSetting(withLookSetting(look, 'clash', 'reach', 20), 'clash', 'heal', 900);
    expect(set.effectLookSettings).toEqual({ clash: { reach: 20, heal: 900 } });
    // Another look starts with its own values.
    expect(withLook(set, 'clash', 'shockwave').effectLookSettings).toBeUndefined();
    expect(withLook(set, 'clash', null)).toEqual(DEFAULT_CONFIG);
    expect(withLook(set, 'clash', 'fracture')).toBe(set);
    expect(withLook(set, 'blast', 'tally').effectLookSettings).toEqual(set.effectLookSettings);
  });

  it('survives a share link and an exported file', () => {
    let design = DEFAULT_CONFIG;
    for (const effect of LOOK_EFFECTS) {
      const look = EFFECT_LOOKS[effect][1]!;
      design = withLookSetting(withLook(design, effect, look.id), effect, look.sliders[0]!.id, look.sliders[0]!.min);
    }
    design = { ...design, forceColor: { r: 9, g: 200, b: 30 }, swingLookColor: { r: 250, g: 20, b: 1 } };
    expect(code(decodeGlyphToConfig(encodeGlyphFromConfig(design)))).toBe(code(design));
    const entry = configPreset(design, { fontName: 'a', presetName: 'b' });
    const styleCode = entry.styleCodes[0]!;
    expect(savedDesignFor(readDesigns(`${styleCode}\n${entry.design}`), styleCode)).toEqual(design);
  });

  it('knows the color of every effect', () => {
    const blue = { r: 0, g: 0, b: 200 };
    for (const effect of LOOK_EFFECTS) expect(colorOf({ ...DEFAULT_CONFIG, [LOOK_COLORS[effect].key]: blue }, effect)).toEqual(blue);
  });
});

describe('Try it', () => {
  it('holds a lockup look until it is full, and hits as often as it counts', () => {
    const at = (effect: LookEffect, id: string, settings: Record<string, number> = {}) =>
      lookTryout({ ...withLook(DEFAULT_CONFIG, effect, id), effectLookSettings: { [effect]: settings } }, effect);
    expect(at('lockup', 'heat', { build: 8 }).releaseAt).toBeGreaterThan(8000);
    expect(at('clash', 'combo', { hits: 6 }).hits).toHaveLength(6);
    expect(at('clash', 'fracture').hits).toEqual([0]);
    for (const effect of LOOK_EFFECTS) {
      for (const look of EFFECT_LOOKS[effect]) {
        const play = at(effect, look.id);
        expect(Math.max(0, ...play.hits, ...play.moves.map((m) => m.at)), look.id).toBeLessThanOrEqual(play.ms);
        expect(play.hits.length + play.moves.length, look.id).toBeGreaterThan(0);
      }
    }
  });

  it('picks the look, then plays it once the preview has it', () => {
    const h = handlers();
    render(<LookPicker effect="clash" {...h} />);
    tryIt('Fracture');
    expect(config().effectLooks).toEqual({ clash: 'fracture' });
    expect(h.triggerEffect).not.toHaveBeenCalled();
    advance(200);
    expect(h.triggerEffect).toHaveBeenCalledExactlyOnceWith('clash');
  });

  it('lets go of a held effect, also when the page closes', () => {
    const h = handlers();
    const { unmount } = render(<LookPicker effect="lockup" {...h} />);
    tryIt('Build heat');
    advance(1000);
    expect(h.triggerEffect).toHaveBeenCalledWith('lockup');
    expect(h.releaseEffect).not.toHaveBeenCalled();
    advance(20000);
    expect(h.releaseEffect).toHaveBeenCalledTimes(1);
    tryIt('Build heat');
    advance(1000);
    unmount();
    expect(h.releaseEffect).toHaveBeenCalledTimes(2);
  });

  it('swings the blade and puts it back', () => {
    const before = swing();
    render(<LookPicker effect="swing" {...handlers()} />);
    tryIt('Afterimage');
    advance(300);
    expect(swing()).toBe(100);
    advance(3000);
    expect(swing()).toBe(before);
  });

  it('says so when the blade is off', () => {
    useBladeStore.setState({ isOn: false });
    const h = handlers();
    render(<LookPicker effect="clash" {...h} />);
    tryIt('Fracture');
    advance(500);
    expect(screen.getByRole('status').textContent).toContain('Turn the blade on first');
    expect(h.triggerEffect).not.toHaveBeenCalled();
  });
});

describe('the Combat Effects page', () => {
  it.each(LOOK_EFFECTS)('%s: every look can be picked, and every control reaches the code', (effect) => {
    render(<CombatEffectsColumnB selectedId={effect} {...handlers()} />);
    const plain = code();
    const looks = within(screen.getByRole('group', { name: 'Look' }));
    for (const look of EFFECT_LOOKS[effect]) {
      fireEvent.click(looks.getByRole('radio', { name: new RegExp(`^${look.label}`) }));
      const chosen = code();
      expect(chosen, look.id).not.toBe(plain);
      for (const s of look.sliders) {
        fireEvent.change(looks.getByRole('slider', { name: s.label }), { target: { value: String(s.default === s.min ? s.max : s.min) } });
        expect(code(), `${look.id} ${s.id}`).not.toBe(chosen);
      }
    }
    fireEvent.click(looks.getByRole('radio', { name: /^Plain/ }));
    expect(code()).toBe(plain);
  });

  it('names the chosen look in the list', () => {
    useBladeStore.setState({ config: withLook(DEFAULT_CONFIG, 'swing', 'whip') });
    render(<CombatEffectsColumnA selectedId="clash" onSelect={() => {}} />);
    expect(document.getElementById('combat-effect-row-swing')!.textContent).toContain('Whip crack');
  });

  it('offers no lockup looks for the style that draws its own', () => {
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, style: 'meltdown' } });
    expect(code(withLook(config(), 'lockup', 'heat'))).toBe(code());
    render(<LookPicker effect="lockup" {...handlers()} />);
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(screen.getByText(/draws its own lockup/)).toBeTruthy();
  });

  it('phones and tablets have the same choice', () => {
    render(<EffectPanel {...handlers()} />);
    fireEvent.change(screen.getByLabelText('Effect'), { target: { value: 'blast' } });
    fireEvent.click(screen.getByRole('radio', { name: /^Ricochet/ }));
    expect(config().effectLooks).toEqual({ blast: 'ricochet' });
  });
});

describe('looks as reactions', () => {
  it.each(REACTION_ACTIONS.filter((a) => a.look))('$id: every control on the page changes the code', ({ id, place }) => {
    render(<ReactionsPanel />);
    fireEvent.click(screen.getByText('Add a reaction'));
    fireEvent.change(screen.getByLabelText('When'), { target: { value: 'swing' } });
    fireEvent.change(screen.getByLabelText('Then'), { target: { value: id } });
    // It plays once, so it can't grow with the swing and has one length.
    expect(screen.queryByLabelText('The more, the stronger')).toBeNull();
    expect(screen.queryByLabelText('Stays')).toBeNull();
    expect(screen.queryByLabelText('Where') !== null).toBe(place === true);
    for (const slider of screen.getAllByRole<HTMLInputElement>('slider')) {
      const before = code();
      fireEvent.change(slider, { target: { value: slider.value === slider.min ? slider.max : slider.min } });
      expect(code(), slider.getAttribute('aria-label')!).not.toBe(before);
      fireEvent.change(slider, { target: { value: String((Number(slider.min) + Number(slider.max)) / 2) } });
    }
  });
});
