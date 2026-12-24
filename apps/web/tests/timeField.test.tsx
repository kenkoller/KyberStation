// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sounds = vi.hoisted(() => ({ playIgnition: vi.fn(), playRetraction: vi.fn() }));
vi.mock('@/lib/audioEngineSingleton', () => sounds);

import { QuickIgnitionPicker } from '@/components/editor/quick/QuickIgnitionPicker';
import { QuickRetractionPicker } from '@/components/editor/quick/QuickRetractionPicker';
import { TIME_STOPS, TimeField } from '@/components/shared/TimeField';
import { showTransition } from '@/lib/showTransition';
import { useBladeStore } from '@/stores/bladeStore';

const design = () => useBladeStore.getState().config;
const slider = () => screen.getByRole('slider') as HTMLInputElement;
const number = () => screen.getByRole('spinbutton') as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
});
afterEach(cleanup);

describe('the time slider', () => {
  it('runs from 100 to 3000 ms, in finer steps at the short end', () => {
    expect(TIME_STOPS[0]).toBe(100);
    expect(TIME_STOPS.at(-1)).toBe(3000);
    const steps = TIME_STOPS.slice(1).map((ms, i) => ms - TIME_STOPS[i]);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(steps[0]).toBeLessThan(steps.at(-1)!);
  });

  it.each([37, 317, 8000])('keeps %i ms, which it has no stop for', (ms) => {
    const onChange = vi.fn();
    render(<TimeField name="Ignition time" ms={ms} onChange={onChange} title="" />);
    expect(number().value).toBe(String(ms));
    expect(slider().getAttribute('aria-valuetext')).toBe(`${ms} milliseconds`);
    fireEvent.focus(number());
    fireEvent.blur(number());
    fireEvent.pointerUp(slider());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes any typed time, also while it is half typed', () => {
    const Field = () => {
      const [ms, setMs] = useState(300);
      return <TimeField name="Ignition time" ms={ms} onChange={setMs} title="" />;
    };
    render(<Field />);
    for (const typed of ['', '4', '45', '4500']) {
      fireEvent.change(number(), { target: { value: typed } });
      expect(number().value).toBe(typed);
    }
    fireEvent.change(number(), { target: { value: '' } });
    fireEvent.blur(number());
    expect(number().value).toBe('4500');
  });
});

describe('Quick controls', () => {
  it.each([
    [QuickIgnitionPicker, 'ignitionMs', 'ignition'],
    [QuickRetractionPicker, 'retractionMs', 'retraction'],
  ] as const)('%o sets the time and plays it when let go', (Picker, key, what) => {
    render(<Picker />);
    fireEvent.change(slider(), { target: { value: String(TIME_STOPS.indexOf(1200)) } });
    expect(design()[key]).toBe(1200);
    expect(useBladeStore.getState().replay).toBeNull();
    fireEvent.pointerUp(slider());
    expect(useBladeStore.getState().replay?.what).toBe(what);
  });
});

describe('showing a retraction', () => {
  it('lights the blade again, unless someone already did', () => {
    vi.useFakeTimers();
    useBladeStore.setState({ isOn: false });
    showTransition('retraction');
    expect(useBladeStore.getState().replay).toEqual({ what: 'retraction', count: 1 });
    vi.advanceTimersByTime((design().retractionMs ?? 0) + 1000);
    expect(useBladeStore.getState().replay).toEqual({ what: 'ignition', count: 2 });

    showTransition('retraction');
    useBladeStore.setState({ isOn: true });
    vi.advanceTimersByTime(20_000);
    expect(useBladeStore.getState().replay?.what).toBe('retraction');
    vi.useRealTimers();
  });
});
