// @vitest-environment jsdom
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BladeEngine } from '@kyberstation/engine';
import { HiltMode, HiltModeButton } from '@/components/hilt/HiltMode';
import { HiltSensor, topOfPhone } from '@/lib/hiltSensor';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

describe('the phone as a hilt', () => {
  it('points where the phone points', () => {
    const at = (beta: number, gamma = 0, alpha = 0) => new HiltSensor().turn(alpha, beta, gamma, 0).angle;
    expect(at(90)).toBeCloseTo(1);
    expect(at(-90)).toBeCloseTo(-1);
    expect(at(0)).toBeCloseTo(0);
    expect(at(0, 80, 200)).toBeCloseTo(0);
    expect(at(30)).toBeCloseTo(1 / 3);
  });

  it('measures a swing in degrees per second, whichever way it goes', () => {
    const swing = (step: [number, number, number]) => {
      const s = new HiltSensor();
      let swing = 0;
      for (let i = 0; i < 40; i++) swing = s.turn(step[0] * i, 20 + step[1] * i, step[2] * i, i * 16).swing;
      return swing;
    };
    expect(swing([0, 0, 0])).toBe(0);
    expect(swing([0, 4, 0])).toBeCloseTo(0.5, 1); // 250 degrees per second
    expect(swing([4, 0, 0])).toBeGreaterThan(0.4); // sideways
    expect(swing([0, 0, 2])).toBeLessThan(0.01); // rolling is no swing
  });

  it('rolls relative to how it was picked up, across the full turn', () => {
    const s = new HiltSensor();
    s.turn(0, 0, 0, 0);
    let twist = 0;
    for (let g = 1; g <= 80; g++) twist = s.turn(0, 0, g, g * 16).twist;
    expect(Math.abs(twist)).toBeCloseTo(80 / 180, 2);
    // Upright, the same roll shows up as alpha.
    const up = new HiltSensor();
    up.turn(0, 90, 0, 0);
    for (let a = 1; a <= 350; a++) twist = up.turn(a, 90, 0, a * 16).twist;
    expect(Math.abs(twist)).toBeCloseTo(10 / 180, 2);
  });

  it('knows where the top of the phone is on a page that turned with it', () => {
    const at = (angle: number) => { vi.stubGlobal('screen', { orientation: { angle } }); return topOfPhone(); };
    expect([0, 90, 180, 270].map(at)).toEqual(['up', 'left', 'down', 'right']);
    // Older iPhones count the other way around on one side.
    vi.stubGlobal('screen', {});
    vi.stubGlobal('orientation', -90);
    expect(topOfPhone()).toBe('right');
    vi.unstubAllGlobals();
    expect(topOfPhone()).toBe('up');
  });

  it('tells a knock from a thrust, and from a swing', () => {
    const s = new HiltSensor();
    expect(s.shake(0, 0, 0, 0)).toBeNull();
    expect(s.shake(30, 4, 0, 16)).toBe('clash');
    expect(s.shake(-30, 0, 0, 32)).toBeNull(); // still ringing
    s.shake(0, 0, 0, 200);
    s.shake(0, 0, 0, 400);
    expect(s.shake(1, -30, 2, 416)).toBe('stab');
    s.shake(0, 10, 0, 500);
    let hit = false;
    for (let i = 0; i < 100; i++) hit ||= s.shake(Math.sin(i / 10) * 25, 10, 0, 1000 + i * 16) !== null;
    expect(hit).toBe(false);
  });
});

describe('hilt mode', () => {
  const props = { engineRef: createRef<BladeEngine>(), toggle: vi.fn(), trigger: vi.fn(), release: vi.fn(), audio: { muted: true, toggleMute: vi.fn() } };
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('DeviceOrientationEvent', class {});
    vi.stubGlobal('DeviceMotionEvent', class {});
    useBladeStore.setState((s) => ({ isOn: true, motionSim: { ...s.motionSim, angle: 33 } }));
    useUIStore.getState().setHiltMode(true);
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

  const start = async () => {
    render(<HiltMode {...props} />);
    await act(async () => { fireEvent.click(screen.getByText('Start')); });
  };
  const turn = (beta: number) => act(() => {
    window.dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: 0, beta, gamma: 0 }));
  });

  it('follows the phone, then puts the motion back', async () => {
    await start();
    turn(90);
    expect(useBladeStore.getState().motionSim.angle).toBe(100);
    fireEvent.click(screen.getByText('Close'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useBladeStore.getState().motionSim.angle).toBe(33);
  });

  it('a tap blocks, a press locks and lets go', async () => {
    await start();
    const area = screen.getByTestId('hilt-screen');
    fireEvent.pointerDown(area);
    fireEvent.pointerUp(area);
    expect(props.trigger).toHaveBeenLastCalledWith('blast');
    fireEvent.pointerDown(area);
    act(() => { vi.advanceTimersByTime(400); });
    expect(props.trigger).toHaveBeenLastCalledWith('lockup');
    fireEvent.pointerUp(area);
    expect(props.release).toHaveBeenCalledWith('lockup');
    act(() => useBladeStore.setState({ isOn: false }));
    fireEvent.pointerDown(area);
    fireEvent.pointerUp(area);
    expect(props.toggle).toHaveBeenCalledTimes(1);
  });

  it('says why nothing moves', async () => {
    vi.stubGlobal('DeviceMotionEvent', { requestPermission: () => Promise.resolve('denied') });
    await start();
    expect(screen.getByRole('alert').textContent).toMatch(/Open the link in Chrome or Safari itself/);
    cleanup();
    vi.stubGlobal('DeviceMotionEvent', class {});
    await start();
    act(() => { vi.advanceTimersByTime(2500); });
    expect(screen.getByRole('alert').textContent).toMatch(/keeps the motion sensors back/);
  });

  it('knows that Brave keeps the sensors back, and what to do', async () => {
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { brave: {} }));
    vi.stubGlobal('DeviceMotionEvent', { requestPermission: () => Promise.resolve('denied') });
    await start();
    expect(screen.getByRole('alert').textContent).toMatch(/Brave does that until you allow them/);
    expect(screen.getByRole('alert').textContent).not.toMatch(/Reddit/);
  });

  it('is only offered on touch screens', () => {
    render(<HiltModeButton>Use as hilt</HiltModeButton>);
    expect(screen.queryByText('Use as hilt')).toBeNull();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    cleanup();
    render(<HiltModeButton>Use as hilt</HiltModeButton>);
    expect(screen.getByText('Use as hilt')).toBeTruthy();
  });
});
