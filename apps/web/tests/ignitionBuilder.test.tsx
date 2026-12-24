// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUILT, generateStyleCode, IGNITION_STEPS, MAX_STEPS, PACES, readSteps, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS,
} from '@kyberstation/codegen';
import { createIgnition, createRetraction } from '@kyberstation/engine';
import { IgnitionRetractionAB } from '@/components/editor/ignition-retraction';
import { MatchSound } from '@/components/editor/ignition-retraction/MatchSound';
import { Pace } from '@/components/editor/ignition-retraction/Pace';
import { StepBuilder } from '@/components/editor/ignition-retraction/StepBuilder';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { deserializeConfig, serializeConfig } from '@/lib/bladeConfigIO';
import { getDeliverability, customizedKnobs } from '@/lib/deliverability';
import { filmStrip } from '@/lib/filmStrip';
import { backwards, moved, newStep, startsAt, stepsOf, STEP_STARTERS, stepsFrom, takes } from '@/lib/ignitionSteps';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { soundLengths } from '@/lib/soundLengths';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';

const config = () => useBladeStore.getState().config;
const code = () => generateStyleCode(config() as Parameters<typeof generateStyleCode>[0], { comments: false });
const bars = () => within(screen.getByRole('list', { name: 'Steps' })).getAllByRole('button');

beforeEach(() => {
  vi.useFakeTimers();
  useBladeStore.setState({ isOn: true, replay: null, config: { ...DEFAULT_CONFIG } });
  useAudioFontStore.setState({ fontName: null, buffers: new Map() });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('the lists', () => {
  it('offer every ignition and retraction the code has, with a picture that is its own', () => {
    for (const [list, own, kind, create] of [
      [IGNITION_STYLES, SIGNATURE_IGNITIONS, 'ignition', createIgnition],
      [RETRACTION_STYLES, SIGNATURE_RETRACTIONS, 'retraction', createRetraction],
    ] as const) {
      expect(list.filter((s) => s.ownCode).map((s) => s.id)).toEqual([...own.map((s) => s.id), BUILT]);
      const unknown = vi.spyOn(console, 'warn').mockImplementation(() => {});
      for (const { id } of list) create(id);
      expect(unknown).not.toHaveBeenCalled();
      unknown.mockRestore();
      const pictures = own.map((s) => JSON.stringify((filmStrip(s.id, kind)!.thumbnail as JSX.Element).props));
      expect(new Set(pictures).size).toBe(own.length);
    }
  });
});

describe('the ignition page', () => {
  it('starts your own ignition with a few steps, and keeps them while you try others', () => {
    render(<IgnitionRetractionAB />);
    fireEvent.click(screen.getByRole('option', { name: /Build Your Own/ }));
    expect(config().ignition).toBe(BUILT);
    expect(bars()).toHaveLength(STEP_STARTERS.ignition[0]!.steps.length);
    const mine = config().ignitionSteps;
    fireEvent.click(screen.getByRole('option', { name: /Gravity/ }));
    expect(screen.queryByRole('list', { name: 'Steps' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /Build Your Own/ }));
    expect(config().ignitionSteps).toBe(mine);
  });

  it('plays both directions', () => {
    render(<IgnitionRetractionAB />);
    fireEvent.click(screen.getByRole('button', { name: /Play retraction/ }));
    expect(useBladeStore.getState().replay).toEqual({ what: 'retraction', count: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Play ignition/ }));
    expect(useBladeStore.getState().replay).toEqual({ what: 'ignition', count: 2 });
  });

  it('offers a slow ignition the time it needs', () => {
    useBladeStore.getState().updateConfig({ ignition: 'count-in', ignitionMs: 300 });
    render(<IgnitionRetractionAB />);
    fireEvent.click(screen.getByRole('button', { name: 'Use 1400 ms' }));
    expect(config().ignitionMs).toBe(1400);
    expect(screen.queryByText(/needs time to show/)).toBeNull();
  });

  it('offers a pace only where it does something', () => {
    render(<IgnitionRetractionAB />);
    const pace = () => screen.queryByLabelText('How it starts') as HTMLSelectElement | null;
    const offered = () => [...pace()!.options].map((o) => o.value);
    expect(offered()).toEqual(PACES.map((p) => p.id));
    fireEvent.change(pace()!, { target: { value: 'bounce' } });
    expect(config().ignitionEasing).toEqual({ type: 'preset', name: 'bounce' });
    fireEvent.click(screen.getByRole('option', { name: /^Spark\b/ }));
    // It can't go back and forth: it runs even, and says so.
    expect(offered()).not.toContain('bounce');
    expect(pace()!.value).toBe('linear');
    fireEvent.click(screen.getByRole('option', { name: /Spring/ }));
    expect(pace()).toBeNull();
    screen.getByText('Spring has its own pace.');
    fireEvent.click(screen.getByRole('option', { name: /^Stutter/ }));
    screen.getByText('Stutter has its own pace.');
    // The newest ones exist only as code, and take a pace all the same.
    fireEvent.click(screen.getByRole('option', { name: /Sparks First/ }));
    expect(offered()).toEqual(PACES.map((p) => p.id).filter((id) => id !== 'bounce'));
    fireEvent.change(pace()!, { target: { value: 'ease-in-quad' } });
    expect(generateStyleCode(config() as Parameters<typeof generateStyleCode>[0])).toContain('BendTimePowX');
  });

  it('keeps the pace of an older design until you choose another', () => {
    useBladeStore.getState().updateConfig({ ignitionEasing: { type: 'preset', name: 'elastic' } });
    render(<Pace direction="ignition" />);
    const pace = screen.getByLabelText('How it starts') as HTMLSelectElement;
    expect(pace.selectedOptions[0]!.text).toBe('Waits, then jumps (from an older design)');
    fireEvent.change(pace, { target: { value: 'ease-out-quad' } });
    expect(config().ignitionEasing).toEqual({ type: 'preset', name: 'ease-out-quad' });
    expect([...pace.options].map((o) => o.value)).not.toContain('elastic');
  });

  it('draws a custom curve with two handles', () => {
    useBladeStore.getState().updateConfig({ retraction: 'custom-curve', retractionCurve: 'broken' as never });
    render(<Pace direction="retraction" />);
    expect(screen.queryByLabelText('How it starts')).toBeNull();
    const up = screen.getByRole('slider', { name: 'Start, up' });
    expect((up as HTMLInputElement).value).toBe('10');
    fireEvent.change(up, { target: { value: '80' } });
    expect(config().retractionCurve).toEqual([0.25, 0.8, 0.25, 1]);
  });

  it('has a pace for each of two ignitions that takes one', () => {
    useBladeStore.getState().updateConfig({ dualModeIgnition: true, ignitionUp: 'center', ignitionDown: 'spring' });
    render(<Pace direction="ignition" />);
    screen.getByLabelText('How it starts');
    screen.getByText('Spring has its own pace.');
  });
});

describe('Play', () => {
  it('drives the engine', () => {
    vi.useRealTimers();
    const { result } = renderHook(() => useBladeEngine());
    act(() => useBladeStore.getState().playTransition('retraction'));
    expect(result.current.engineRef.current!.state).toBe('retracting');
    expect(useBladeStore.getState().isOn).toBe(false);
    act(() => useBladeStore.getState().playTransition('ignition'));
    expect(result.current.engineRef.current!.state).toBe('igniting');
    expect(useBladeStore.getState().isOn).toBe(true);
  });

  it('tells the engine how long the sounds are', () => {
    const { result } = renderHook(() => useBladeEngine());
    expect(result.current.engineRef.current!.soundLengths).toEqual({});
    act(() => useAudioFontStore.setState({ buffers: new Map([['out', [{ duration: 1.5 }]]]) as never }));
    expect(result.current.engineRef.current!.soundLengths.ignition).toBe(1500);
  });
});

describe('the steps', () => {
  const start = (extra = {}) => {
    useBladeStore.getState().updateConfig({
      ignition: BUILT, ignitionMs: 1000,
      ignitionSteps: [{ id: 'a', kind: 'wipe', start: 20, length: 40, from: 'hilt' }], ...extra,
    });
    render(<StepBuilder direction="ignition" />);
  };

  it('move and grow with the arrow keys', () => {
    start();
    fireEvent.keyDown(bars()[0]!, { key: 'ArrowRight' });
    expect(config().ignitionSteps![0]).toMatchObject({ start: 21, length: 40 });
    fireEvent.keyDown(bars()[0]!, { key: 'ArrowLeft', shiftKey: true });
    expect(config().ignitionSteps![0]).toMatchObject({ start: 21, length: 39 });
    expect(bars()[0]!.getAttribute('aria-label')).toBe('Wipe, hilt, starts at 210 ms, takes 390 ms');
  });

  it('move and resize by dragging, and never leave the timeline', () => {
    start();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200 } as DOMRect);
    const pull = (el: Element, to: number) => {
      // jsdom has no PointerEvent, so the coordinates travel on a mouse event.
      const send = (type: string, x: number) => fireEvent(el, new MouseEvent(type, { bubbles: true, clientX: x, button: 0 }));
      send('pointerdown', 100); send('pointermove', to); send('pointerup', to);
    };
    pull(bars()[0]!, 120);
    expect(config().ignitionSteps![0]).toMatchObject({ start: 30, length: 40 });
    pull(screen.getByTestId('step-end'), 110);
    expect(config().ignitionSteps![0]).toMatchObject({ start: 30, length: 45 });
    pull(screen.getByTestId('step-start'), 80);
    expect(config().ignitionSteps![0]).toMatchObject({ start: 20, length: 55 });
    pull(bars()[0]!, 900);
    expect(config().ignitionSteps![0]).toMatchObject({ start: 45, length: 55 });
    vi.restoreAllMocks();
  });

  it('every kind and setting reaches the code', () => {
    start();
    for (const kind of IGNITION_STEPS) {
      const before = code();
      fireEvent.click(within(screen.getByRole('group', { name: 'Add a step' })).getByRole('button', { name: kind.label }));
      // A pause at the start, under longer steps, changes nothing by design.
      if (kind.id !== 'pause') expect(code(), kind.label).not.toBe(before);
      if (config().ignitionSteps!.length === MAX_STEPS) fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
      const change = (label: string, value: string) => {
        const old = code();
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
        expect(code(), `${kind.label}: ${label}`).not.toBe(old);
      };
      if (config().ignitionSteps!.length < 2 || !screen.queryByRole('group', { name: /^Settings/ })) continue;
      if (kind.from) change('Where', 'center');
      if (kind.pace) change('Pace', 'faster');
      if (kind.to) change('Reaches', '40');
      if (kind.color) change('Color', '#ff0000');
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    }
  });

  it('stop at the limit and can all go', () => {
    start({ ignitionSteps: Array.from({ length: MAX_STEPS }, () => newStep('sparks', 'ignition')) });
    expect((screen.getByRole('button', { name: 'Wave' }) as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < MAX_STEPS; i++) {
      fireEvent.click(bars()[0]!);
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    }
    expect(config().ignitionSteps).toEqual([]);
    expect(screen.getByText(/There are no steps yet/)).toBeTruthy();
  });

  it('play on the blade once your hand rests', () => {
    start();
    for (let i = 0; i < 5; i++) fireEvent.keyDown(bars()[0]!, { key: 'ArrowRight' });
    expect(useBladeStore.getState().replay).toBeNull();
    act(() => { vi.advanceTimersByTime(400); });
    expect(useBladeStore.getState().replay).toEqual({ what: 'ignition', count: 1 });
  });

  it('survive broken data from a file or link', () => {
    start({ ignitionSteps: [null, 7, { kind: 'nope' }, { id: 'a', kind: 'fade', start: 'x', length: 900 }, { id: 'a', kind: 'sparks', color: 3 }] });
    expect(bars()).toHaveLength(2);
    fireEvent.keyDown(bars()[1]!, { key: 'ArrowRight' });
    expect(readSteps(config().ignitionSteps)).toEqual(expect.arrayContaining(config().ignitionSteps!));
  });

  it('come with starters that all differ, in both directions', () => {
    for (const direction of ['ignition', 'retraction'] as const) {
      const made = STEP_STARTERS[direction].map((s) => generateStyleCode({
        ...DEFAULT_CONFIG, [direction]: BUILT, [`${direction}Steps`]: stepsFrom(s.steps),
      } as Parameters<typeof generateStyleCode>[0]));
      expect(new Set(made).size).toBe(made.length);
      // Nothing had to be put right.
      for (const s of STEP_STARTERS[direction]) expect(stepsOf(stepsFrom(s.steps))).toMatchObject(s.steps);
    }
  });

  it('turn around for the other direction, and back', () => {
    for (const { steps, name } of STEP_STARTERS.ignition) {
      const there = stepsOf(stepsFrom(steps));
      const back = backwards(backwards(there, 'ignition'), 'retraction');
      const strip = (list: typeof there) => list.map(({ id: _id, ...s }) => s);
      expect(strip(back), name).toEqual(strip(there));
    }
  });

  it('stay inside the timeline', () => {
    const s = { ...newStep('wipe', 'ignition'), start: 50, length: 30 };
    expect(moved(s, 95)).toEqual({ start: 70 });
    expect(moved(s, -5)).toEqual({ start: 0 });
    expect(startsAt(s, 99)).toEqual({ start: 78, length: 2 });
    expect(takes(s, 99)).toEqual({ length: 50 });
  });
});

describe('as long as the sound', () => {
  it('changes the design one choice at a time', () => {
    render(<MatchSound />);
    const plain = code();
    fireEvent.click(screen.getByRole('checkbox', { name: /Ignition/ }));
    expect(code()).toContain('WavLen<EFFECT_IGNITION>');
    expect(code()).not.toContain('WavLen<EFFECT_RETRACTION>');
    fireEvent.click(screen.getByRole('checkbox', { name: /Ignition/ }));
    expect(code()).toBe(plain);
    for (const box of screen.getAllByRole('checkbox')) {
      const before = code();
      fireEvent.click(box);
      expect(code()).not.toBe(before);
    }
  });

  it('says what the preview goes by', () => {
    render(<MatchSound />);
    expect(screen.getByText(/No sound font is loaded, so the preview uses the times you set/)).toBeTruthy();
    act(() => useAudioFontStore.setState({
      fontName: 'Test', buffers: new Map([['out', [{ duration: 1 }, { duration: 2 }]], ['hum', [{ duration: 9 }]]]) as never,
    }));
    expect(screen.getByRole('checkbox', { name: /Ignition about 1.5 s/ })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Retraction no sound in this font/ })).toBeTruthy();
  });

  it('says which looks keep their own length', () => {
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, effectLooks: { blast: 'ripples', clash: 'bell' }, matchSound: { blast: true } } });
    render(<MatchSound />);
    expect(screen.getByText(/Ripples keeps its own length/)).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /Clashes and stabs/ }));
    expect(screen.getByText(/Ripples and Bell keep their own length/)).toBeTruthy();
  });

  it('uses the clash for a stab without its own sound, as ProffieOS does', () => {
    const font = new Map([['clash', [{ duration: 0.8 }]]]);
    expect(soundLengths(font)).toEqual({ ignition: 0, retraction: 0, blast: 0, clash: 800, stab: 800 });
    expect(soundLengths(new Map())).toEqual({});
  });
});

describe('the design', () => {
  const design = {
    ...DEFAULT_CONFIG, ignition: BUILT, retraction: 'sever',
    ignitionSteps: stepsOf(stepsFrom(STEP_STARTERS.ignition[2]!.steps)), matchSound: { ignition: true, clash: true },
  };

  it('travels in links and files', () => {
    expect(decodeGlyphToConfig(encodeGlyphFromConfig(design))).toMatchObject(design);
    expect(deserializeConfig(serializeConfig(design))).toMatchObject(design);
  });

  it('says what a saber without new software leaves out', () => {
    expect(customizedKnobs(design)).toEqual(new Set([...customizedKnobs(design), 'ignition', 'retraction', 'matchSound']));
    const of = (target: 'proffie' | 'proffie_runtime' | 'xenopixel') =>
      getDeliverability(design, target, { runtimeUseAdvancedVerb: true }).knobs.find((k) => k.knob === 'matchSound')!.capability;
    expect(of('proffie')).toBe('deliverable');
    expect(of('proffie_runtime')).toBe('dropped-silently');
    expect(of('xenopixel')).toBe('dropped-silently');
    expect(customizedKnobs({ ...DEFAULT_CONFIG, matchSound: { ignition: false } }).has('matchSound')).toBe(false);
  });

  it('can be undone', () => {
    renderHook(() => useHistoryTracking());
    act(() => useBladeStore.getState().updateConfig({ ignition: BUILT, ignitionSteps: design.ignitionSteps }));
    act(() => { vi.advanceTimersByTime(400); });
    act(() => useBladeStore.getState().updateConfig({ ignitionSteps: [] }));
    act(() => { vi.advanceTimersByTime(400); });
    expect(useHistoryStore.getState().undoLabel).toBe('Changed ignition steps');
    const before = JSON.stringify(useHistoryStore.getState().undo());
    expect(before).toContain(JSON.stringify(design.ignitionSteps));
  });
});
